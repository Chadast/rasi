'use strict';
// Rasi – entreprises publiques : comptes, dividendes, investissement et expansion, répartition annuelle, rapports et comptes annuels, journal de caisse.


// Comptes d'une entreprise publique : ses sites, la semaine et le cumul ; marge réalisée = ventes encaissées − charges
function enterpriseAccounts(type) {
  const ent = enterpriseFor(type);
  const sites = publicSites(type);
  const workers = { N: sites.reduce((t, f) => t + (f.workers.N || 0), 0), Q: sites.reduce((t, f) => t + (f.workers.Q || 0), 0) };
  const g = FACILITIES[type].output;
  return { ent, sites, workers, week: ent.week, cum: ent.cum, unsold: ent.unsold[g] || 0, unsoldValue: (ent.unsold[g] || 0) * marketPrice(g) };
}

// Ce que les chantiers et les camps de l'État ont pris dans les stocks des entreprises : l'État le leur paie au prix du marché
const physicalStock = g => state.depots.reduce((s, d) => s + Math.max(0, d.stock[g] || 0), 0) + sumQty(state.inTransit, t => t.good === g);
// Audit des biens (8 décembre 2026) : l'écart entre le stock physique d'un bien (dépôts et cargaisons) et ce que ses propriétaires
// déclarent (invendu des producteurs, biens payés à la bourse, stock de la Société). Mesuré après chaque étape de la semaine comme
// l'audit de la monnaie : un écart qui naît dans une étape est un bien qui a bougé sans transaction. Actif en partie de test seulement
// (GOODS_AUDIT), car il parcourt tous les dépôts pour chaque bien.
const GOODS_AUDIT = typeof location !== 'undefined' && /[?&](jouer|sansjoueur|audit)/.test(location.search);
const auditGoods = () => Object.keys(GOODS).filter(g => !GOODS[g].well && !GOODS[g].fleet && !GOODS[g].migrants);
const goodsGap = g => physicalStock(g) - sellersOf(g).reduce((t, e) => t + (e.unsold[g] || 0), 0) - boursePaidStock(g) - (state.snd.stock[g] || 0);
function goodsAuditMark(step) {
  if (!GOODS_AUDIT) return;
  const A = state.goodsAudit = state.goodsAudit || { last: {}, steps: {} };
  for (const g of auditGoods()) {
    const gap = goodsGap(g), d = gap - (A.last[g] ?? gap);
    if (Math.abs(d) > 1e-6) { const S = A.steps[step] = A.steps[step] || {}; S[g] = (S[g] || 0) + d; }
    A.last[g] = gap;
  }
}
// Rapprochement des stocks : chaque tonne en dépôt a un propriétaire (producteur ou Société de distribution).
// Les ventes sont toutes facturées au moment où le bien est pris ; ceci ne corrige que les arrondis et les matériaux récupérés.
function settleStateUse() {
  for (const g in GOODS) {
    if (GOODS[g].well || GOODS[g].fleet || GOODS[g].migrants) continue;
    const owned = sellersOf(g).reduce((t, e) => t + (e.unsold[g] || 0), 0) + boursePaidStock(g);
    const gap = physicalStock(g) - owned - (state.snd.stock[g] || 0);
    if (gap > 0.01) { sndReceive(g, gap, marketPrice(g)); bookAdd(state.snd, 'recovered', gap * marketPrice(g)); }                                   // récupéré (camp démonté…) : à la Société
    else if (gap < -0.01) {
      let missing = -gap;
      const fromSnd = Math.min(missing, state.snd.stock[g] || 0);
      state.snd.stock[g] = (state.snd.stock[g] || 0) - fromSnd;
      if (fromSnd > 1e-6) { bookAdd(state.snd, 'lost', fromSnd * (state.snd.avg[g] || marketPrice(g))); state.sndLoss = state.sndLoss || {}; state.sndLoss[g] = (state.sndLoss[g] || 0) + fromSnd; }
      missing -= fromSnd;
      for (const e of sellersOf(g)) { const k = Math.min(missing, e.unsold[g] || 0); e.unsold[g] = (e.unsold[g] || 0) - k; missing -= k; }
    }
  }
}

// Avance du Trésor : une entreprise à court de trésorerie reçoit de quoi payer ses charges, même si le Trésor doit emprunter.
// Elle rembourse sur ses ventes dès que sa trésorerie dépasse un mois de salaires.
function treasuryAdvances() {
  const snd = state.snd; concWeek(); // un concessionnaire comble la caisse avant l'État (sim_maisons.js)
  if (snd.cash < 0) {
    const adv = -snd.cash;
    if (!snd.advance) addLog(`Le Trésor fait une avance à la ${DISTRIBUTION.name}.`);
    snd.cash = 0; txn(snd, 'advance', adv, '', 0, 'Trésor'); snd.advance += adv; state.pendingAdvances = (state.pendingAdvances || 0) + adv;
  } else if (concOf() && snd.advance > 0 && snd.cash > concNeed() * CONC.cureMonths) {
    const repay = Math.min(snd.advance, snd.cash - concNeed() * CONC.cureMonths); snd.cash -= repay; txn(snd, 'advback', -repay, '', 0, 'Trésor'); snd.advance -= repay; flow('advanceRepaid', repay);
  } else if (!concOf() && snd.advance > 0 && snd.cash > (snd.capital || DISTRIBUTION.capital) / 3) {
    const repay = Math.min(snd.advance, snd.cash - (snd.capital || DISTRIBUTION.capital) / 3);
    snd.cash -= repay; txn(snd, 'advback', -repay, '', 0, 'Trésor'); snd.advance -= repay; flow('advanceRepaid', repay);
  }
  const T = state.snt;
  if (T && T.cash < 0) {
    const adv = -T.cash;
    if (!T.advance) addLog(`Le Trésor fait une avance à la ${NATIONAL_TRANSPORT.name}.`);
    T.cash = 0; txn(T, 'advance', adv, '', 0, 'Trésor'); T.advance += adv; state.pendingAdvances = (state.pendingAdvances || 0) + adv;
  } else if (T && T.advance > 0 && T.cash > T.capital / 3) {
    const repay = Math.min(T.advance, T.cash - T.capital / 3);
    T.cash -= repay; txn(T, 'advback', -repay, '', 0, 'Trésor'); T.advance -= repay; flow('advanceRepaid', repay);
  }
  // Entreprises publiques de production (lot R10, partie 5) : plus d'avance automatique. Une entreprise en perte complète depuis 6 mois ouvre un
  // dossier (subventionner, réduire, reporter) ; la caisse ne paie que ce qu'elle a (chômage technique sinon). Une caisse qui passe sous zéro
  // (charroi, outils) est un découvert que les ventes de la semaine suivante comblent. Une avance d'une partie antérieure se rembourse comme avant.
  // En État entrepreneur (correctif du 24 novembre), le Trésor avance la paie de la semaine qui manque (`produce`) ; elle se rembourse ici.
  entCapWeek();
  for (const t in state.enterprises) {
    const ent = state.enterprises[t];
    ent.advance = ent.advance || 0;
    if (ent.advance > 0 && ent.cash > 0) {
      const keep = publicSites(t).reduce((s, f) => s + Object.entries(f.wanted).reduce((x, [q, n]) => x + n * payOf(state.enterprises[t], q), 0), 0) * ADVANCE.keepMonths;
      const repay = Math.min(ent.advance, Math.max(0, ent.cash - keep));
      if (repay > 0) {
        ent.cash -= repay; txn(ent, 'advback', -repay, '', 0, 'Trésor');
        ent.advance -= repay;
        flow('advanceRepaid', repay);
        if (ent.advance < 1) { ent.advance = 0; addLog(`Les ${ENTERPRISES[t].name} ont remboursé l’avance du Trésor.`); }
      }
    }
  }
}

// Une entreprise en perte depuis six mois, ou trop endettée : la pièce de restructuration (sim_participations.js, AFFAIRS.restr).
// Dividendes (lot R10, partie 5) : à chaque fin de trimestre, un acompte faible (ENTERPRISE.interimShare du taux sur les bénéfices du trimestre) ;
// en décembre, le dividende final : le taux sur les bénéfices de l'année, moins les acomptes déjà versés. Rien sans bénéfice, sans caisse, ni avec une avance.
// Fonds de roulement d'une entreprise publique (8 décembre 2026, demande de l'auteur) : ce que coûtent N mois de son exploitation (salaires,
// intrants, charroi, usure ; pour la Société, ses achats revendus), N = la réserve réglée aux Finances (entReserveMonths). Le dividende ne
// prend que la caisse au-delà : une industrie qui achète beaucoup d'intrants garde de quoi les payer.
function workingReserve(x) {
  let monthCost = 0;
  if (x === state.snd) monthCost = ((x.pl && x.pl.hist && x.pl.hist[0]) || {}).cogs || 0;
  else if (x === state.snt) { const w = x.lastWeek || {}; monthCost = ((w.wages || 0) + (w.feed || 0)) * WEEKS_PER_MONTH; }
  else if (x.ucHist && x.ucHist.length) monthCost = x.ucHist.reduce((t, h) => t + (h.c || 0), 0) / x.ucHist.length * WEEKS_PER_MONTH;
  return monthCost * (x.reserveM ?? entReserveMonths());
}
function dividendStep(x, profit, quarterEnd, finalDue) {
  x.qMargin = (x.qMargin || 0) + profit; x.yMargin = (x.yMargin || 0) + profit;
  if (!quarterEnd) return 0;
  const blocked = (x.cash || 0) <= 0 || (x.advance || 0) > 0;
  let want = 0;
  if (finalDue) { want = Math.max(0, x.yMargin * divRateOf(x) - (x.yDivPaid || 0)); }
  else want = Math.max(0, x.qMargin) * divRateOf(x) * ENTERPRISE.interimShare;
  x.qMargin = 0;
  const div = blocked ? 0 : Math.min(want, Math.max(0, x.cash - workingReserve(x))); // jamais dans le fonds de roulement
  if (div > 0) { x.cash -= div; txn(x, 'div', -div, '', 0, 'Trésor'); x.dividends = (x.dividends || 0) + div; x.yDivPaid = (x.yDivPaid || 0) + div; plAdd(x, 'dividends', div); }
  { const r = noteDividend(x, div); if (finalDue) r.made = x.yMargin; }
  if (finalDue) { x.yMargin = 0; x.yDivPaid = 0; }
  return shareOut(x, div); // la part de l'État ; les autres actionnaires touchent la leur
}
// Dividendes : chaque mois on relève les bénéfices ; acompte à chaque fin de trimestre, dividende final en décembre
function payDividends() {
  for (const t in state.enterprises) state.enterprises[t].monthMargin += margin(state.enterprises[t].week);
  for (const x of state.firms) x.monthMargin = (x.monthMargin || 0) + margin(x.week);
  // Le bénéfice de la Société compte toutes ses charges : ventes − coût des ventes − déchargement − surestaries − charroi − cabotage (ce que son livre a ajouté cette semaine)
  { const b = state.snd.book || {}, charges = (b.quay || 0) + (b.demurrage || 0) + (b.transport || 0) + (b.cabotage || 0) + (b.rent || 0);
    const delta = state.snd.chargesSeen == null ? 0 : Math.max(0, charges - state.snd.chargesSeen);
    state.snd.monthMargin += state.snd.week.sales - state.snd.week.cogs - delta;
    { const S = state.snd, seen = S.plSeen || (S.plSeen = { ...b }); // compte de résultat : ventes, coût des ventes, charges par nature
      plAdd(S, 'sales', S.week.sales); plAdd(S, 'cogs', S.week.cogs);
      for (const k of ['quay', 'demurrage', 'transport', 'cabotage', 'rent', 'lost']) { plAdd(S, k, Math.max(0, (b[k] || 0) - (seen[k] || 0))); seen[k] = b[k] || 0; } }
    state.snd.chargesSeen = charges; state.snd.chargesRoll = [delta, ...(state.snd.chargesRoll || [])].slice(0, 4); }
  const m = gameDate().getUTCMonth();
  if (m === state.month) return;
  state.month = m;
  rollSalesMonth();      // ventes par produit : le mois écoulé
  demographyMonth();     // lot R6 : les enfants vieillissent en janvier, naissances et décès ordinaires
  healthMonth();         // famine, fièvres, savon des dispensaires
  justiceMonth();        // affaires, crimes, cellules et prison
  orderMonth();          // les faits du mois un par un, la frontière, les troubles, l'armée (sim_ordre.js)
  embsMonth();          // nos postes à l'étranger, et les comptoirs étrangers chez nous
  botMonth();            // les marchés en concession qui finissent, ou que leur payeur abandonne
  urbanMonth();          // les services de la ville : qui s'installe, qui s'en va (sim_services.js)
  livingMonth();         // le niveau de vie de chaque groupe, gardé deux ans
  housesMonth();         // maisons de commerce : bénéfices renvoyés, relations, départs
  refugeesMonth();       // réfugiés : enregistrement, sorties des camps, bêtes vendues
  inspectMonth();        // inspection générale : corruption, loi sur le travail
  schoolMonth();         // l'école : entrées, classes ouvertes, départs vers l'établissement spécialisé
  state.lastHousingMonth = state.housingMonth || null; state.housingMonth = null;
  checkContractsMonth(); // livraisons du mois écoulé, contrats à terme
  supplierSuppliesMonth(); // fourniture régulière du mois qui vient (contrats d'achat)
  { const B = impBook(); B.last = B.m; B.m = {}; } // le registre des importateurs : un nouveau mois
  state.policyMonth = {};  // plafonds d'importation de la politique commerciale : un nouveau mois
  setTimeout(autoSave, 0); // sauvegarde automatique du mois, après la fin du tick
  loansMonth();          // mensualités des prêts bilatéraux, retards
  // (patch 2, lot 8 : l'échéance d'un accord n'ouvre plus de dossier ; le partenaire envoie une délégation trois mois avant)
  let total = 0, mixed = 0;
  // Lot R10, partie 5 : un acompte trimestriel faible (fins de mars, juin et septembre), puis le dividende final au 4e trimestre (décembre)
  const ended = (m + 11) % 12, quarterEnd = ended % 3 === 2, finalDue = ended === 11;
  for (const t in state.enterprises) {
    const ent = state.enterprises[t];
    const profit = ent.monthMargin, tax = mixedTax(ent, profit);
    ent.monthMargin = 0; mixed += tax;
    ent.marginHist = [profit, ...(ent.marginHist || [])].slice(0, 12); // avant impôt : la gestion se juge là
    total += dividendStep(ent, profit - tax, quarterEnd, finalDue);
  }
  state.mixedTaxMonth = mixed; if (mixed > 0) flow('corporateTax', mixed);
  // La Société de distribution verse son dividende au même taux
  const snd = state.snd, sp = snd.monthMargin;
  snd.monthMargin = 0;
  total += concOf() ? concMonth(sp) : dividendStep(snd, sp, quarterEnd, finalDue);
  const T = state.snt;
  if (T) { const tp = T.monthMargin; T.monthMargin = 0; total += dividendStep(T, tp, quarterEnd, finalDue); }
  total += centralesDividend(); // lot V4A-1c : la caisse d'une centrale au-delà de deux mois de ses achats remonte au Trésor
  state.lastDividends = total;
  flow('dividends', total);
  enterpriseInvest();
  firmsMonth();
  momentsMonth(); // les grands moments de chaque case (sim_space.js)
  holdMonth(); // les holdings : siège, caisse commune, jugement des plans (sim_participations.js)
  groupsStep(); // les patrons et leurs groupes (sim_groupes.js)
  privateInvest();
}

// Politique du capital des entreprises publiques : au-delà de la réserve de sécurité, les bénéfices gardés agrandissent un site,
// aux mêmes conditions que le privé : une marge qui rembourse le chantier en 5 ans (lot R10), stock qui ne s'accumule pas, ouvriers et matériaux
// disponibles. L'agrandissement reste un chantier : l'entreprise achète les matériaux et embauche elle-même.
const entReserveMonths = () => state.entReserveMonths ?? ENTERPRISE.reserveMonths;
const entWagesMonth = t => publicSites(t).reduce((s, f) => s + payrollMonth(state.enterprises[t], f.wanted), 0);
const entSafetyReserve = t => entWagesMonth(t) * ((state.enterprises[t] || {}).reserveM ?? entReserveMonths()); // la réserve se règle pour toutes, ou entreprise par entreprise
// ---------- Les cibles d'une entreprise publique (24 décembre 2026 ; en État entrepreneur et produit par produit le 26 décembre, décision de l'auteur) ----------
// Une cible par produit, sur les deux produits les plus avancés de sa chaîne ; les maillons d'amont suivent ce qu'elle demande. En État entrepreneur, elle s'impose, même à perte :
// l'entreprise embauche jusqu'à l'atteindre et le Trésor avance la paie. En doctrine mixte, elle essaie tant qu'elle y gagne. e.goals : { métier ou 'jobs' : { n, from, day, due } }
const GOAL = { years: [1, 2, 3, 5], top: 2, stockMonths: 6, step: 0.5 }; // stockMonths : au-delà de six mois d'invendus, la cible n'ajoute plus rien ; step : part de l'écart comblée chaque mois
const stateRuns = () => fxS('entDoctrine') === 'etat';
const goalsOpen = () => fxS('entDoctrine') !== 'privee';
const NO_GOALS = {};
const goalsOf = t => goalsOpen() ? (state.enterprises[t] || {}).goals || NO_GOALS : NO_GOALS;
const madeBy = (t, y) => publicSites(t).filter(f => !f.ruin && (y === 'jobs' || f.type === y));
// Les métiers d'une entreprise, du plus avancé au premier maillon : la profondeur compte ceux de la maison qui le précèdent
function entTrades(t) {
  const S = madeBy(t, 'jobs'), T = [...new Set(S.map(f => f.type))], need = y => Object.keys(inputsOf(FACILITIES[y], S.find(f => f.type === y)));
  const depth = (y, seen) => Math.max(0, ...T.filter(z => z !== y && !seen.includes(z) && need(y).includes(FACILITIES[z].output)).map(z => 1 + depth(z, [...seen, y])));
  const worth = y => tradeOut(t, y) * marketPrice(FACILITIES[y].output); return T.map(y => ({ y, d: depth(y, []), v: worth(y) })).sort((a, b) => b.d - a.d || b.v - a.v);
}
const topTrades = t => isGroup(t) ? entTrades(t).slice(0, GOAL.top).map(x => x.y) : madeBy(t, t).length ? [t] : [];
const tradeOut = (t, y) => madeBy(t, y).reduce((s, f) => { const H = (f.catHist || []).slice(0, 4); return s + (H.length ? H.reduce((x, w) => x + (w.out || 0), 0) / H.length : f.lastOutput || 0); }, 0) * WEEKS_PER_MONTH; // production du mois, sur 4 semaines
const tradeCap = (t, y) => madeBy(t, y).reduce((s, f) => s + siteOutputMonth(FACILITIES[y], fullStaff(f)) * (techEffects(f).output || 1), 0);
const entHeads = t => publicSites(t).reduce((s, f) => s + Object.values(f.workers || {}).reduce((x, n) => x + n, 0), 0);
const goalNow = (t, y) => y === 'jobs' ? entHeads(t) : tradeOut(t, y);
const goalPiling = (t, y) => { const g = FACILITIES[y].output, e = state.enterprises[t], own = (e.unsold[g] || 0) > Math.max(1, tradeOut(t, y)) * (stateRuns() ? GOAL.stockMonths : ENTERPRISE.maxStockMonths); return own || !stateRuns() && salesOf(g).piling; };
// Ce que les cibles demandent à chaque métier, par mois : la sienne, ou ce qu'en consomment les métiers d'aval de la maison
function goalWants(t) {
  const G = goalsOf(t), W = {}; if (!Object.keys(G).some(k => k !== 'jobs')) return W;
  const L = entTrades(t); for (const { y } of L) { const g = FACILITIES[y].output; W[y] = Math.max((G[y] || {}).n || 0, L.reduce((s, z) => s + (z.y !== y && W[z.y] > 0 ? W[z.y] * (inputsOf(FACILITIES[z.y], madeBy(t, z.y)[0])[g] || 0) : 0), 0)); }
  return W;
}
const goalCovers = f => { const G = f.firm ? NO_GOALS : goalsOf(entKeyOf(f)); return G !== NO_GOALS && (!!G.jobs || goalWants(entKeyOf(f))[f.type] > 0); };
function setGoal(t, y, n, years) {
  const e = state.enterprises[t], v = Math.max(0, Math.round(Number(n) || 0));
  if (!e || !goalsOpen()) return 'Initiative privée : l’État ne fixe plus de cible.';
  if (!v) { if (e.goals) { delete e.goals[y]; if (!Object.keys(e.goals).length) delete e.goals; } return null; }
  if (y !== 'jobs' && !topTrades(t).includes(y)) return 'Une cible porte sur les deux produits les plus avancés de l’entreprise.';
  (e.goals = e.goals || {})[y] = { n: v, from: Math.round(goalNow(t, y)), day: state.day, due: state.day + Math.round((Number(years) || 2) * 365.25) };
  addLog(`${ENTERPRISES[t].name} : l’État ${stateRuns() ? 'fixe' : 'propose'} ${y === 'jobs' ? `${fmtP(v)} emplois` : `${cargo(FACILITIES[y].output, v)} par mois`} pour le ${shortDate(e.goals[y].due)}. ${stateRuns() ? 'Elle produit pour l’atteindre, même à perte.' : 'Elle essaie, tant qu’elle y gagne.'}`);
  return null;
}
// Partie antérieure (SAVE_VERSION 123) : la cible unique devient une cible par produit
function migrateGoals() { for (const t in state.enterprises) { const e = state.enterprises[t], G = e.goal; if (!G) continue; delete e.goal; const y = G.k === 'jobs' ? 'jobs' : mainType(t); (e.goals = e.goals || {})[y] = { n: G.n, from: G.from, day: G.day, due: G.due }; } }
// Ce que les cibles demandent à un site, en unités d'effectif : sa part, au prorata de sa place ; rien si le stock s'accumule
function goalUnits(f, maxU) {
  const t = f.firm ? null : entKeyOf(f), G = t ? goalsOf(t) : NO_GOALS; if (G === NO_GOALS) return 0;
  const U = staffUnit(f), W = goalWants(t)[f.type] || 0, part = S => maxOf(f, 'N') / (S.reduce((s, x) => s + maxOf(x, 'N'), 0) || 1); let u = 0;
  if (G.jobs) u = Math.ceil(G.jobs.n / unitSize(f) * part(madeBy(t, 'jobs')) - 1e-9);
  if (W > 0 && !goalPiling(t, f.type)) u = Math.max(u, Math.ceil(W / Math.max(1e-9, siteOutputMonth(FACILITIES[f.type], U) * (techEffects(f).output || 1)) * part(madeBy(t, f.type)) - 1e-9));
  return Math.min(maxU, u);
}
// Ce qu'une unité coûte et rapporte, sur 13 semaines
function tradeUnit(t, y) { const R = madeBy(t, y).map(siteResult).filter(Boolean), s = k => R.reduce((n, r) => n + r[k], 0), out = s('out'); return out > 1e-6 ? { cost: s('cost') / out, got: s('made') / out } : null; }
// Où en est chaque cible, et ce qui l'arrête
function goalStates(t) {
  const G = goalsOf(t), W = goalWants(t); return [...new Set([...topTrades(t), ...Object.keys(G)])].map(y => {
    const x = G[y], now = goalNow(t, y); if (!x) return { y, now, G: null }; const S = madeBy(t, y), done = now >= x.n - 0.5, g = y === 'jobs' ? null : FACILITIES[y].output;
    const lack = S.reduce((s, f) => s + Object.values(f.open || {}).reduce((k, n) => k + n, 0), 0), busy = state.projects.some(p => p.entType === t && (p.status === 'active' || inTender(p))), short = g && tradeCap(t, y) < x.n * 0.99, hire = S.some(f => (f.wanted.N || 0) < maxOf(f, 'N')), idle = S.filter(f => f.techIdle || (f.wanted.N || 0) > 0 && !(f.lastOutput > 1e-9));
    const why = done ? '' : !S.length ? 'elle n’a plus de site de ce métier' : g && goalPiling(t, y) ? 'ses stocks s’accumulent : personne n’achète le reste' : busy && short ? 'elle s’agrandit' : idle.length > S.length / 2 && idle[0].blockers && idle[0].blockers[0] ? idle[0].blockers[0].split(' : ')[0] + (idle[0].blockers[0].includes('pas d’intrants') ? ', faute de matière' : '')
      : lack >= 1 ? `${fmtP(lack)} postes ne trouvent personne à ce salaire` : hire && !short ? !stateRuns() && g && S.some(f => !workerPays(f, g)) ? 'un ouvrier de plus lui ferait perdre de l’argent' : 'elle embauche' : (st => st.ok ? 'elle s’agrandit le mois prochain' : st.why)(y === 'jobs' ? entInvestStatus(t) : tradeInvestStatus(t, y));
    return { y, now, G: x, want: W[y] || x.n, done, late: !done && state.day > x.due, why, unit: g ? tradeUnit(t, y) : null };
  });
}
// Avant de fixer : ce qu'il faudrait, au plus juste (niveaux, ouvriers, argent)
function goalNeed(t, y, n) {
  const S = madeBy(t, y), f = S[0]; if (!f || !(n > 0)) return null;
  const one = siteOutputMonth(FACILITIES[f.type], staffUnit(f)) * (techEffects(f).output || 1), heads = y === 'jobs' ? n : Math.ceil(n / Math.max(1e-9, one)) * unitSize(f), cap = S.reduce((s, x) => s + maxOf(x, 'N'), 0), here = S.reduce((s, x) => s + Object.values(x.workers || {}).reduce((k, m) => k + m, 0), 0);
  const per = maxOf({ ...f, level: (f.level || 1) + 1 }, 'N') - maxOf(f, 'N'), levels = Math.max(0, Math.ceil((heads - cap) / Math.max(1, per)));
  return { hire: Math.max(0, Math.round(heads - here)), levels, cost: levels * specCost(nextLevelSpec(f)), unit: y === 'jobs' ? null : tradeUnit(t, y) };
}
// Une société de district grandit comme les autres (25 décembre 2026, décision de l'auteur) : elle garde les droits de son métier, métier par métier si elle en a plusieurs, le principal d'abord
function entInvestStatus(t) {
  if (!isGroup(t)) return tradeInvestStatus(t, t);
  const S = publicSites(t).filter(f => !f.ruin), Y = [...new Set([mainType(t), ...S.map(f => f.type)])].filter(y => S.some(f => f.type === y)); if (!Y.length) return { ok: false, why: 'aucun site' };
  let first = null; for (const y of Y) { const st = tradeInvestStatus(t, y); if (st.ok) return { ...st, trade: y }; first = first || st; } return first;
}
function tradeInvestStatus(t, y) {
  const ent = state.enterprises[t], def = FACILITIES[y], g = def.output, own = () => publicSites(t).filter(f => f.type === y);
  const hist = ent.marginHist || [], doc = fxS('entDoctrine');
  const G = goalsOf(t), W = goalWants(t)[y] || 0, ordered = doc === 'etat', push = ordered ? W > tradeCap(t, y) * 1.01 || !!G.jobs && G.jobs.n > madeBy(t, 'jobs').reduce((s, f) => s + maxOf(f, 'N'), 0) : W > tradeOut(t, y) || !!G.jobs && entHeads(t) < G.jobs.n; // une cible à tenir : en État entrepreneur elle s'impose dès que ses sites pleins n'y suffisent pas ; en mixte elle essaie
  if (ordered && !push) return { ok: false, why: 'État entrepreneur : c’est vous qui décidez des agrandissements (colonne « Niveau » de chaque site), ou une cible au-delà de ce que ses sites peuvent faire' };
  if (doc === 'privee') return { ok: false, why: 'initiative privée : les sites publics ne grandissent plus' };
  if (state.projects.some(p => p.entType === t && (p.status === 'active' || inTender(p)))) return { ok: false, why: 'un agrandissement est déjà en chantier' };
  if (!ordered && (ent.advance || 0) > 0) return { ok: false, why: 'avance du Trésor à rembourser d’abord' };
  const monthOut = (t === y ? ent.week.output || 0 : own().reduce((s, f) => s + (f.lastOutput || 0), 0)) * WEEKS_PER_MONTH;
  const cd = constructionDemand(g); // matériaux de construction : la couverture de la demande projetée décide
  if (!push && cd && cd.cover !== null && cd.cover >= CONSTRUCTION_DEMAND.coverHigh) return { ok: false, why: cd.cover === Infinity ? 'aucune demande projetée pour l’année qui vient' : `les capacités du pays couvrent déjà ${coverPct(cd.cover)} de la demande projetée ${ofGood(g)}` };
  const shortage = cd && cd.cover !== null && cd.cover < CONSTRUCTION_DEMAND.coverLow; // sur-demande : un stock du moment ne bloque pas
  if (!ordered && !shortage && (salesOf(g).piling || (ent.unsold[g] || 0) > Math.max(1, monthOut) * ENTERPRISE.maxStockMonths)) return { ok: false, why: 'le stock s’accumule : la demande ne suit pas' };
  const locked = ent.expansion ? Math.max(0, ent.expansion.total - ent.expansion.spent) : 0; // réservé au programme d'expansion annuel
  if (doc === 'mixte') { // doctrine mixte : l'entreprise monte ses sites de niveau ; un site neuf seulement quand tous sont à leur niveau maximal
    const tpl = PROJECTS[facilityTemplate(y)], free = ent.cash - entSafetyReserve(t) - locked;
    const opts = own().filter(f => { const l = f.level || 1;
      return !f.ruin && l < siteMaxLevel(f) && !landLevelBlock(f, l) && siteHa(f.type, l + 1) - siteHa(f.type, l) <= freeHa(cellOf(f)) + 1e-9
        && !state.projects.some(p => p.type === 'expand' && p.facilityId === f.id && ['active', 'queued'].includes(p.status)); })
      .map(f => ({ site: f, spec: nextLevelSpec(f), cost: specCost(nextLevelSpec(f)),
        label: `monter ${facilityName(f)} au niveau ${fmt((f.level || 1) + 1)}`, posts: q => maxOf({ ...f, level: (f.level || 1) + 1 }, q) - maxOf(f, q) }));
    opts.sort((a, b) => a.cost - b.cost); // le niveau le moins cher d'abord
    // tous ses sites sont plafonnés (niveau maximal, gisement, terre, forêt) : elle bâtit un site neuf, là où elle le choisit
    if (!opts.length) opts.push({ newSite: true, spec: tpl, cost: siteBuildCost(y), label: 'un nouveau site (tous ses sites sont à leur niveau maximal)', posts: q => def.max[q] });
    let why = null;
    for (const o of opts) {
      const q = Object.keys(def.max).find(x => o.posts(x) > Math.max(0, availableLabor(x) - corpsAtWork(x)));
      if (q) { why = why || `pas assez d’actifs ${q} libres pour ${o.label} (${fmtP(Math.max(0, availableLabor(q) - corpsAtWork(q)))} pour ${fmtP(o.posts(q))} postes)`; continue; }
      const m = Object.keys(o.spec.materials).find(g => physicalStock(g) < o.spec.materials[g]);
      if (m) { why = why || `pas assez ${ofGood(m)} dans le pays pour ${o.label} (${qtyLabel(m, physicalStock(m))} pour ${qtyLabel(m, o.spec.materials[m])})`; continue; }
      { const pb = growthPaysBack(ent, o.newSite ? { type: y } : o.site, o.cost, !!o.newSite); if (!pb.ok) { why = why || `la marge ne rembourse pas ${o.label} (${fmt(o.cost)}) ${paybackText(pb)}, au-delà de ${fmt(GROWTH.paybackYears)} ans`; continue; } }
      if (free < o.cost) return { ok: false, why: `bénéfices gardés insuffisants pour ${o.label} (${fmt(Math.max(0, free))} au-delà de la réserve, pour ${fmt(o.cost)})`, cost: o.cost };
      return o.newSite ? { ok: true, newSite: true, cost: o.cost } : { ok: true, site: o.site, cost: o.cost };
    }
    return { ok: false, why: why || 'aucun chantier possible' };
  }
  const sites = own().filter(f => (f.level || 1) < siteMaxLevel(f) && !f.ruin && nextGrowth(f).kind === 'level').sort((a, b) => (a.level || 1) - (b.level || 1));
  if (!sites.length) return { ok: false, why: ordered ? 'tous ses sites sont au niveau maximal : il faut en bâtir un autre' : 'tous les sites sont au niveau maximal' };
  const f = sites[0];
  for (const q in def.max) {
    const added = maxOf({ ...f, level: (f.level || 1) + 1 }, q) - maxOf(f, q);
    const freeQ = Math.max(0, availableLabor(q) - corpsAtWork(q));
    if (added > freeQ) return { ok: false, why: `pas assez d’actifs ${q} libres (${fmtP(freeQ)} pour ${fmtP(added)} postes)` };
  }
  const spec = nextLevelSpec(f); // le prochain niveau, dans la pierre de sa nature
  for (const [m, q] of Object.entries(spec.materials)) {
    const have = physicalStock(m);
    if (have < q) return { ok: false, why: `pas assez ${ofGood(m)} dans le pays (${qtyLabel(m, have)} pour ${qtyLabel(m, q)})` };
  }
  const cost = specCost(spec);
  if (!ordered) { const pb = growthPaysBack(ent, f, cost); if (!pb.ok) return { ok: false, why: `la marge ne rembourse pas l’agrandissement (${fmt(cost)}) ${paybackText(pb)}, au-delà de ${fmt(GROWTH.paybackYears)} ans`, cost }; }
  const free = ent.cash - entSafetyReserve(t) - locked;
  if (free < cost) return { ok: false, why: ordered ? `il lui manque ${fmt(cost - Math.max(0, free))} pour monter un site de niveau : à vous de le payer, ou de lui apporter de l’argent` : `bénéfices gardés insuffisants (${fmt(Math.max(0, free))} au-delà de la réserve, pour ${fmt(cost)})`, cost };
  return { ok: true, site: f, cost };
}
function enterpriseInvest() {
  for (const t in state.enterprises) {
    const st = entInvestStatus(t);
    state.enterprises[t].investWhy = st.ok ? null : st.why;
    state.enterprises[t].investFail = null; // dernier échec du lancement (case indisponible), affiché jusqu'au mois suivant
    if (!st.ok) continue;
    const before = state.projects.length;
    if (st.newSite) { // doctrine mixte : un nouveau site, à l'endroit que l'entreprise choisit (entSiteCell)
      const err = launchEntSite(t, st.trade);
      if (err) { state.enterprises[t].investFail = `pas de nouveau site possible (${err})`; continue; }
    } else if (createExpansion(st.site, true)) continue;
    const p = state.projects[before];
    if (!p) continue;
    p.entType = t;
    p.name += ' (sur ses bénéfices)';
    addLog(st.newSite ? `${ENTERPRISES[t].name} : nouveau site ${atCell(p)}, emplacement choisi par l’entreprise (près d’un entrepôt, avec des habitants à côté), financé sur ses bénéfices (${fmt(st.cost)} environ), doctrine mixte.`
      : `${ENTERPRISES[t].name} : agrandissement de ${facilityName(st.site)} financé sur ses bénéfices (${fmt(st.cost)} environ)${fxS('entDoctrine') === 'mixte' ? ', choisi par l’entreprise (doctrine mixte)' : ''}.`);
  }
}

// Charges mensuelles d'une société : moyenne des coûts hebdomadaires (salaires, intrants, transport, usure) déjà suivis pour
// le coût de revient (ucHist, patch « prix intérieurs »). null tant qu'il n'y a pas un historique (société toute jeune).
function entChargesMonth(t) {
  const h = (state.enterprises[t] || {}).ucHist || [];
  if (!h.length) return null;
  return h.reduce((s, x) => s + x.c, 0) / h.length * WEEKS_PER_MONTH;
}
// Les voies pour grandir, comparées (design v3) : monter un niveau (ou bâtir l'extension d'un bâtiment plein), ou bâtir un
// site neuf ailleurs ; coût, durée, terre, places de chantier, et laquelle revient le moins cher par poste gagné
function growthCompareText(t, f, gr) {
  const tpl = PROJECTS[facilityTemplate(t)], base = Object.values(FACILITIES[t].max).reduce((s, n) => s + n, 0), lvl = f.level || 1;
  const lvS = nextLevelSpec(f), extS = stoneSpec(tpl.extensionSpec, stoneOfFacility(f));
  const wk = s => Math.max(1, Math.ceil(specMonths(s) * WEEKS_PER_MONTH - 1e-9)), lv = specCost(lvS), ext = specCost(extS);
  const ha = siteHa(t, lvl + 1) - siteHa(t, lvl), nw = siteBuildCost(t), haNew = siteHa(t, 1);
  const up = gr.kind === 'level'
    ? { cost: lv, what: 'le niveau', text: `monter ${facilityName(f)} au niveau ${fmt(lvl + 1)} coûte ${fmt(lv)} (${fmt(wk(lvS))} sem.${ha > 1e-9 ? `, ${fmt(ha)} ha de plus` : ''})` }
    : { cost: ext + lv, what: 'l’extension et son premier niveau', text: `le bâtiment de ${facilityName(f)} est plein : une extension (${fmt(BUILDING.extensionPlaces)} niveaux de plus) coûte ${fmt(ext)} (${fmt(wk(tpl.extensionSpec))} sem.), puis ${fmt(lv)} par niveau` };
  const perUp = up.cost / (base * levelShare(t)), perNew = nw / base;
  return `Pour grandir : ${up.text} ; un site neuf ailleurs coûte ${fmt(nw)} (${fmt(wk(tpl))} sem.${haNew > 1e-9 ? `, ${fmt(haNew)} ha` : ''}, une case de plus, et il se bâtit en parallèle). `
    + `Chacun prend une place de chantier des Travaux publics. Par poste gagné, ${perUp <= perNew ? up.what : 'le site neuf'} revient le moins cher (${fmt(Math.min(perUp, perNew))} contre ${fmt(Math.max(perUp, perNew))}).`;
}
// ================= Rapports annuels aux archives du Gouverneur (correctifs avant la v3, lot 5) =================
// Au bilan annuel : un rapport par entreprise publique (production, ventes, investissement, effectifs, coûts, marge,
// trésorerie, dividende) et un rapport sur l'économie et les finances publiques. Rien de nouveau n'est simulé : on relève
// les comptes déjà tenus (cumuls des entreprises, historique hebdomadaire, vues du PIB) et on les fige pour l'année close.
// Une semaine compte pour l'année de sa date de bilan (le jour du relevé), comme le bilan annuel qui part à la première semaine de janvier
const yearOfRecord = r => dateOf(r.day).getUTCFullYear();
// Comptes cumulés de chaque entreprise publique : le rapport d'une année est la différence avec le relevé de l'année d'avant
function enterpriseTotals() {
  const staffOf = t => publicSites(t).reduce((s, f) => s + Object.values(f.workers || {}).reduce((a, n) => a + n, 0), 0);
  const out = {};
  for (const t in state.enterprises) {
    const e = state.enterprises[t], c = e.cum || emptyAccounts();
    out[t] = { name: ENTERPRISES[t] ? ENTERPRISES[t].name : t, good: FACILITIES[t] ? FACILITIES[t].output : null, output: c.output || 0, sales: c.sales || 0,
      costs: (c.wages || 0) + (c.inputs || 0) + (c.transport || 0) + (c.wear || 0),
      invest: state.projects.filter(p => p.entType === t).reduce((s, p) => s + (p.spent || 0), 0),
      dividends: e.dividends || 0, cash: e.cash || 0, staff: staffOf(t), sites: publicSites(t).filter(f => !f.ruin).length };
  }
  if (state.snd) out.snd = { name: DISTRIBUTION.name, good: null, output: null, sales: state.snd.cum.sales || 0, costs: state.snd.cum.cogs || 0, invest: 0,
    dividends: state.snd.dividends || 0, cash: state.snd.cash || 0, staff: null, sites: null };
  if (state.snt) out.snt = { name: NATIONAL_TRANSPORT.name, good: null, output: null, sales: state.snt.cum.revenue || 0, costs: (state.snt.cum.wages || 0) + (state.snt.cum.feed || 0), invest: state.snt.cum.carts || 0,
    dividends: state.snt.dividends || 0, cash: state.snt.cash || 0, staff: cartsInService(), sites: null };
  return out;
}
// Vues du PIB additionnées semaine après semaine (nombres, listes de paires [nom, valeur] et objets imbriqués)
function sumInto(acc, v) {
  if (typeof v === 'number') return (acc || 0) + v;
  if (Array.isArray(v)) { const m = new Map(acc || []); for (const [n, x] of v) m.set(n, (m.get(n) || 0) + x); return [...m]; }
  if (v && typeof v === 'object') { const o = acc || {}; for (const k in v) o[k] = sumInto(o[k], v[k]); return o; }
  return acc;
}
function annualReports(year) {
  const R = state.yearReports = state.yearReports || { economy: [], enterprises: [] };
  const partial = state.reportPartialFrom || null; // partie chargée en cours d'année : les comptes ne partent que du chargement
  // Entreprises publiques
  const now = enterpriseTotals(), base = state.reportBase || {};
  const list = Object.entries(now).map(([k, x]) => {
    const b = base[k] || {}, d = f => x[f] === null ? null : x[f] - (b[f] || 0);
    const sales = d('sales'), costs = d('costs');
    return { key: k, name: x.name, good: x.good, output: d('output'), sales, costs, margin: sales - costs, invest: d('invest'), dividends: d('dividends'), cash: x.cash, staff: x.staff, sites: x.sites };
  });
  state.reportBase = now;
  R.enterprises.unshift({ year, list, partial });
  closeBooks(year);
  // Économie et finances publiques : les semaines de l'année close dans l'historique
  const H = state.history.filter(r => yearOfRecord(r) === year), sum = k => H.reduce((t, r) => t + (r[k] || 0), 0);
  const tier = ENDOWMENT_LEGACY.find(e => year - START.year + 1 <= e.upToYear), endowWeek = tier ? tier.amount / WEEKS_PER_YEAR : 0; // relevés d'avant R9a seulement
  const own = sum('own'), endowment = H.reduce((t, r) => t + (r.endow ?? endowWeek), 0);
  const expenses = sum('expenses'), current = sum('recurring'), capital = sum('capex');
  const gdp = sum('gdp'), prev = R.economy.find(e => e.year === year - 1), pop = totalPopulation(), snap = choiceSnapshot();
  const W = state.worksCap && state.worksCap.year === year ? state.worksCap : (state.worksCapHist || []).find(h => h.year === year);
  const unempAvg = H.length ? H.reduce((t, r) => t + (r.unemployment || 0), 0) / H.length : null;
  const debt = publicDebt();
  R.economy.unshift({ year, weeks: H.length, partial,
    gdp, gdpPrev: prev ? prev.gdp : null, growth: prev && prev.gdp > 0 && !prev.partial ? gdp / prev.gdp - 1 : null, pop, gdpPerHead: pop ? gdp / pop : 0,
    views: state.yearViews && state.yearViews.year === year ? state.yearViews.views : null,
    inflation: snap.inflation, cpi: snap.cpi, wageN: WAGES.N, wageIndex: snap.wageIndex, realWage: snap.realWage,
    actives: snap.actives, salaried: snap.salaried, indep: snap.indep, unemployed: snap.unemployed, unemployment: unemploymentRate(), unempAvg, contract: snap.contract,
    own, endowment, revenue: own + endowment, expenses, current, capital, districtGrants: sum('dgrants'), other: expenses - current - capital,
    balance: own + endowment - expenses, currentBalance: own + endowment - current, debt, debtGdp: gdp > 0 ? debt / gdp : null,
    works: W ? { spent: W.spent, cap: W.cap, mode: (state.worksCapCfg || WORKS_CAP).mode } : null });
  delete state.reportPartialFrom;
  addLog(`Rapports annuels ${year} rangés aux archives du Gouverneur : économie et finances publiques, et ${fmt(list.length)} entreprise${list.length > 1 ? 's' : ''} publique${list.length > 1 ? 's' : ''}.`);
}
// ================= Comptes annuels des sociétés publiques =================
// Au 1er janvier, pour chaque entreprise publique de production, la Société nationale de distribution et la Société nationale
// de transport : le compte de résultat de l'année close et le bilan au 31 décembre, tenus avec les comptes déjà suivis
// (ventes, charges, capital, avances, dividendes). Les immobilisations d'une entreprise de production sont les chantiers qui
// ont bâti, agrandi ou étendu ses sites : payés par l'État, ils lui sont apportés (dotation en nature) ; payés par elle, ils
// sortent de sa caisse. Celles de la Société de transport sont ses charrettes. Amortissement en ligne droite (ACCOUNTING).
// Les capitaux propres se lisent au bilan (actif moins dettes) ; ce que les comptes suivis n'expliquent pas paraît sur une
// ligne « autres produits et charges » du compte de résultat, pour que rien ne soit caché.
const yearStartDay = y => Math.round((Date.UTC(y, 0, 1) - Date.UTC(START.year, 0, 1)) / 86400000);
const bookAdd = (x, k, v) => { if (!x || !(Math.abs(v) > 0)) return; const b = x.book = x.book || {}; b[k] = (b[k] || 0) + v; };
const assetLife = a => a.life * 365.25;
const assetNet = (a, day) => a.wip ? a.gross : a.gross * (1 - clamp((day - a.day) / assetLife(a), 0, 1));
const assetAmort = (a, d0, d1) => a.wip ? 0 : a.gross * Math.max(0, Math.min(d1, a.day + assetLife(a)) - Math.max(d0, a.day)) / assetLife(a);
const bookKeys = () => [...Object.keys(state.enterprises), ...(state.snd ? ['snd'] : []), ...(state.snt ? ['snt'] : [])];
const bookName = k => k === 'snd' ? DISTRIBUTION.name : k === 'snt' ? NATIONAL_TRANSPORT.name : ENTERPRISES[k] ? ENTERPRISES[k].name : k;
// Les immobilisations d'une entreprise de production : ses sites (chantier d'origine, ou prix de reprise d'une friche), leurs
// agrandissements et extensions achevés, et ses chantiers en cours payés par elle
function entAssets(t) {
  const L = ACCOUNTING.siteLifeYears, out = [], sites = publicSites(t).filter(f => !f.ruin), ids = new Set(sites.map(f => f.id));
  for (const f of sites) {
    const tplKey = facilityTemplate(f.type);
    const p = state.projects.find(x => x.status === 'done' && PROJECTS[x.type] && PROJECTS[x.type].effect && PROJECTS[x.type].effect.facility === f.type && x.x === f.x && x.y === f.y && x.endDay === f.openDay);
    if (f.herdCost) out.push({ id: 'h' + f.id, gross: f.herdCost, state: false, day: f.herdDay || 0, life: 1e6 }); // le cheptel de départ, à son coût d'achat (pas d'amortissement)
    if (f.bookTakeover) out.push({ id: 'k' + f.id, gross: f.bookTakeover.cost, state: true, day: f.bookTakeover.day, life: L });
    else if (p && !p.private) out.push({ id: 'p' + p.id, gross: p.spent || 0, state: !p.entType, day: p.endDay, life: L });
    else out.push({ id: 'f' + f.id, gross: p ? (p.spent || 0) * FRICHE.takeoverShare : tplKey && PROJECTS[tplKey] ? specCost(PROJECTS[tplKey]) : 0, state: true, day: f.openDay || 0, life: L }); // reprise d'une partie antérieure, ou site sans chantier connu
  }
  for (const p of state.projects) {
    if (p.type === 'expand' && ids.has(p.facilityId) && p.status === 'done' && !p.private) out.push({ id: 'p' + p.id, gross: p.spent || 0, state: !p.entType, day: p.endDay, life: L });
    else if (p.entType === t && !['done', 'dismantled', 'impossible', 'refused', 'draft', 'planned'].includes(p.status) && (p.spent || 0) > 0) out.push({ id: 'p' + p.id, gross: p.spent, state: false, wip: true, life: L });
  }
  return out;
}
// Les charrettes de la Société de transport : la flotte reçue à sa création (apportée par l'État), puis ses achats, année par année
function sntAssets(B, closeDay) {
  const T = state.snt, L = ACCOUNTING.cartLifeYears;
  if (!B.fleet0) B.fleet0 = { gross: Math.max(0, totalCarts() - (T.cartsBought || 0)) * GOODS.cart.importPrice, day: T.createdDay ?? state.day };
  const out = [{ id: 'fleet0', gross: B.fleet0.gross, state: true, day: B.fleet0.day, life: L }];
  for (const v of B.carts || []) out.push({ id: 'c' + v.day, gross: v.gross, state: false, day: v.day, life: L });
  const bought = (T.cum.carts || 0) - (B.carts || []).reduce((t, v) => t + v.gross, 0);
  if (bought > 0.5) { const d = Math.round(((B.base.snt ? B.base.snt.day : Math.max(T.createdDay ?? 0, closeDay - 365)) + closeDay) / 2); out.push({ id: 'c' + d, gross: bought, state: false, day: d, life: L, fresh: true }); }
  return out;
}
// Ce que vaut un stock invendu dans les livres : au plus bas de son coût et du prix du marché ; les autres biens d'une société de district, au prix du marché
function stockWorth(e, g, q) { const p = marketPrice(g), uc = !e.co || g === FACILITIES[e.type].output ? operatingUnitCost(e) : null; return Math.max(0, q) * Math.min(p, uc ?? p); }
// Les chiffres d'une société à une date : caisse, dettes, capital, stocks, immobilisations, comptes cumulés
function bookFigures(key, B, day) {
  if (key === 'snd') {
    const S = state.snd, b = S.book || {};
    return { kind: 'snd', cash: S.cash || 0, advance: S.advance || 0, capital: S.capital || 0, dividends: S.dividends || 0,
      stock: Object.entries(S.stock || {}).reduce((t, [g, q]) => t + Math.max(0, q) * (S.avg[g] || marketPrice(g)), 0),
      enRoute: state.ships.filter(x => x.owner === 'snd').reduce((t, x) => t + x.qty * (x.unitCost || 0), 0), assets: [],
      flows: { sales: S.cum.sales || 0, cogs: S.cum.cogs || 0, quay: b.quay || 0, cabotage: b.cabotage || 0, rent: b.rent || 0, transport: b.transport || 0, recovered: b.recovered || 0, lost: b.lost || 0 }, capexCum: 0 };
  }
  if (key === 'snt') {
    const T = state.snt, b = T.book || {};
    return { kind: 'snt', cash: T.cash || 0, advance: T.advance || 0, capital: T.capital || 0, dividends: T.dividends || 0, stock: 0, enRoute: 0, assets: sntAssets(B, day),
      flows: { revenue: T.cum.revenue || 0, wages: T.cum.wages || 0, quay: b.quay || 0 }, capexCum: T.cum.carts || 0 };
  }
  const e = state.enterprises[key], c = e.cum || emptyAccounts(), b = e.book || {};
  return { kind: 'ent', cash: e.cash || 0, advance: e.advance || 0, capital: e.capital || 0, dividends: e.dividends || 0,
    stock: Object.entries(e.unsold || {}).reduce((t, [g, q]) => t + stockWorth(e, g, q), 0), enRoute: 0, assets: entAssets(key),
    flows: { sales: c.sales || 0, wages: c.wages || 0, inputs: c.inputs || 0, transport: c.transport || 0, wear: c.wear || 0, modern: b.modern || 0, tax: b.tax || 0, subs: b.subs || 0, hq: b.hq || 0 }, capexCum: b.capex || 0 };
}
// Ce qui se reporte d'un exercice à l'autre (ouverture du suivant)
const bookCarry = (F, assets, dotations, reserves, day) => ({ cash: F.cash, advance: F.advance, capital: F.capital, dividends: F.dividends, stock: F.stock, enRoute: F.enRoute,
  assets, dotations, reserves, flows: F.flows, capexCum: F.capexCum, day });
// Partie antérieure : les comptes partent du jour du chargement ; les capitaux propres d'ouverture se lisent au bilan
function initBooks() {
  const B = state.books = { base: {}, partialFrom: state.day, carts: [] };
  if (state.snt) B.carts.push({ gross: state.snt.cum.carts || 0, day: state.day });
  for (const key of bookKeys()) {
    const F = bookFigures(key, B, state.day), assets = {};
    let net = 0, dot = 0;
    for (const a of F.assets) { const v = assetNet(a, state.day); assets[a.id] = v; net += v; if (a.state) dot += a.gross; }
    const equity = net + F.stock + F.enRoute + F.cash - F.advance;
    B.base[key] = bookCarry(F, assets, dot, equity - F.capital - dot, state.day);
  }
}
// Les états financiers d'une société privée (27 décembre 2026, demande de l'auteur) : même calcul que pour une société publique. L'exercice en cours garde la photo de
// son ouverture (x.fy) et les flux du livre de caisse par nature ; le bilan se lit sur ce qu'elle a et ce qu'elle doit ; le résultat est ce qui change ses fonds propres.
const FIRM_PL = [['Ventes', ['sale', 'penaltiesIn']], ['Chantiers de ses clients', ['site']], ['Intrants et achats', ['inputs', 'buy', 'import']], ['Salaires', ['wages', 'idle', 'boss', 'hq', 'care']], ['Transport, quai et loyers', ['transport', 'cabotage', 'quay', 'tolls', 'demurrage', 'rent']],
  ['Usure des outils', ['wear']], ['Pénalités', ['penalties']], ['Avec ses associés de consortium', ['shared']], ['Redevances et droits', ['royalty', 'rights']], ['Indemnité des terres', ['land']]];
const FIRM_YEARS = 3; // exercices clos gardés
const firmSiteNet = f => { const g = siteWorth(f); return g * Math.max(0.1, 1 - Math.max(0, state.day - (f.openDay || 0)) / 365 / ACCOUNTING.siteLifeYears); };
const isWorks = x => !!x.wage && !x.type, worksBons = x => (x.bons || []).reduce((t, b) => t + b.v, 0), homeDebt = x => (x.home && !x.guest ? x.home.top || 0 : 0) + (x.mother || 0);
function firmOpen(x) { // la photo d'ouverture : une partie antérieure, ou le 1er janvier
  if (isWorks(x)) return worksOpenFy(x);
  const f = siteOfFirm(x), w = state.projects.filter(p => p.firmId === x.id && p.private && p.status === 'active').reduce((t, p) => t + (p.spent || 0), 0);
  return { from: state.day, T: {}, cash: x.cash, loan: x.loan || 0, notes: notesOf(x), stock: firmStock(x), net: (f ? firmSiteNet(f) : 0) + w, gross: (f ? siteWorth(f) : 0) + w,
    parts: liveFirms().reduce((t, z) => t + (z.sh || []).filter(h => h.k === 'f:' + x.id).reduce((s, h) => s + (h.cost || 0), 0), 0) };
}
// ---------- Les comptes d'une entreprise de travaux ou d'un atelier (28 décembre 2026, méthode validée par l'auteur) : trois activités, travaux, atelier et placements ----------
// Un marché se compte à l'avancement (dépensé sur devis) : ce qui est fait et pas encore payé est à elle ; ce qui est payé et pas encore fait, elle le doit. La part du prix
// qu'elle avance (btpShare) devient un placement à la livraison. Un chantier sans prix (places de marché) est bâti pour elle, au coût.
const costSum = o => Object.values(o || {}).reduce((t, v) => t + Math.max(0, v || 0), 0);
const siteRun = p => p.status === 'done' ? 1 : (p.btpSpent || 0) / Math.max(1, p.btpEst || 0, p.btpSpent || 0);
const siteDue = p => (p.btpPrice > 0 ? p.btpPrice * siteRun(p) : p.btpSpent || 0) - (p.btpPaid || 0);
const bookSites = a => state.projects.filter(p => p.btp === a.id && !p.btpClosed && p.type !== 'segment' && ['active', 'done'].includes(p.status) && p.btpPaid !== undefined);
const orderDue = o => o.price * Math.min(1, (o.done || 0) / Math.max(1, o.qty)) - (o.paid || 0);
// Ses placements : maisons et places de marché payées à crédit, bourgs en cours, parts de sociétés, compagnies des eaux, programmes, entrepôts
function worksParts(a) {
  const k = 'a:' + a.id, o = housingOffice(), done = L => 1 - (L.done || 0) / Math.max(1, L.n), life = ACCOUNTING.siteLifeYears * 365, out = { homes: founderClaims(a).reduce((t, c) => t + c.v, 0), firms: 0, other: waterHeld(a) + progHeld(a) };
  for (const L of o ? o.lots || [] : []) { if (!lotLive(L)) continue; for (const f of L.fs || []) if (f.k === k) out.homes += f.v * done(L); if (L.a === a.id && L.town) out.homes += (L.e || 0) * (L.townCost || 0) * done(L); }
  for (const x of liveFirms()) for (const h of x.sh || []) if (h.k === k) out.firms += h.cost || 0;
  for (const b of storages()) { const h = b.by.find(z => z.k === k); if (!h) continue; if (b.depot) out.other += h.bal || 0; else { const p = projectById(b.p); out.other += b.lead === a.id ? (p ? p.spent || 0 : 0) - b.by.filter(z => z !== h).reduce((t, z) => t + (z.bal || 0), 0) : h.bal || 0; } }
  for (const S of state.worksStores || []) { const h = S.by.find(z => z.a === a.id); if (!h || !(h.s > 0)) continue; const p = projectById(S.p), lead = !S.depot && p && p.firmId === a.firmId; out.other += lead ? (p.spent || 0) - S.cost * (1 - h.s) : S.cost * h.s * Math.max(0, 1 - (S.open ? (state.day - S.open) / life : 0)); }
  return out;
}
function worksPicture(x) {
  const P = x.btp && !x.btp.shop ? bookSites(x) : [], V = state.projects.filter(p => p.via === x.id && !p.btpClosed).map(p => (p.viaGap || 0) * siteRun(p) - (p.viaPaid || 0)), D = [...P.map(siteDue), ...V], O = (state.orders || []).filter(o => o.atelier === x.id && o.status === 'open').map(orderDue), pos = L => L.reduce((t, v) => t + Math.max(0, v), 0), neg = L => L.reduce((t, v) => t + Math.max(0, -v), 0);
  const shed = (x.level || 0) > 0 && x.depotId ? x.level * (x.local ? ATELIERS.local.levelCost : ATELIERS.levelCost) : 0, F = (x.plants || []).map(facilityById).filter(f => f && !f.ruin), W = state.projects.filter(p => p.private && !p.storage && p.firmId === x.firmId && x.firmId && p.status === 'active' && !(state.worksStores || []).some(S => S.p === p.id)).reduce((t, p) => t + (p.spent || 0), 0), z = centralSites().find(z => z.atelier === x.id && !z.works);
  return { cash: x.cash, due: pos(D), ahead: neg(D), dueShop: pos(O), aheadShop: neg(O), stock: worksSites(x).reduce((t, z) => t + costSum(z.paidCost), 0) + state.ships.filter(s => s.owner === 'works:' + x.id && s.status !== 'done').reduce((t, s) => t + s.qty * (s.unitCost || marketPrice(s.good)), 0), stockShop: z ? costSum(z.paidCost) : 0,
    ...worksParts(x), mine: state.projects.filter(p => p.btpGroup && !p.btpSettled).reduce((t, p) => t + p.btpGroup.filter(g => g.a === x.id).reduce((s, g) => s + g.put, 0), 0), mates: P.reduce((t, p) => t + (p.btpSettled ? 0 : p.btpPut || 0), 0),
    net: shed + F.reduce((t, f) => t + firmSiteNet(f), 0) + W, gross: shed + F.reduce((t, f) => t + siteWorth(f), 0) + W, bons: worksBons(x), notes: notesOf(x), house: homeDebt(x), loan: x.loan || 0 };
}
const worksOpenFy = x => ({ from: state.day, T: {}, K: {}, O: worksPicture(x) });
// La nature d'un mouvement de caisse, activité par activité : w travaux, s atelier et ses usines, p placements, f frais fixes, m argent et prêts
let bookSite = null; // le site dont on inscrit le mouvement (bourse, quai) : un stock de chantier est aux travaux, le reste à l'atelier
function worksKind(k, w, g) {
  const site = bookSite && bookSite.works ? 'w' : 's';
  if (k === 'sale') return ['commande', 'charrettes'].includes(w) ? 's.sale' : g ? site + '.goods' : 'w.sale';
  if (k === 'wages') return /^technicien/.test(w) ? 'f.wages' : ['ouvriers étrangers', 'voyage des ouvriers', 'dockers'].includes(w) ? 'w.men' : 's.wages';
  if (['idle', 'boss', 'hq', 'care'].includes(k)) return 'f.wages';
  if (k === 'site' || k === 'import' || k === 'quay' || k === 'land' || k === 'penaltiesIn') return { site: 'w.site', import: 'w.goods', quay: 'w.haul', land: 'w.haul', penaltiesIn: 'w.pen' }[k];
  if (k === 'penalties') return w ? 'w.pen' : 's.pen';
  if (k === 'inputs' || k === 'buy') return site + '.goods'; if (['transport', 'cabotage', 'tolls', 'demurrage'].includes(k)) return site + '.haul'; if (k === 'rent') return 'w.haul'; if (k === 'wear') return 's.wear';
  if (k === 'shared') return /entrepôt/.test(w) ? 'p.move' : 'w.shared'; if (k === 'rentIn' || k === 'subs') return 'p.in'; if (k === 'put') return 'p.move'; if (k === 'capex') return /\(loué\)$|^Entrepôt de chantier/.test(w) ? 'p.move' : 'm.capex';
  return ['recap', 'sister'].includes(k) ? 'm.cap' : ['div', 'back'].includes(k) ? 'm.div' : ['loan', 'repay'].includes(k) ? 'm.loan' : k === 'interest' ? 'm.interest' : k === 'tax' ? 'm.tax' : 'm.other';
}
// Un marché se ferme : la part du prix qu'elle avançait passe aux placements, et la pénalité se lit à part
function worksClosed(p, cut) { const a = btpBySite(p), K = a && a.fy && a.fy.K; if (!K) return; K.moved = (K.moved || 0) + (p.btpPrice > 0 ? p.btpPrice * (1 - (p.btpShare ?? 1)) : p.btpSpent || 0); const c = cut * (p.btpPrice || 0) / Math.max(1, fullPrice(p)); K.cut = (K.cut || 0) + c; }
function worksStatement(x) {
  if (!x.fy || !x.fy.K) x.fy = worksOpenFy(x); const F = x.fy, O = F.O, K = F.K, N = worksPicture(x), k = n => K[n] || 0, d = n => (N[n] || 0) - (O[n] || 0), life = ACCOUNTING.siteLifeYears * 365;
  const gross = O.gross - k('m.capex'), amort = Math.max(0, Math.min(O.net - k('m.capex'), gross / life * (state.day - F.from))), net = Math.max(0, O.net - k('m.capex') - amort), parts = N.homes + N.firms + N.other, parts0 = O.homes + O.firms + O.other;
  const secs = [
    { n: 'Travaux', L: [['Marchés, à l’avancement', k('w.sale') + d('due') - d('ahead') + k('moved') + k('cut')], ['Dépensé sur les chantiers', k('w.site')], ['Matériaux achetés, stock déduit', k('w.goods') + d('stock')], ['Ouvriers venus de chez elle', k('w.men')], ['Quai, transport et loyers', k('w.haul')], ['Part des associés de consortium', k('w.shared') - d('mates') + d('mine')], ['Pénalités', k('w.pen') - k('cut')]] },
    { n: 'Atelier et usines', L: [['Machines et réparations vendues', k('s.sale') + d('dueShop') - d('aheadShop')], ['Matières, stock déduit', k('s.goods') + d('stockShop')], ['Salaires', k('s.wages')], ['Transport', k('s.haul')], ['Usure des outils', k('s.wear')], ['Pénalités', k('s.pen')]] },
    { n: 'Placements', L: [['Mensualités, loyers et dividendes', k('p.in')], ['Gain sur ses parts', k('p.move') + parts - parts0 - k('moved')]] }].map(s => ({ ...s, v: s.L.reduce((t, l) => t + l[1], 0) }));
  const act = secs.reduce((t, s) => t + s.v, 0), capIn = k('m.cap'), paid = -k('m.div'), have = [['Caisse', Math.max(0, N.cash)], ['Travaux faits, pas encore payés', N.due + N.dueShop], ['Matériaux, sur place et en mer', N.stock + N.stockShop], ['Maisons et places de marché', N.homes], ['Parts de sociétés', N.firms], ['Eaux, entrepôts et programmes', N.other], ['Avancé à des consortiums', N.mine], ['Hall et usines, usure déduite', net]];
  const owe = [['Avances des clients, pas encore bâties', N.ahead + N.aheadShop], ['Avancé par ses associés', N.mates], ['Bons de chantier', N.bons], ['Obligations', N.notes], ['Avance de sa maison d’origine', N.house], ['Prêts', N.loan], ['Découvert', Math.max(0, -N.cash)]], sum = L => L.reduce((t, l) => t + l[1], 0), total = sum(have), debt = sum(owe), equity = total - debt;
  const open = O.net + O.due + O.dueShop + O.stock + O.stockShop + parts0 + O.mine + O.cash - O.ahead - O.aheadShop - O.mates - O.bons - O.notes - O.house - O.loan, result = equity - open - capIn + paid, fixed = k('f.wages'), interest = k('m.interest'), tax = k('m.tax'), other = result - (act + fixed - amort + interest + tax);
  const h = x.home, home = h ? { n: x.origin, sales: h.months.filter(m => m.day >= F.from).reduce((t, m) => t + m.s, 0), res: h.months.filter(m => m.day >= F.from).reduce((t, m) => t + m.r, 0), cash: h.cash } : null;
  return { from: F.from, W: true, secs, act, fixed, amort, interest, tax, other, result, capIn, paid, have, owe, total, debt, equity, open, home, sales: secs[0].L[0][1] + secs[1].L[0][1], cash: x.cash, net, gross, pic: N };
}
const firmStock = x => Object.entries(x.unsold || {}).reduce((t, [g, q]) => t + stockWorth(x, g, q), 0);
function firmStatement(x) {
  if (isWorks(x)) return worksStatement(x);
  const O = x.fy || (x.fy = firmOpen(x)), T = O.T, v = ks => ks.reduce((t, k) => t + (T[k] || 0), 0), f = siteOfFirm(x), stock = firmStock(x), capex = -v(['capex']), parts = Math.max(0, O.parts - v(['put']));
  const dotIn = f && O.net + capex < siteWorth(f) * 0.1 ? firmSiteNet(f) : 0, gross = O.gross + capex + (dotIn ? siteWorth(f) : 0), amort = f ? Math.min(O.net + capex + dotIn, gross / ACCOUNTING.siteLifeYears * (state.day - O.from) / 365) : 0, net = Math.max(0, O.net + capex + dotIn - amort);
  const lines = FIRM_PL.map(([l, ks]) => [l, v(ks)]); lines.splice(1, 0, ['Variation du stock invendu', stock - O.stock]);
  const ebe = lines.reduce((t, [, a]) => t + a, 0), interest = v(['interest']), tax = v(['tax']), subs = v(['subs', 'rentIn']), paid = -v(['div', 'back']), capIn = v(['recap', 'sister']), loan = x.loan || 0, notes = notesOf(x);
  const cash = Math.max(0, x.cash), over = Math.max(0, -x.cash), total = net + stock + parts + cash, equity = total - loan - notes - over, open = O.net + O.stock + O.parts + O.cash - O.loan - O.notes;
  const result = equity - open - capIn - dotIn + paid, other = result - (ebe - amort + interest + tax + subs);
  return { from: O.from, lines, ebe, amort, interest, tax, subs, other, result, paid, capIn, dotIn, capex, net, stock, parts, cash, total, loan, notes, over, open, equity, gross };
}
function firmsClose(year) {
  const R = o => JSON.parse(JSON.stringify(o, (k, v) => k === 'pic' ? undefined : typeof v === 'number' ? Math.round(v) : v));
  for (const x of [...liveFirms(), ...worksHolders()]) {
    const S = firmStatement(x); if (S.W) { x.years = [{ year, ...R(S) }, ...(x.years || [])].slice(0, FIRM_YEARS); x.fy = worksOpenFy(x); x.fy.O.net = S.net; x.fy.O.gross = S.gross; continue; } x.years = [{ year, ...R(S) }, ...(x.years || [])].slice(0, FIRM_YEARS);
    x.fy = { from: state.day, T: {}, cash: x.cash, loan: S.loan, notes: S.notes, stock: S.stock, parts: S.parts, net: S.net, gross: S.gross };
  }
}
// La clôture de l'exercice : compte de résultat de l'année et bilan au 31 décembre de chaque société publique
function closeBooks(year) {
  firmsClose(year);
  const B = state.books = state.books || { base: {}, carts: [] };
  B.carts = B.carts || [];
  const d0 = yearStartDay(year), d1 = yearStartDay(year + 1), list = [];
  const zero = { cash: 0, advance: 0, capital: 0, dividends: 0, stock: 0, enRoute: 0, assets: {}, dotations: 0, reserves: 0, flows: {}, capexCum: 0, day: d0 };
  const next = {};
  for (const key of bookKeys()) {
    const F = bookFigures(key, B, d1), O = B.base[key] || zero, from = Math.max(d0, O.day ?? d0);
    const df = k => (F.flows[k] || 0) - (O.flows[k] || 0);
    const real = F.assets.filter(a => !a.wip), wip = F.assets.filter(a => a.wip);
    const netOpen = Object.values(O.assets).reduce((t, v) => t + v, 0);
    const assets = {};
    let netClose = 0, gross = 0, amort = 0, dotIn = 0;
    for (const a of F.assets) { const v = assetNet(a, d1); assets[a.id] = v; netClose += v; if (!a.wip) { gross += a.gross; amort += assetAmort(a, from, d1); } if (a.state && !(a.id in O.assets)) dotIn += a.gross; }
    const capex = F.capexCum - O.capexCum;
    const outs = netOpen + capex + dotIn - amort - netClose; // immobilisations sorties (site démoli, chantier abandonné)
    // Le compte de résultat
    let lines, sub;
    if (F.kind === 'snd') {
      lines = [['Ventes', df('sales')], ['Coût d’achat des marchandises vendues', -df('cogs')]];
      sub = ['Marge commerciale', lines[0][1] + lines[1][1]];
      lines.push(['Droits de quai', -df('quay')], ['Cabotage', -df('cabotage')], ['Loyers d’entrepôts', -df('rent')], ['Charroi payé à la Société de transport', -df('transport')], ['Stocks récupérés (camps démontés…)', df('recovered')], ['Stocks sortis sans paiement', -df('lost')]);
    } else if (F.kind === 'snt') {
      lines = [['Recettes du charroi', df('revenue')], ['Salaires des charretiers', -df('wages')], ['Droits de quai', -df('quay')]];
      sub = null;
    } else {
      lines = [['Chiffre d’affaires', df('sales')], ['Variation des stocks de produits', F.stock - O.stock], ['Salaires', -df('wages')], ['Intrants', -df('inputs')], ['Transport', -df('transport')], ['Usure des outils', -df('wear')], ['Modernisation des sites', -df('modern')], ['Impôt sur les bénéfices', -df('tax')], ...(df('subs') || df('hq') ? [['Reçu de ses filiales, moins ce qu’elle leur prête', df('subs')], ['Paie du siège', -df('hq')]] : [])];
      sub = null;
    }
    const ebe = lines.reduce((t, [, v]) => t + v, 0);
    const dividends = F.dividends - O.dividends, dotations = O.dotations + dotIn;
    const assetsTotal = netClose + F.stock + F.enRoute + Math.max(0, F.cash), overdraft = Math.max(0, -F.cash);
    const equity = assetsTotal - F.advance - overdraft;
    const known = ebe - amort - outs;
    const other = equity - (F.capital + dotations + O.reserves - dividends) - known;
    const result = known + other;
    list.push({ key, name: bookName(key), kind: F.kind, lines, sub, ebe, amort, outs, other, result, dividends, capitalIn: F.capital - O.capital, dotIn, capex,
      actif: { gross, amortCum: gross - (netClose - wip.reduce((t, a) => t + a.gross, 0)), wip: wip.reduce((t, a) => t + a.gross, 0), net: netClose, stock: F.stock, enRoute: F.enRoute, cash: Math.max(0, F.cash), total: assetsTotal },
      passif: { capital: F.capital, dotations, reserves: O.reserves, result, dividends, equity, advance: F.advance, overdraft, total: equity + F.advance + overdraft },
      opening: { equity: O.capital + O.dotations + O.reserves, assets: netOpen + O.stock + O.enRoute + Math.max(0, O.cash) } });
    next[key] = bookCarry(F, assets, dotations, O.reserves + result - dividends, d1);
    if (key === 'snt') for (const a of F.assets) if (a.fresh) B.carts.push({ gross: a.gross, day: a.day });
  }
  B.base = next;
  const R = state.yearReports = state.yearReports || { economy: [], enterprises: [] };
  (R.accounts = R.accounts || []).unshift({ year, partial: B.partialFrom || null, list });
  delete B.partialFrom;
}
// Chaque semaine : les chantiers programmés par les programmes d'expansion, à leur échéance
function expansionProgramsWeek() {
  entOwnWorksWeek(); // lot R14b : agrandissements commandés sur la fiche d'une entreprise (niveau visé)
  for (const t in state.enterprises) {
    const prog = state.enterprises[t].expansion;
    if (!prog) continue;
    for (const s of prog.schedule) { if (s.status === 'pending' && s.dueDay <= state.day) unlockExpansionSlot(t, s); }
  }
}
function unlockExpansionSlot(t, s) {
  const ent = state.enterprises[t];
  const before = state.projects.length;
  let err;
  if (s.kind === 'expand' || s.kind === 'extension') { // un niveau, ou l'extension d'un bâtiment plein
    const f = facilityById(s.facilityId);
    err = f ? createExpansion(f, true) : 'le site n’existe plus';
  } else err = launchEntSite(t); // un nouveau site, à l'endroit que l'entreprise choisit
  if (err) {
    s.status = 'impossible'; s.why = err;
    recordChoice('Entreprises publiques', `programme d’expansion : ${ENTERPRISES[t].name}`, `chantier impossible (${err}) ; la somme reste bloquée`);
    pushEvent('expimp:' + t + ':' + (s.facilityId || s.dueDay), 1, `${ENTERPRISES[t].name} : un chantier du programme d’expansion est impossible (${err}) ; la somme reste bloquée.`, goTo('holdings', 'Entreprises publiques'));
    addLog(`${ENTERPRISES[t].name} : chantier du programme d’expansion impossible (${err}). La somme reste bloquée.`);
    return;
  }
  const p = state.projects[before];
  p.entType = t;
  p.name += ' (programme d’expansion)';
  // Dépassement : si le coût réel dépasse la somme débloquée (le prix a monté), le Trésor complète
  const real = tenderCost(p);
  if (real > s.cost + 0.5) {
    const over = real - s.cost;
    if (entLinked(t, 'capex') && over <= spendableCapital() && over <= entCapexLeft()) { stateBrings(t, over); ent.cash += over; txn(ent, 'recap', over, '', 0, 'Trésor'); ent.capital += over; state.pendingCapital += over; noteEntCap(t, 'topup', over); addLog(`${ENTERPRISES[t].name} : le chantier programmé coûte ${fmt(over)} de plus que prévu (${fmt(real)} au lieu de ${fmt(s.cost)}) ; le Trésor complète.`); }
    else addLog(`${ENTERPRISES[t].name} : le chantier programmé coûte ${fmt(over)} de plus que prévu ; le Trésor ne peut pas compléter pour l’instant${!entLinked(t, 'capex') ? ' (entreprise débranchée des apports du Trésor)' : over > entCapexLeft() ? ' (budget des agrandissements dépensé)' : ''}.`);
  }
  s.status = 'launched'; s.projectId = p.id; s.realCost = real;
  ent.expansion.spent += s.cost;
  recordChoice('Entreprises publiques', `programme d’expansion : ${ENTERPRISES[t].name}`, `chantier débloqué (${fmt(s.cost)}${real > s.cost + 0.5 ? `, +${fmt(real - s.cost)} du Trésor` : ''}) — ${p.name}`);
  addLog(`${ENTERPRISES[t].name} : chantier du programme d’expansion débloqué (${fmt(s.cost)}) — ${p.name}.`);
}
// ---------- Agrandissements commandés sur la fiche d'une entreprise (lot R14b) ----------
// Le joueur fixe un niveau visé par site (agrandir un niveau = viser le niveau d'après). L'entreprise lance elle-même, un chantier à la
// fois par site, l'agrandissement suivant (un niveau, ou l'extension d'un bâtiment plein) jusqu'au niveau visé : chantier de l'entreprise,
// hors de la file et du plafond des Travaux publics ; ouvriers embauchés et payés par elle, sur sa caisse. Ce qui manque à sa caisse
// (au-delà de sa réserve de sécurité), le Trésor l'apporte en capital (robinet annuel des entreprises) ; sinon le site attend, avec la raison.
function siteGrowthRefusal() {
  if (fxS('entDoctrine') === 'mixte') return 'Doctrine industrielle (Économie), mixte : les entreprises montent seules leurs sites de niveau.';
  if (!fxS('publicLevels', true)) return 'Doctrine industrielle (Économie), initiative privée : les sites publics ne grandissent plus.';
  return null;
}
function entOwnStep(t, f) {
  const lvl = f.level || 1;
  if (!f.targetLevel || lvl >= f.targetLevel) { delete f.targetLevel; delete f.targetWhy; return; }
  if (state.projects.some(p => p.type === 'expand' && p.facilityId === f.id && ['active', 'queued'].includes(p.status))) { f.targetWhy = null; return; }
  const refusal = siteGrowthRefusal();
  if (refusal) { f.targetWhy = refusal; return; }
  const g = nextGrowth(f);
  if (!g.kind) { f.targetWhy = g.why; return; }
  const ent = enterpriseFor(t), cost = specCost(g.spec) > BTP.from && worksOpen() ? buildCost(specCost(g.spec)) : specCost(g.spec);
  const locked = ent.expansion ? Math.max(0, ent.expansion.total - ent.expansion.spent) : 0; // réservé au programme d'expansion annuel
  const free = Math.max(0, ent.cash - entSafetyReserve(t) - locked);
  const room = () => entLinked(t, 'capex') ? Math.min(spendableCapital() - state.pendingCapital, entCapexLeft()) : 0;
  const need = Math.max(0, cost - free);
  if (need > room() + 1e-9) {
    f.targetWhy = `la caisse de l’entreprise ne suffit pas (${fmt(free)} au-delà de sa réserve, pour ${fmt(cost)}) et le Trésor ne peut pas apporter les ${fmt(need)} qui manquent${!entLinked(t, 'capex') ? ' (entreprise débranchée des apports du Trésor : elle s’agrandit sur sa seule caisse)' : need > entCapexLeft() ? ' (budget des agrandissements dépensé)' : ' (Trésor insuffisant)'}`;
    return;
  }
  const before = state.projects.length, err = createExpansion(f, true);
  if (err) { f.targetWhy = err; return; }
  const p = state.projects[before];
  p.name += ' (sur ordre, par l’entreprise)';
  const real = tenderCost(p), needReal = Math.max(0, real - free), top = needReal <= room() + 1e-9 ? needReal : need;
  if (top > 0) { stateBrings(t, top); ent.cash += top; txn(ent, 'recap', top, '', 0, 'Trésor'); ent.capital += top; state.pendingCapital += top; noteEntCap(t, 'topup', top); }
  f.targetWhy = null;
  addLog(`${ENTERPRISES[t].name} : ${p.name}, financé sur sa caisse${top > 0 ? ` et par ${fmt(top)} de capital du Trésor` : ''} (${fmt(real)} environ).`);
}
function entOwnWorksWeek() {
  // Un agrandissement d'entreprise resté dans la file des Travaux publics (versions antérieures) est lancé par l'entreprise
  for (const p of state.projects) if (p.entType && !p.private && p.status === 'queued' && !p.await) { const err = launchProject(p, true); if (err) p.blockers = [err]; }
  for (const t in state.enterprises) for (const f of publicSites(t)) if (f.targetLevel) entOwnStep(t, f);
}
// Viser un niveau pour des sites d'une même entreprise ; to = null : un niveau de plus que le niveau actuel (ou visé)
function setSitesTarget(ids, to) {
  const refusal = siteGrowthRefusal();
  if (refusal) return refusal;
  let n = 0, last = null;
  for (const id of ids) {
    const f = facilityById(id);
    if (!f || f.firm || f.ruin) continue;
    const want = to === null ? Math.max(f.level || 1, f.targetLevel || 0) + 1 : Math.floor(to);
    if (want <= (f.level || 1) && !f.targetLevel) continue;
    if (want <= (f.level || 1)) { delete f.targetLevel; delete f.targetWhy; n++; continue; } // viser le niveau actuel annule l'ordre
    f.targetLevel = Math.min(want, depositMaxLevel(f)); last = f; n++;
  }
  if (!n) return 'Rien à agrandir : le niveau visé n’est pas au-dessus du niveau actuel.';
  entOwnWorksWeek();
  const why = ids.map(i => facilityById(i)).filter(f => f && f.targetLevel && f.targetWhy).map(f => f.targetWhy)[0];
  return why ? `Ordre donné pour ${fmtP(n)} site${n > 1 ? 's' : ''} ; en attente : ${why}.` : null;
}
// Un même effectif pour chaque site d'un groupe : l'effectif voulu (État entrepreneur, automatique ou fixe) ou le plancher (doctrine mixte)
function setSitesStaff(ids, n) {
  const mixte = fxS('entDoctrine') === 'mixte', want = Math.max(0, Math.floor(Number(n) || 0));
  for (const id of ids) {
    const f = facilityById(id);
    if (!f || f.firm) continue;
    if (mixte) f.staffMin = Math.min(want, staffFloorMax(f));
    else if (maxOf(f, 'N') > 0) f.wanted.N = clamp(want, 0, maxOf(f, 'N'));
    if (foremenFollow(f)) f.wanted.Q = foremenFor(f, f.wanted.N || 0); // les contremaîtres suivent les N (correctif du 1er décembre)
  }
}
// ================= Livre de caisse de chaque entreprise (24 décembre 2026, demande de l'auteur) =================
// Chaque mouvement de caisse d'une entreprise publique, d'une autorité portuaire ou d'une société privée s'inscrit (txn) : le jour, sa nature, le montant, le bien,
// la quantité, avec qui. Ce qu'aucun endroit du jeu n'a inscrit est rattrapé après chaque étape de la semaine (ledgerMark) sous le nom de l'étape : le livre tombe
// toujours juste. Le détail est gardé BOOK.detail mois, les totaux par nature BOOK.months mois.
const BOOK = { detail: 3, months: 24 };
function publicEntities() {
  const out = {};
  if (state.snd) out.snd = state.snd;
  if (state.snt) out.snt = state.snt;
  for (const t in state.enterprises) out['ent:' + t] = state.enterprises[t];
  return out;
}
const worksHolders = () => [...btpAll(), ...ateliers().filter(z => z.local && !z.ei)]; // entreprises de travaux et ateliers du pays
const bookHolders = () => [...plHolders().map(x => x[1]), ...(state.firms || []).filter(x => !x.closed), ...worksHolders()];
const bookOf = (e, before = e.cash) => e.cashBook || (e.cashBook = { L: [], hist: [], at: before, sum: 0 });
// À appeler juste après le mouvement de caisse
function txn(e, k, v, g = '', q = 0, w = '') {
  if (!e || !(Math.abs(v) > 1e-9)) return;
  const B = bookOf(e, e.cash - v); B.sum += v; if (e.fy && e.fy.T) e.fy.T[k] = (e.fy.T[k] || 0) + v; if (e.fy && e.fy.K) { const n = worksKind(k, w || '', g); e.fy.K[n] = (e.fy.K[n] || 0) + v; }
  for (let i = B.L.length - 1; i >= 0 && B.L[i][0] === state.day; i--) { const x = B.L[i]; if (x[1] === k && x[3] === g && x[5] === w) { x[2] += v; x[4] += q; return; } }
  B.L.push([state.day, k, v, g, q, w]);
}
// Le nom de celui d'en face : une entreprise, une société, une centrale, un chantier, la réserve
const actorName = f => !f ? '' : f.res ? 'Réserve stratégique' : f.snd ? DISTRIBUTION.name : f.house ? 'Maison de commerce' : f.acct ? ((centralState().accts[f.acct] || {}).name || '') : f.type && FACILITIES[f.type] ? siteLabel(f) : '';
// Après chaque étape : ce qui a bougé sans être inscrit prend le nom de l'étape
function ledgerMark(step) {
  for (const e of bookHolders()) {
    const B = bookOf(e), d = e.cash - B.at - B.sum;
    if (Math.abs(d) > 1e-6) txn(e, 'step:' + step, d);
    B.at = e.cash; B.sum = 0;
  }
}
// Les importations de la Société (lot V4E-2). Plus d'importation sur la prévision de ses ventes : elle n'importe que le déficit du marché local lu à la bourse.
//  - Règle 2, un bien produit dans le pays (une offre de la bourse sur les 4 dernières semaines) : quand le spread dépasse le seuil depuis 8 semaines de suite et que la réserve
//    de ce bien est vide ou n'existe pas, elle importe le manque mensuel × (1 mois + la durée du trajet), moins ce qu'elle a (stock et en mer).
//  - Règle 3, un bien que personne ne produit (les outils) : un flux régulier. Prévision = la demande moyenne de la bourse sur 3 mois ; stock visé = prévision × (délai mesuré + 1 mois) ;
//    chaque semaine elle commande le quart de l'écart avec ce qu'elle a ; la première fois, elle attend un mois pour voir les offres de la bourse.
// Elle garde ici les soldes : un stock qui dort se vend moins cher, pour libérer la caisse.
function sndForecastImports() {
  const snd = state.snd, D = DISTRIBUTION;
  snd.salesHist = [{ ...(snd.soldWeek || {}) }, ...(snd.salesHist || [])].slice(0, D.forecastWeeks);
  snd.soldWeek = {};
  // Soldes : ce qui dort se vend moins cher, pour libérer la caisse
  // (seulement ce qui dépasse les réserves des entrepôts et les besoins des chantiers, camps et ateliers : cela, l'État l'attend)
  snd.clearance = {};
  const reserved = {}, kept = {}; // kept : ce que l'État attend, sans les volumes à exporter (ceux-là, le vieux stock peut les servir)
  for (const t of stockTargets()) { reserved[t.good] = (reserved[t.good] || 0) + t.qty; if (!t.noImport) kept[t.good] = (kept[t.good] || 0) + t.qty; }
  snd.reservedLast = kept;
  snd.ageHist = [Object.fromEntries(Object.entries(snd.stock).filter(([, q]) => q > 0.01)), ...(snd.ageHist || [])].slice(0, D.oldStockWeeks);
  for (const [g, q] of Object.entries(snd.stock)) {
    if (q <= 0.01 || GOODS[g].well || (PERISHABLE.skipClearance && GOODS[g].perishable)) continue; // un périssable ne se solde pas : il est perdu (lot R10, partie 8)
    const free = q - (reserved[g] || 0);
    const weekly = snd.salesHist.reduce((t, h) => t + (h[g] || 0), 0) / Math.max(1, snd.salesHist.length);
    if (snd.salesHist.length >= D.forecastWeeks && free > 0 && free > weekly * D.clearanceWeeks) snd.clearance[g] = D.clearanceDiscount;
  }
  snd.rules = {};
  for (const g of Object.keys(state.spread || {})) sndImportRule(g);
}
// Le délai réel d'un bien, mesuré sur ses dernières livraisons (de la commande au déchargement), en semaines ; à défaut, le délai prévu de la route
const sndDelayWeeks = (g, route) => { const h = (state.snd.delays || {})[g]; const lead = orderedLeadWeeks(route); return h && h.length ? Math.min(h.reduce((t, x) => t + x, 0) / h.length / 7, lead + SPREAD.delayMarginWeeks) : lead; }; // la mesure est plafonnée au trajet plus 4 semaines : un mouillage long ne gonfle pas le stock visé
// Ce que les boutiques demandent vraiment par mois, plus la recherche : pour un bien de la maison, les étagères vides de tous les commerçants ne font pas une demande (25 décembre 2026)
const SHELF_GOODS = ['clothes', 'fineClothes', 'furniture', 'appliances'];
function retailMonth(g) {
  let q = 0; for (const m of Object.values(state.markets || {})) { const H = (m.tradeHist || []).slice(0, 4); if (H.length) q += H.reduce((t, w) => t + ((w[g] || {}).demand || 0), 0) / H.length; }
  const R = state.goodsHist || []; return (q * 1.05 + (R.length ? R.reduce((t, w) => t + ((w[g] || {}).research || 0), 0) / R.length : 0)) * WEEKS_PER_MONTH + (g === 'appliances' ? 10 : 0);
}
function sndImportRule(g) {
  const snd = state.snd, e = state.spread[g], R = snd.rules[g] = { rule: null, why: '' };
  if (!e || !importableGood(g)) return;
  const b = bestRoute(g), pledge = concOf() && g === 'food' ? concFood() : 0; // le cahier des charges du concessionnaire : deux semaines de vivres
  if (!b) return;
  const lead = orderedLeadWeeks(b.route), sea = sumQty(state.ships, s => s.good === g && s.owner === 'snd' && s.status !== 'done'), have = Math.max(0, snd.stock[g] || 0) + sea;
  Object.assign(R, { stock: Math.max(0, snd.stock[g] || 0), sea, lead });
  let need = 0;
  Object.assign(R, { bid: e.netHi, landed: importParity(g) });
  if (pledge > have + 0.5) { need = Math.ceil(pledge - have); Object.assign(R, { rule: 'flux', monthly: weeklyUse(g) * WEEKS_PER_MONTH, target: pledge, delay: lead }); }
  if (!need && !SHELF_GOODS.includes(g) && e.netHi !== null && e.netHi !== undefined && e.netHi < importParity(g) - 1e-6) { // un bien de la maison se juge à ce que les familles demandent en boutique, pas au dernier acheteur resté sans vendeur
    R.rule = spreadProduced(g) ? 'spread' : 'flux'; R.why = `prix trop bas pour importer : les acheteurs sans preneur offrent ${fmt(e.netHi)} au port, l’importation coûte ${fmt(importParity(g))} (marchandise, fret et douane)`; return; }
  if (need) R.why = 'le stock du cahier des charges';
  else if (spreadProduced(g)) {
    const thr = spreadThreshold(g), rg = reserveState().goods[g];
    Object.assign(R, { rule: 'spread', spread: e.spread, thr, weeks: e.over });
    const young = SHELF_GOODS.includes(g) || ['cotton', 'cloth', 'leather'].includes(g); // le premier atelier du pays ne doit pas vider les boutiques : pour ces biens, on importe tout de suite ce qu'il ne fait pas encore
    if (!young && e.over < SPREAD.importAfterWeeks) { R.why = e.over ? `le spread est au-dessus du seuil depuis ${fmt(e.over)} semaine${e.over > 1 ? 's' : ''} (il en faut ${fmt(SPREAD.importAfterWeeks)})` : 'le spread est sous le seuil : la bourse suffit'; return; }
    if (reserveState().agency && reserveStoreOf(g) && rg && rg.qty > 0.5) { R.why = 'la réserve de ce bien a du stock : elle vend d’abord'; return; }
    const shortage = young ? Math.max(0, (SHELF_GOODS.includes(g) ? retailMonth(g) : e.demandMonth) - localOutput(g) * WEEKS_PER_MONTH) : Math.max(0, e.demandMonth - e.offerMonth);
    R.shortage = shortage; R.target = shortage * (1 + lead / WEEKS_PER_MONTH);
    need = Math.floor(R.target - have);
    if (need <= 0) { R.why = 'ce qu’elle a, en stock et en mer, couvre déjà le manque'; return; }
  } else {
    const h = e.hist, asked = h.reduce((t, x) => t + x.d, 0) / Math.max(1, h.length), monthly = SHELF_GOODS.includes(g) ? retailMonth(g) : asked, F = snd.flux = snd.flux || {}, x = F[g] || (F[g] = { since: state.day });
    Object.assign(R, { rule: 'flux', monthly });
    if (!(monthly > 0.01)) { R.why = 'aucune demande, ni à la bourse ni des chantiers'; return; }
    const delay = sndDelayWeeks(g, b.route);
    R.delay = delay; R.measured = !!((snd.delays || {})[g] || []).length; R.target = monthly / WEEKS_PER_MONTH * (delay + SPREAD.fluxCoverMonths * WEEKS_PER_MONTH);
    if (state.day < x.since + SPREAD.fluxWaitDays) { R.why = `attend un mois, pour voir les offres de la bourse (jusqu’au ${shortDate(x.since + SPREAD.fluxWaitDays)})`; return; }
    need = Math.floor((R.target - have) * SPREAD.fluxShare + 0.5);
    if (need <= 0) { R.why = 'son stock et ses cargaisons en mer couvrent le stock visé'; return; }
  }
  R.need = need;
  if (regimeOf(g) === 'closed') { R.blocked = 'importation fermée (politique commerciale)'; return; }
  let qty = need;
  if (regimeOf(g) === 'capped') qty = Math.min(qty, Math.floor(capLeft(g)));
  { const unit = Math.max(1e-9, importQuote(g, 1, b.route).cost), afford = Math.floor(Math.max(0, snd.cash) / unit); // lot « manque de capital » : ce que la caisse a empêché de commander, en quantité et en valeur
    if (afford < qty) { R.cashShort = qty - afford; R.cashShortValue = (qty - afford) * unit; } }
  qty = Math.min(qty, Math.floor(Math.max(0, snd.cash) / Math.max(1e-9, importQuote(g, 1, b.route).cost)));
  if (!(qty > 0) || qty * GOODS[g].importPrice < TRADERS.minImportValue) { R.blocked = qty > 0 ? 'commande trop petite : elle attend que l’écart grandisse' : 'caisse de la Société insuffisante'; return; }
  const err = placeImport(g, qty, true, 'snd', b.route, null, ROUTES[b.route].mode === 'sea' ? b.entry.id : null, { forTraders: true });
  if (err) { R.blocked = err; return; }
  policyCount(g, qty);
  R.ordered = qty;
}
// Valeur du stock de la Société (au coût moyen) : une caisse qui baisse peut être un stock qui monte
const sndStockValue = () => Object.entries(state.snd.stock).reduce((t, [g, q]) => t + Math.max(0, q) * (state.snd.avg[g] || marketPrice(g)), 0);
// Recapitalisation d'une entreprise publique de production ou de la Société de transport par le Trésor (ENT_RECAP), décidée par le joueur :
// capital apporté, payé par le Trésor (pendingCapital), hors du robinet annuel des entreprises. Rend un message d'erreur ou null.
function recapitalizeEnt(t, loan = false) {
  const e = t === 'snt' ? state.snt : state.enterprises[t];
  if (!e) return 'Entreprise introuvable.';
  const v = ENT_RECAP;
  if (v > spendableCapital()) return NO_CAPITAL;
  if (loan) { e.cash += v; txn(e, 'advance', v, '', 0, 'Trésor'); e.advance = (e.advance || 0) + v; state.pendingAdvances = (state.pendingAdvances || 0) + v; addLog(`Le Trésor prête ${fmt(v)} : ${ENTERPRISES[t].name}. Elle le rend dès que sa caisse le permet.`); return null; }
  stateBrings(t, v);
  e.cash += v; txn(e, 'recap', v, '', 0, 'Trésor'); e.capital = (e.capital || 0) + v; state.pendingCapital += v; plAdd(e, 'recap', v); // décision du joueur : hors du robinet annuel, qui reste aux avances
  addLog(`Le Trésor recapitalise ${t === 'snt' ? 'la ' + NATIONAL_TRANSPORT.name : ENTERPRISES[t].name} : +${fmt(v)} de capital.`);
  return null;
}
// Compte de résultat (7 décembre 2026, demande de l'auteur) : chaque entreprise publique et chaque autorité portuaire tient, mois par mois,
// ses produits et ses charges par nature (e.pl.month), à côté de son journal de caisse. Lignes : voir PL_LINES (ui_enterprises_trade.js).
function plAdd(e, k, v) { if (!e || !(Math.abs(v) > 1e-9)) return; const P = e.pl = e.pl || { month: {}, hist: [] }; P.month[k] = (P.month[k] || 0) + v; }
// Les comptes qui tiennent un compte de résultat : les entreprises publiques et les autorités portuaires
function plHolders() {
  const out = Object.entries(publicEntities()).map(([k, e]) => [k, e]);
  for (const P of allPorts()) { const a = centralState().accts['port:' + P.depotId]; if (a) out.push(['port:' + P.depotId, a]); }
  return out;
}
// Valeur du stock invendu d'une entreprise de production, au plus bas de son coût d'exploitation et du prix du marché (26 décembre 2026 : au seul coût, une équipe payée sans travail gonflait le stock, puis la perte) : sa variation entre au compte de résultat
const plStockValue = e => { if (!e.type || !FACILITIES[e.type]) return 0; const g = FACILITIES[e.type].output, c = operatingUnitCost(e); return (e.unsold[g] || 0) * Math.min(c ?? Infinity, marketPrice(g)); };
// Chaque mois : le mois écoulé passe à l'historique (6 mois gardés), avec la caisse et le stock de fin de mois
function ledgerMonth() {
  { const label = dateOf(state.day - 8).toLocaleDateString('fr-FR', { timeZone: 'UTC', month: 'long', year: 'numeric' });
    for (const [, e] of plHolders()) {
      const P = e.pl = e.pl || { month: {}, hist: [] }, sv = plStockValue(e);
      if (e.type && FACILITIES[e.type]) P.month.stockVar = sv - (P.stockStart ?? sv);
      P.hist = [{ label, ...P.month, cash: e.cash }, ...(P.hist || [])].slice(0, 6);
      P.month = {}; P.stockStart = sv;
    } }
  for (const a of worksHolders()) if (!a.fy) a.fy = firmOpen(a);
  // Le livre de caisse : le mois se ferme avec ses totaux par nature et sa caisse
  const label = dateOf(state.day - 8).toLocaleDateString('fr-FR', { timeZone: 'UTC', month: 'long', year: 'numeric' });
  for (const e of bookHolders()) {
    const B = bookOf(e), T = {}, first = state.day - (gameDate().getUTCDate() - 1), next = B.L.filter(x => x[0] >= first), later = next.reduce((t, x) => t + x[2], 0); B.L = B.L.filter(x => x[0] < first); // ce qui date déjà du mois neuf y reste
    for (const x of B.L) { const t = T[x[1]] = T[x[1]] || [0, 0]; t[x[2] > 0 ? 0 : 1] += x[2]; }
    B.hist = [{ label, T, cash: e.cash - later, L: B.L.map(x => [x[0], x[1], Math.round(x[2] * 100) / 100, x[3], Math.round(x[4] * 100) / 100, x[5]]) }, ...B.hist].slice(0, BOOK.months); B.L = next;
    for (const m of B.hist.slice(BOOK.detail)) delete m.L;
    delete e.ledger; // l'ancien journal par étape
  }
}

// Mise à jour « v2 finale » : chaque nouveau champ reçoit sa valeur par défaut dans une partie plus ancienne
function migrateFinale(fromVersion) {
  // Lot 1 : techniciens des Travaux publics (une partie ancienne garde sa capacité : 5 chantiers avec le siège, 2 sans)
  if (state.worksTechs === undefined) state.worksTechs = hqBuilt('works') ? 5 : WORKS.techStart;
  // Lot 2 : alertes (événements, alertes masquées), archives des listes
  state.events = state.events || [];
  state.alertMute = state.alertMute || {};
  state.archive = state.archive || {};
  state.bankruptcies = state.bankruptcies ?? state.firms.filter(x => x.closed).length;
  // Lot 8 : débouchés tirés de la population ; Irin par la terre seulement (accord de transit)
  state.deliveryHist = state.deliveryHist || {};
  refreshTransitRoute(); refreshMarkets();
  // Lot 6 : la caisse commune et son stock deviennent des commerçants individuels au marché de la capitale
  if (!state.merchants) {
    state.markets = {};
    const T = state.traders || { cash: 0, loan: 0 };
    createMerchants(Math.max(MERCHANTS.startCapital, T.cash), { ...((state.market || {}).stock || {}) });
    if (T.cash < MERCHANTS.startCapital) state.debt.reserve -= MERCHANTS.startCapital - Math.max(0, T.cash); // le complément vient de l'épargne
    T.cash = 0;
    if (state.market) state.market.stock = {};
  }
  // Lot 5 : vivres en sacs de 100 kg, poisson en kg ; salaires indexés
  if (fromVersion < 20) convertFoodUnits({ food: 10, fish: 1000 });
  state.wageIndex = state.wageIndex || 1;
  if (!state.wageIdx) state.wageIdx = Object.fromEntries(QS.map(q => [q, state.wageIndex])); // les salaires ne suivent plus l'indice des prix (24 décembre 2026) : le barème part de là où il en était
  state.prices = state.prices || {};
  state.priceHist = state.priceHist || [];
  for (const m of Object.values(state.markets || {})) delete m.unservedBy; // lot B : la demande non servie se compte par bien (unservedGoods)
  applyWages();
  // Lot 4 : forêt en hectares ; un site sans logement à moins d'une case : ses ouvriers vivaient sur place (hameau)
  for (const c of state.cells) if (c.forest && c.forestHa === undefined) { c.forestHa0 = forestHa0(c); c.forestHa = c.forestHa0; }
  if (fromVersion < 20) for (const f of state.facilities) { const c = cellOf(f); if (!f.ruin && !housedNear(c)) { c.hamlet = true; c.pop = Math.max(c.pop || 0, Object.values(f.wanted || {}).reduce((t, n) => t + n, 0)); } }
  // Lot 3 : les Transports se détachent du Commerce ; la capitainerie était dans le bureau du commerce
  if (fromVersion < 20 && hqBuilt('commerce') && !(state.hqGranted || []).includes('transport')) state.hqGranted = [...(state.hqGranted || []), 'transport'];
  if (fromVersion < 20 && state.budgets.commerce !== undefined && state.budgets.transport === undefined) state.budgets.transport = state.budgets.commerce;
  // Fourniture régulière : un contrat d'achat signé « selon les besoins » reçoit le volume le plus bas que son pays propose
  for (const c in state.suppliers) for (const g in state.suppliers[c]) {
    const s = state.suppliers[c][g];
    if (!(s.monthly > 0)) s.monthly = Math.max(1, Math.round(((MARKETS[c] || {}).sells || {})[g]?.[0] || 1));
    s.delayHist = s.delayHist || [];
  }
  for (const o of state.offers || []) if (o.kind === 'supplier' && !(o.monthly > 0)) o.monthly = Math.max(1, Math.round(((MARKETS[o.country] || {}).sells || {})[o.good]?.[0] || 1));
}

// Plusieurs parties sauvegardées dans le navigateur : une liste (nom, date de jeu, date d'enregistrement),
// chaque partie sous sa propre clé ; une sauvegarde automatique chaque mois de jeu, toujours au même emplacement.
const SLOTS_KEY = 'rasi-parties';
const slotKey = id => 'rasi-partie-' + id;
function slotList() {
  let list = [];
  try { list = JSON.parse(localStorage.getItem(SLOTS_KEY) || '[]'); } catch (e) { list = []; }
  // L'ancienne sauvegarde unique reste chargeable
  try { if (localStorage.getItem(SAVE_KEY) && !list.some(x => x.id === 'old')) list.push({ id: 'old', name: 'Ancienne sauvegarde', saved: null, game: '' }); } catch (e) { /* rien */ }
  return list;
}
// L'état sans ce qui se recalcule au chargement (temps de traversée des cases, refaits par afterMapChange)
const saveJson = () => JSON.stringify(state, function (k, v) { return (k === 'cross' || k === 'cartCross') && 'terrain' in this ? undefined : v; });
// Place prise par les parties de ce jeu dans la mémoire du navigateur (en Ko, approximatif)
function storageKb() {
  let n = 0;
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('rasi')) n += k.length + (localStorage.getItem(k) || '').length; } } catch (e) { /* stockage indisponible */ }
  return n * 2 / 1024; // deux octets par caractère
}
function writeSlot(id, name) {
  try {
    localStorage.setItem(slotKey(id), saveJson());
    const list = slotList().filter(x => x.id !== id && x.id !== 'old');
    list.unshift({ id, name, saved: Date.now(), game: shortDate(state.day), treasury: Math.round(state.treasury), pop: Math.round(totalPopulation()) });
    localStorage.setItem(SLOTS_KEY, JSON.stringify(list));
    return null;
  } catch (e) { return 'Mémoire du navigateur pleine : supprimez une sauvegarde, ou exportez la partie en fichier.'; }
}
function readSlot(id) {
  const raw = localStorage.getItem(id === 'old' ? SAVE_KEY : slotKey(id));
  if (!raw) throw new Error('vide');
  applyState(JSON.parse(raw));
}
function deleteSlot(id) {
  try {
    localStorage.removeItem(id === 'old' ? SAVE_KEY : slotKey(id));
    localStorage.setItem(SLOTS_KEY, JSON.stringify(slotList().filter(x => x.id !== id && x.id !== 'old')));
  } catch (e) { /* rien */ }
}
// Chaque mois de jeu : la sauvegarde automatique (écrasée à chaque fois)
function autoSave() { const err = writeSlot('auto', 'Sauvegarde automatique (chaque mois)'); if (err) toast('Sauvegarde automatique impossible. ' + err); }
function savesHtml() {
  const list = slotList();
  let html = `<p><input id="saveName" type="text" maxlength="40" placeholder="Nom de la partie" value="Partie du ${shortDate(state.day)}"> <button data-slot-action="new">Sauvegarder la partie en cours</button></p>`;
  if (!list.length) return html + '<p><small>Aucune partie sauvegardée dans ce navigateur.</small></p>';
  html += '<table class="grid"><tr><th>Partie</th><th>Date de jeu</th><th>Trésorerie</th><th>Population</th><th>Enregistrée le</th><th></th></tr>';
  for (const x of list) {
    const when = x.saved ? new Date(x.saved).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—';
    html += `<tr><td>${esc(x.name)}</td><td>${esc(x.game || '—')}</td><td>${x.treasury != null ? fmt(x.treasury) : '—'}</td><td>${x.pop != null ? fmtP(x.pop) : '—'}</td><td>${when}</td>`
      + `<td><button data-slot-action="load" data-slot="${esc(x.id)}">Charger</button>`
      + (x.id === 'old' ? '' : ` <button data-slot-action="overwrite" data-slot="${esc(x.id)}">Écraser</button>`)
      + ` <button data-slot-action="delete" data-slot="${esc(x.id)}">Supprimer</button></td></tr>`;
  }
  return html + `</table><p><small>Mémoire utilisée : ${fmt(storageKb())} Ko sur environ 5 000 permis par le navigateur.</small></p>` + '<p><small>Les sauvegardes restent dans ce navigateur. Pour les garder ailleurs ou changer d’ordinateur : Exporter (fichier), puis Importer.</small></p>';
}
function openSaves() {
  const d = document.getElementById('savesDialog');
  if (!d) return;
  document.getElementById('savesBody').innerHTML = savesHtml();
  if (!d.open) d.showModal();
}
function savesClick(e) {
  const b = e.target.closest('[data-slot-action]');
  if (!b) return;
  const id = b.dataset.slot, act = b.dataset.slotAction;
  const name = (slotList().find(x => x.id === id) || {}).name;
  if (act === 'new') {
    const n = (document.getElementById('saveName').value || '').trim() || `Partie du ${shortDate(state.day)}`;
    const err = writeSlot('p' + Date.now(), n);
    toast(err || 'Partie sauvegardée : ' + n);
  } else if (act === 'overwrite') {
    if (!confirm(`Remplacer « ${name} » par la partie en cours ?`)) return;
    toast(writeSlot(id, name) || 'Partie sauvegardée : ' + name);
  } else if (act === 'delete') {
    if (!confirm(`Supprimer « ${name} » ? C’est définitif.`)) return;
    deleteSlot(id);
    toast('Sauvegarde supprimée');
  } else if (act === 'load') {
    try { readSlot(id); toast('Partie chargée : ' + name); document.getElementById('savesDialog').close(); return; }
    catch (err) { toast(err.message === 'version' ? 'Sauvegarde d’une version plus récente du jeu' : 'Sauvegarde illisible'); }
  }
  openSaves();
}
function saveGame() { openSaves(); }
function loadGame() { openSaves(); }

function exportGame() {
  const blob = new Blob([saveJson()], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `rasi-${gameDate().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function importGame(file) {
  file.text()
    .then(t => { applyState(JSON.parse(t)); toast('Partie importée'); })
    .catch(() => toast('Fichier illisible'));
}
