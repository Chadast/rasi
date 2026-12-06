'use strict';
// Partie jouée (lot T) : le moteur. Joue la partie jour par jour comme l'horloge du jeu (cérémonies et objectifs annuels
// validés tels que proposés), fait jouer le scénario (scenario.js), tient les sentinelles et les relevés de chaque semaine
// et de chaque mois, contrôle que toutes les pages s'affichent, puis fait le compte rendu (compte_rendu.js).
// Chargé seulement dans la copie du jeu faite par lancer.py (index.html?jouer), jamais par le jeu.
(function () {
  const params = new URLSearchParams(location.search);
  const PJ = window.PJ = {
    anomalies: [], lignes: [], semaines: [], mois: [], chantiers: {}, erreurs: [], pages: [], nan: [],
    commercants: { entrees: [], sorties: [] }, societes: { entrees: [], faillites: [] }, contrats: [], avances: {},
    controles: 0, enControle: false, debutReel: null, finReel: null, interrompue: null,
  };

  // ---------- Dates ----------
  const T0 = () => dateOf(0).getTime();
  PJ.jour = (a, m, j) => Math.round((Date.UTC(a, m - 1, j) - T0()) / 86400000);
  PJ.date = d => shortDate(d ?? state.day);
  const moisDe = d => { const t = dateOf(d); return t.getUTCFullYear() * 100 + t.getUTCMonth() + 1; };
  PJ.nomMois = k => new Intl.DateTimeFormat('fr-FR', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(Math.floor(k / 100), k % 100 - 1, 1)));
  // ?sansjoueur&annees=10 : la partie sans joueur (fondations et objectifs validés tels que proposés, aucun scénario), relevé en CSV seulement
  const sansJoueur = params.has('sansjoueur');
  const fin = params.get('jusqua') ? params.get('jusqua').split('-').map(Number) : sansJoueur ? [1860 + Number(params.get('annees') || 10), 1, 1] : [1863, 1, 1];

  // ---------- Anomalies : rouge (grave) puis orange ; une même clé ne se répète pas, elle se compte ----------
  PJ.etapeCourante = 0;
  PJ.anomalie = (niveau, titre, detail = '', cle = null) => {
    const k = cle || niveau + ':' + titre + ':' + detail;
    const a = PJ.anomalies.find(x => x.cle === k);
    if (a) { a.fois++; a.dernier = state.day; if (niveau === 'rouge') a.niveau = 'rouge'; return a; }
    const n = { niveau, titre, detail, cle: k, jour: state.day, dernier: state.day, etape: PJ.etapeCourante, fois: 1 };
    PJ.anomalies.push(n);
    return n;
  };
  // Une ligne du tableau des étapes (l'étape elle-même, ou une vérification qui s'y rattache)
  PJ.ligne = (etape, l) => { const x = { etape, jour: state.day, ...l }; PJ.lignes.push(x); return x; };

  // ---------- Erreurs JavaScript ----------
  const erreur = (src, msg) => {
    msg = String(msg).slice(0, 400);
    if (PJ.enControle) { PJ.controleErreur = msg; return; } // pendant le contrôle des pages : la page en échec le dit
    PJ.erreurs.push({ jour: state ? state.day : 0, src, msg });
    PJ.anomalie('rouge', 'Erreur JavaScript', msg, 'js:' + msg.slice(0, 120));
  };
  window.addEventListener('error', e => erreur('erreur', `${e.message} (${(e.filename || '').split('/').pop()}:${e.lineno})`));
  window.addEventListener('unhandledrejection', e => erreur('promesse', e.reason && e.reason.stack || e.reason));
  const ce = console.error;
  console.error = (...a) => { erreur('console', a.map(x => x && x.stack ? x.stack.split('\n').slice(0, 3).join(' ← ') : String(x)).join(' ')); ce.apply(console, a); };

  // ---------- Agir comme le joueur : les mêmes fonctions que les boutons et les champs du jeu ----------
  // Un bouton (data-action) passe par onAction, comme un clic ; un champ du volet passe par son écouteur « change ».
  PJ.clic = (action, data = {}) => {
    const b = document.createElement('button');
    b.dataset.action = action;
    for (const k in data) b.dataset[k] = data[k];
    ui.lastToast = null;
    onAction(b);
    return ui.lastToast;
  };
  PJ.saisir = (data, valeur) => {
    const i = document.createElement('input');
    for (const k in data) i.dataset[k] = data[k];
    if (typeof valeur === 'boolean') { i.type = 'checkbox'; i.checked = valeur; } else i.value = String(valeur);
    document.getElementById('bureau').appendChild(i);
    ui.lastToast = null;
    i.dispatchEvent(new Event('change', { bubbles: true }));
    i.remove();
    return ui.lastToast;
  };
  PJ.fermer = () => { if (ui.bureau || ui.project || ui.enterprise) PJ.clic('close'); };

  // ---------- Observer le jeu sans rien y écrire : sorties de commerçants, faillites, contrats du mois ----------
  function espions() {
    const arch = window.archive;
    window.archive = function (kind, item, outcome) {
      if (kind === 'merchants') {
        PJ.commercants.sorties.push({ jour: state.day, nom: item.name, specialite: MERCHANTS.specialtyNames[item.specialty] || item.specialty, raison: outcome, pertes: item.lossMonths || 0, mois: Math.round((state.day - (item.since || 0)) / 30.44) });
        PJ.anomalie('orange', 'Commerçant sorti', `${item.name} (${MERCHANTS.specialtyNames[item.specialty] || item.specialty}) : ${outcome}`, 'msort:' + item.id);
      }
      return arch.apply(this, arguments);
    };
    const liq = window.liquidateFirm;
    { const rl = window.requestLicense; window.requestLicense = function (key, g, ...r) { if (g === 'tools') (PJ.licOutils = PJ.licOutils || []).push([PJ.date(), key]); return rl.call(this, key, g, ...r); }; }
    window.liquidateFirm = function (x) {
      PJ.societes.faillites.push({ jour: state.day, nom: x.name, type: x.type, pertes: x.lossMonths || 0, caisse: x.cash });
      PJ.anomalie('rouge', 'Faillite d’une société privée', `${x.name} (${(FACILITIES[x.type] || {}).name || x.type}) après ${fmt(x.lossMonths || 0)} mois de pertes`, 'fail:' + x.id);
      return liq.apply(this, arguments);
    };
    const ccm = window.checkContractsMonth;
    window.checkContractsMonth = function () {
      const r = ccm.apply(this, arguments);
      const m = moisDe(state.day - 15);
      for (const c of state.contracts) if (c.lastMonth && c.lastMonth.required > 0) {
        const ok = c.lastMonth.delivered >= c.lastMonth.required * DIPLOMACY.deliveredOk;
        PJ.contrats.push({ mois: m, id: c.id, pays: MARKETS[c.partner].name, bien: GOODS[c.good].name, exige: c.lastMonth.required, livre: c.lastMonth.delivered, ok, raison: c.reason || '' });
        if (!ok) PJ.anomalie('rouge', 'Contrat non tenu', `${GOODS[c.good].name} pour ${MARKETS[c.partner].name} : ${fmt(c.lastMonth.delivered)} livrés sur ${fmt(c.lastMonth.required)} exigés${c.reason ? ' (' + c.reason + ')' : ''}`, 'ctr:' + c.id);
      }
      return r;
    };
  }

  // ---------- Chaque semaine (après le tick) : chantiers, trésorerie, vivres, chômage, commerçants, entreprises ----------
  const causeDe = b => /suspendu : fonds.*plafond/.test(b) ? 'plafond' : /suspendu : fonds/.test(b) ? 'fonds' : /^suspendu/.test(b) ? 'suspendu'
    : /^manque/.test(b) ? 'matériaux' : /^camp/.test(b) ? 'camp' : /ouvrier|actif/.test(b) ? 'ouvriers' : 'autre';
  const groupe = k => (state.hh && state.hh.groups && state.hh.groups[k]) || { actives: 0, unemployed: 0 };
  let vus = { m: new Set(), f: new Set() }, avances0 = null, tresoZero = null, famine = null;

  function chaqueSemaine() {
    const s = { jour: state.day, mois: moisDe(state.day), etape: PJ.etapeCourante };
    // Chantiers publics (segments de piste compris) et privés
    for (const p of state.projects) {
      if (!['queued', 'active', 'done'].includes(p.status) || p.type === 'road') continue;
      const c = PJ.chantiers[p.id] = PJ.chantiers[p.id] || { id: p.id, nom: p.name, type: p.type, prive: !!(p.private || p.entType), porteur: p.private ? 'privé' : p.entType ? 'entreprise' : bureauName(p.ministry),
        commande: (p.history.find(h => /Commandé/.test(h.msg)) || {}).day ?? p.startDay, file: 0, arret: 0, serie: 0, causes: {}, matSem: 0, raisons: {}, debutSerie: null, scenario: !!p.pj };
      c.statut = p.status; c.debut = p.startDay; c.fin = p.endDay; c.avance = p.progress; c.eta = p.eta;
      if (p.status === 'queued') { c.file++; const r = (p.blockers[0] || 'en file').replace(/^en file d’attente : /, ''); c.raisons[r] = (c.raisons[r] || 0) + 1; c.attente = r; continue; }
      if (p.status !== 'active') continue;
      if (p.working) {
        if (c.serie > 4) { const a = PJ.anomalies.find(x => x.cle === c.cleSerie); if (a) a.detail = a.detail.replace(/ \(depuis.*$/, '') + ` (du ${PJ.date(c.debutSerie)} au ${PJ.date(state.day)}, ${c.serie} semaines)`; }
        c.serie = 0; continue;
      }
      const b = (p.blockers || []).join(' ; ') || 'sans raison donnée';
      const cause = causeDe(p.blockers[0] || '');
      c.arret++; c.causes[cause] = (c.causes[cause] || 0) + 1;
      if ((p.blockers || []).some(x => /^manque/.test(x))) c.matSem++;
      if (!c.serie) c.debutSerie = state.day;
      c.serie++; c.raison = b;
      c.semQ = (c.semQ || 0) + ((p.blockers || []).some(x => /ouvriers Q/.test(x)) ? 1 : 0); c.semOutils = (c.semOutils || 0) + ((p.blockers || []).some(x => /^manque d’outils/.test(x)) ? 1 : 0);
      if (c.serie === 5) c.cleSerie = 'arret:' + p.id + ':' + c.debutSerie;
      if (c.serie >= 5) PJ.anomalie(c.prive ? 'orange' : 'rouge', `Chantier arrêté plus de 4 semaines (${cause})`, `${p.name}${p.type === 'segment' ? '' : ' en ' + cellName(cellAt(p.x, p.y))} : ${b} (depuis le ${PJ.date(c.debutSerie)})`, c.cleSerie);
    }
    // Charroi (R2f) : charrettes en tout et occupées, entrepôts saturés, caisse de la Société de transport, chantiers arrêtés faute d'un matériau qui attend dans un autre entrepôt
    s.charrettes = totalCarts(); s.charOcc = state.cartsUsed || 0; s.saturation = state.cartsBlockedWeeks || 0;
    s.sntCaisse = state.snt ? state.snt.cash : 0;
    s.outilsUses = state.facilities.filter(f => !f.ruin && (f.blockers || []).some(x => /outils usés/.test(x))).length; // sites à rendement réduit faute d'outils cette semaine
    s.attenteEntrepot = state.projects.filter(p => p.status === 'active' && !p.working && p.materials && (p.blockers || []).some(x => /^manque/.test(x)) &&
      Object.keys(p.materials).some(g => p.consumed[g] < p.materials[g] - 1e-6 && ((depotById(p.depotId) || { stock: {} }).stock[g] || 0) < 1 && warehouses().some(w => w.id !== p.depotId && (w.stock[g] || 0) >= 1))).length;
    const pub = state.projects.filter(p => publicWork(p));
    const slots = worksSlots();
    s.enCours = pub.filter(p => p.status === 'active' && !p.hold).length; s.places = slots.n; s.pourquoi = slots.why;
    s.enFile = pub.filter(p => p.status === 'queued').length;
    s.arretes = Object.values(PJ.chantiers).filter(c => c.statut === 'active' && !c.prive && c.serie > 4).length;
    // Trésorerie
    s.treso = state.treasury; s.solde = currentBalance();
    if (state.treasury < 1) {
      if (!tresoZero) tresoZero = PJ.anomalie('rouge', 'Trésorerie à zéro', `depuis le ${PJ.date()}`, 'treso:' + state.day);
      tresoZero.semaines = (tresoZero.semaines || 0) + 1;
      tresoZero.detail = `du ${PJ.date(tresoZero.jour)} au ${PJ.date()} (${tresoZero.semaines} semaines)`;
    } else tresoZero = null;
    // Vivres
    const cov = state.hh ? state.hh.coverage : 1;
    s.vivres = cov;
    if (cov < 0.8) {
      if (!famine) famine = PJ.anomalie('rouge', 'Famine : couverture alimentaire sous 80 %', '', 'famine:' + state.day);
      famine.semaines = (famine.semaines || 0) + 1; famine.min = Math.min(famine.min ?? 1, cov);
      famine.detail = `du ${PJ.date(famine.jour)} au ${PJ.date()} (${famine.semaines} semaines), au plus bas ${fmt(famine.min * 100)} %`;
    } else famine = null;
    const gw = state.gw || {}, f = gw.food || {}, fi = gw.fish || {};
    s.vivresProdT = ((f.prod || 0) + (f.indep || 0)) * GOODS.food.tons + ((fi.prod || 0) + (fi.indep || 0)) * GOODS.fish.tons;
    s.vivresImpT = ((f.importState || 0) + (f.importPrivate || 0)) * GOODS.food.tons;
    // Emploi
    s.pop = totalPopulation(); s.chomage = unemploymentRate();
    const res = ['founders', 'migrants'].map(groupe), con = groupe('contract');
    const ra = res.reduce((t, g) => t + g.actives, 0), ru = res.reduce((t, g) => t + g.unemployed, 0);
    s.chomRes = ra ? ru / ra : 0; s.chomCon = con.actives ? con.unemployed / con.actives : 0;
    s.chomeurs = ru + con.unemployed; s.chomeursCon = con.unemployed;
    s.indep = state.hh ? state.hh.independents || 0 : 0;
    if (s.chomage > 0.2) PJ.anomalie('rouge', 'Chômage au-delà de 20 %', '', 'chom20:' + moisDe(state.day));
    else if (s.chomage > 0.1) PJ.anomalie('orange', 'Chômage au-delà de 10 %', '', 'chom10:' + moisDe(state.day));
    if (s.chomeurs >= 5 && con.unemployed >= 0.9 * s.chomeurs) PJ.anomalie('orange', 'Chômeurs : presque tous contractuels de Visiwani', '', 'chomcon:' + moisDe(state.day));
    // Corps des ouvriers
    s.corpsVoulu = state.corps.N || 0; s.corpsInscrits = corpsHired('N'); s.corpsTravail = corpsAtWork('N'); s.corpsSans = corpsIdle('N');
    // Commerçants et sociétés privées : entrées
    for (const m of state.merchants) if (!vus.m.has(m.id)) { vus.m.add(m.id); if (state.day > 0) PJ.commercants.entrees.push({ jour: state.day, nom: m.name, specialite: MERCHANTS.specialtyNames[m.specialty] || m.specialty }); }
    for (const x of state.firms) if (!vus.f.has(x.id)) { vus.f.add(x.id); PJ.societes.entrees.push({ jour: state.day, nom: x.name, type: (FACILITIES[x.type] || {}).name || x.type }); }
    // Suivi des outils (caisses commandées par les importations, arrivées au port) et des contractuels Q arrivés
    { const T = PJ.outils = PJ.outils || { commandees: 0, arrivees: 0, ids: {} };
      const g = (state.gw || {}).tools || {}; T.commandees += (g.importState || 0) + (g.importPrivate || 0);
      const vus = new Set(); for (const sh of state.ships) if (sh.good === 'tools') { T.ids[sh.id] = sh.qty; vus.add(sh.id); }
      for (const id of Object.keys(T.ids)) if (!vus.has(Number(id))) { T.arrivees += T.ids[id]; delete T.ids[id]; }
      const Qc = PJ.qContrat = PJ.qContrat || { arrives: 0, ids: new Set() };
      for (const lc of state.laborContracts || []) if (!Qc.ids.has(lc.id)) { Qc.ids.add(lc.id); Qc.arrives += lc.q || 0; }
      s.corpsQ = state.corps.Q || 0; s.corpsQInscrits = corpsHired('Q'); }
    // Navires en mer (en commande ou en route, hors commission), au plus fort de la partie
    { const M = PJ.mer = PJ.mer || { navires: 0, tonnes: 0, jour: 0 };
      const en = state.ships.filter(sh => sh.owner !== 'commission' && sh.status !== 'done' && sh.status !== 'anchor');
      const t = en.reduce((x, sh) => x + sh.qty * GOODS[sh.good].tons, 0);
      if (en.length > M.navires) { M.navires = en.length; M.tonnes = t; M.jour = state.day; } }
    // Mouillage (R2g) : tonnes qui attendent devant chaque port, chantiers publics arrêtés faute de matériaux (dont un navire en porte), redirections et surestaries
    { s.mouillage = {};
      for (const sh of state.ships) if (sh.status === 'anchor') { const k = sh.portId || state.port.depotId; s.mouillage[k] = (s.mouillage[k] || 0) + sh.qty * GOODS[sh.good].tons; }
      s.mouillageT = Object.values(s.mouillage).reduce((t, x) => t + x, 0);
      const D = state.demurrage || {};
      s.redirMain = D.manual || 0; s.redirAuto = D.auto || 0; s.surestaries = D.total || 0;
      let mat = 0, mer = 0, mouille = 0;
      for (const p of state.projects) {
        if (p.status !== 'active' || p.working || p.type === 'road' || p.private || p.entType || !(p.blockers || []).some(x => /^manque/.test(x))) continue;
        mat++;
        const manque = Object.keys(p.materials || {}).filter(g => p.consumed[g] < p.materials[g] - 1e-6 && ((depotById(p.depotId) || { stock: {} }).stock[g] || 0) < 1);
        const nav = state.ships.filter(sh => sh.status !== 'done' && manque.includes(sh.good));
        if (nav.length) { mer++; if (nav.some(sh => sh.status === 'anchor')) mouille++; }
      }
      s.matSem = mat; s.matMer = mer; s.matMouille = mouille; }
    s.commercants = state.merchants.length;
    s.societes =state.firms.filter(x => !x.closed).length;
    s.societesPerte = state.firms.filter(x => !x.closed && (x.lossMonths || 0) >= 3).length;
    // Avances du Trésor (cumul par entreprise ; Société de distribution et de transport : leur encours qui monte)
    const av = {};
    for (const t in state.enterprises) av[t] = state.enterprises[t].advanced || 0;
    const now = { snd: state.snd.advance || 0, snt: state.snt ? state.snt.advance || 0 : 0 };
    s.avances = 0;
    for (const t in av) { const d = av[t] - ((avances0 || {})[t] || 0); if (d > 0.5) { s.avances += d; noteAvance(ENTERPRISES[t].name, d); } }
    for (const t of ['snd', 'snt']) { const d = now[t] - ((avances0 || {})['_' + t] || 0); if (d > 0.5) { s.avances += d; noteAvance(t === 'snd' ? DISTRIBUTION.name : NATIONAL_TRANSPORT.name, d); } }
    avances0 = { ...av, _snd: now.snd, _snt: now.snt };
    // Entreprises publiques et sociétés privées : comptes de la semaine (pour la marge par site du mois)
    s.ent = {};
    for (const t in state.enterprises) { const e = state.enterprises[t], w = e.week || {}; s.ent[ENTERPRISES[t].name] = { ventes: w.sales || 0, charges: (w.wages || 0) + (w.inputs || 0) + (w.transport || 0) + (w.wear || 0), sites: state.facilities.filter(x => !x.ruin && !x.firmId && x.type === t).length, caisse: e.cash, avance: e.advance || 0 }; }
    for (const x of state.firms) if (!x.closed) { const w = x.week || {}; s.ent[x.name] = { prive: true, ventes: w.sales || 0, charges: (w.wages || 0) + (w.inputs || 0) + (w.transport || 0) + (w.wear || 0), sites: 1, caisse: x.cash, pertes: x.lossMonths || 0 }; }
    // Prix du bois brut et des planches face à leur plafond (parité import)
    s.prix = {};
    for (const g of ['rawWood', 'sawnWood', 'food', 'palmOil']) s.prix[g] = { p: marketPrice(g), plafond: importParity(g) };
    // Coût de revient (8 dernières semaines) face au prix du marché, pour chaque bien produit dans le pays
    s.couts = {};
    for (const g of Object.keys(GOODS)) { try { const c = avgUnitCost(g); if (c != null && c > 0) s.couts[g] = { c, p: marketPrice(g), plafond: importParity(g) }; } catch (e) { /* bien sans producteur */ } }
    PJ.semaines.push(s);
    if (window.RELEVE) RELEVE.semaine();
    if (PJ.scenario.chaqueSemaine) PJ.scenario.chaqueSemaine(s);
  }
  function noteAvance(nom, d) {
    const a = PJ.avances[nom] = PJ.avances[nom] || { total: 0, premier: state.day, semaines: 0 };
    a.total += d; a.semaines++;
    PJ.anomalie('orange', 'Avances du Trésor à une entreprise publique', `${nom} : ${fmt(a.total)} depuis le ${PJ.date(a.premier)} (${a.semaines} semaines)`, 'avance:' + nom);
  }

  // ---------- Chaque mois : une ligne du tableau, tirée des semaines du mois ----------
  function finirMois(m) {
    const S = PJ.semaines.filter(s => s.mois === m);
    if (!S.length) return;
    const z = S[S.length - 1], sum = k => S.reduce((t, s) => t + (s[k] || 0), 0), min = k => Math.min(...S.map(s => s[k]));
    const ent = {};
    for (const s of S) for (const [n, e] of Object.entries(s.ent)) { const x = ent[n] = ent[n] || { ventes: 0, charges: 0, sites: e.sites, prive: e.prive }; x.ventes += e.ventes; x.charges += e.charges; x.sites = e.sites; x.caisse = e.caisse; x.avance = e.avance; x.pertes = e.pertes; }
    for (const [g, x] of Object.entries(z.couts || {})) if (x.p < x.c * 0.98) {
      let d = `${GOODS[g].name} : coût de revient ${fmt(x.c)}, prix du marché ${fmt(x.p)} (plafond d’importation ${fmt(x.plafond)})`;
      if (g === 'sawnWood' && z.prix.rawWood) d += ` ; la fosse de sciage use 1,25 t de bois brut par tonne : ${fmt(1.25 * z.prix.rawWood.p)} de bois brut (à ${fmt(z.prix.rawWood.p)} la tonne, plafond ${fmt(z.prix.rawWood.plafond)}) avant salaires et outils`;
      PJ.anomalie('orange', 'Bien produit à perte', d, 'perte:' + g).dernier = state.day;
    }
    const ctr = PJ.contrats.filter(c => c.mois === m);
    PJ.mois.push({
      mois: m, etape: z.etape, treso: z.treso, solde: z.solde, semZero: S.filter(s => s.treso < 1).length, pop: z.pop,
      vivresMin: min('vivres'), vivresProdT: sum('vivresProdT'), vivresImpT: sum('vivresImpT'),
      chomage: z.chomage, chomRes: z.chomRes, chomCon: z.chomCon, chomeurs: z.chomeurs, chomeursCon: z.chomeursCon, indep: z.indep,
      corpsVoulu: z.corpsVoulu, corpsInscrits: z.corpsInscrits, corpsTravail: z.corpsTravail, corpsSans: z.corpsSans,
      mouillage: z.mouillage, mouillageT: z.mouillageT, mouillageMax: Math.max(...S.map(s => s.mouillageT || 0)), redirMain: z.redirMain, redirAuto: z.redirAuto, surestaries: z.surestaries, matSem: sum('matSem'), matMer: sum('matMer'), matMouille: sum('matMouille'),
      enCours: z.enCours, places: z.places, enFile: z.enFile, arretes: Math.max(...S.map(s => s.arretes)),
      commercants: z.commercants, entrees: PJ.commercants.entrees.filter(e => moisDe(e.jour) === m).length, sorties: PJ.commercants.sorties.filter(e => moisDe(e.jour) === m).length,
      societes: z.societes, societesPerte: z.societesPerte, faillites: PJ.societes.faillites.filter(e => moisDe(e.jour) === m).length,
      avances: sum('avances'), prix: z.prix, couts: z.couts, ent,
      contratsExige: ctr.reduce((t, c) => t + c.exige, 0), contratsLivre: ctr.reduce((t, c) => t + c.livre, 0), contratsKo: ctr.filter(c => !c.ok).length,
      erreurs: PJ.erreurs.filter(e => moisDe(e.jour) === m).length,
      charrettes: z.charrettes, charOcc: z.charOcc, saturation: Math.max(...S.map(s => s.saturation)), satSemaines: S.filter(s => s.saturation > 0).length, sntCaisse: z.sntCaisse, attenteEntrepot: Math.max(...S.map(s => s.attenteEntrepot)), outilsUses: S.reduce((t, s) => t + s.outilsUses, 0),
    });
  }

  // ---------- Valeurs NaN dans l'état (chaque mois) ----------
  function chercherNaN() {
    const vu = new Set(), trouve = [];
    const visiter = (v, chemin, prof) => {
      if (trouve.length >= 10 || prof > 12) return;
      if (typeof v === 'number') { if (Number.isNaN(v)) trouve.push(chemin); return; }
      if (!v || typeof v !== 'object' || vu.has(v)) return;
      vu.add(v);
      if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) visiter(v[i], chemin + '[' + i + ']', prof + 1); return; }
      for (const k in v) visiter(v[k], chemin + '.' + k, prof + 1);
    };
    visiter(state, 'state', 0);
    for (const c of trouve) if (!PJ.nan.some(x => x.chemin === c)) { PJ.nan.push({ jour: state.day, chemin: c }); PJ.anomalie('rouge', 'Valeur NaN dans l’état du jeu', c, 'nan:' + c.replace(/\[\d+\]/g, '[]')); }
  }

  // ---------- Toutes les pages de tous les bureaux, les fiches de projet et d'entreprise : s'affichent-elles ? ----------
  PJ.controlePages = function (quand) {
    const el = document.getElementById('bureau');
    const garde = { bureau: ui.bureau, project: ui.project, enterprise: ui.enterprise, tab: ui.tab };
    let n = 0, ko = 0;
    PJ.enControle = true;
    const voir = (nom) => {
      PJ.controleErreur = null;
      let msg = null;
      try { renderDrawer(); } catch (e) { msg = e.message; }
      const warn = el.querySelector('.warn');
      if (!msg && warn && /pas pu s’afficher/.test(warn.textContent)) msg = warn.textContent;
      if (!msg && PJ.controleErreur) msg = PJ.controleErreur;
      if (msg && PJ.controleErreur && !String(msg).includes(PJ.controleErreur)) msg = msg + ' | ' + PJ.controleErreur; // la pile de l'erreur, pour la trouver
      n++;
      if (msg) { ko++; PJ.pages.push({ jour: state.day, quand, page: nom, msg: String(msg).slice(0, 600) }); PJ.anomalie('rouge', 'Page qui ne s’affiche pas', `${nom} : ${String(msg).slice(0, 600)}`, 'page:' + nom); }
    };
    ui.project = null; ui.enterprise = null; ui.cellView = null; ui.fullscreen = false; ui.cardOpen = null;
    ui.subs = ui.subs || {}; ui.portfolio = ui.portfolio || {};
    for (const b of BUREAUS) {
      try {
        if (SECRETARIATS[b.id]) {
          if (!ministryShown(b.id)) continue;
          for (const port of portfoliosOf(b.id)) for (const sec of SECRETARIATS[port]) for (const [pn] of dirPages(sec)) {
            ui.bureau = b.id; ui.portfolio[b.id] = port; ui.secs[port] = sec[0]; ui.subs[port + '|' + sec[0]] = pn;
            voir(`${b.name} › ${bureauName(port)} › ${sec[0]} › ${pn}`);
          }
        } else {
          ui.bureau = b.id; ui.tab = 0; voir(b.name);
          for (const btn of [...el.querySelectorAll('[data-action="folder-page"]')]) { ui.pages[btn.dataset.key] = btn.dataset.title; voir(`${b.name} › ${btn.dataset.title}`); }
        }
      } catch (e) { ko++; PJ.pages.push({ jour: state.day, quand, page: b.name, msg: e.message }); PJ.anomalie('rouge', 'Page qui ne s’affiche pas', `${b.name} : ${e.message}`, 'page:' + b.name); }
    }
    ui.bureau = null;
    for (const p of state.projects.filter(p => ['active', 'queued', 'planned'].includes(p.status) && p.type !== 'segment')) { ui.project = p.id; voir(`Fiche du chantier ${p.name}`); }
    ui.project = null;
    for (const t of [...Object.keys(state.enterprises), 'snd', ...(state.snt ? ['snt'] : [])]) { ui.enterprise = t; voir(`Fiche ${t === 'snd' ? DISTRIBUTION.name : t === 'snt' ? NATIONAL_TRANSPORT.name : ENTERPRISES[t].name}`); }
    PJ.enControle = false;
    Object.assign(ui, garde);
    ui.bureau = null; ui.project = null; ui.enterprise = null;
    renderDrawer();
    PJ.controles++;
    PJ.dernierControle = { quand, jour: state.day, pages: n, echecs: ko };
    (PJ.listeControles = PJ.listeControles || []).push(PJ.dernierControle);
    return PJ.dernierControle;
  };

  // ---------- Avancement à l'écran ----------
  let bandeau = null;
  function afficher(txt) {
    if (!bandeau) {
      bandeau = document.createElement('div');
      bandeau.style.cssText = 'position:fixed;top:0;left:50%;transform:translateX(-50%);z-index:9999;background:#1d2633;color:#fff;font:600 15px system-ui,sans-serif;padding:8px 18px;border-radius:0 0 8px 8px;box-shadow:0 2px 8px rgba(0,0,0,.3)';
      document.body.appendChild(bandeau);
    }
    bandeau.textContent = txt;
  }
  // Rendre la main au navigateur sans minuterie (une page cachée ralentit les minuteries, pas les messages)
  const canal = new MessageChannel(), attente = [];
  canal.port1.onmessage = () => { const r = attente.shift(); if (r) r(); };
  const souffler = () => new Promise(r => { attente.push(r); canal.port2.postMessage(0); });

  // ---------- La partie ----------
  PJ.jouer = async function () {
    PJ.debutReel = new Date();
    PJ.scenario = sansJoueur ? { chaqueJour() {}, chaqueSemaine() {}, finir() {} } : window.PJ_SCENARIO;
    espions();
    // « Nouvelle partie » (sans la question de confirmation)
    setSpeed(0); newGame(); hover = selected = null; ui.project = null; ui.bureau = null; cancelPick(); render();
    if (window.RELEVE) RELEVE.installer();
    const jourFin = PJ.jour(...fin);
    PJ.jourFin = jourFin;
    let moisEnCours = moisDe(state.day), nErr = 0, n = 0;
    while (state.day < jourFin) {
      // Cérémonies de fondation, objectifs annuels et districts : validés tels que proposés
      try {
        autoFound(); autoPlan();
        if (state.namingDistrict) nameDistrict(state.namingDistrict, '', '', districtFirstGrantProposal(state.districts.find(x => x.id === state.namingDistrict))); // accepte la dotation proposée, comme l'auteur
        PJ.scenario.chaqueJour();
      } catch (e) { erreur('scénario', e.stack || e); }
      try { advanceDay(); }
      catch (e) {
        erreur('simulation', `Erreur pendant la simulation${tickStep ? ` à l’étape « ${tickStep} »` : ''} : ${e.stack || e}`);
        tickStep = tickBackup = null;
        if (++nErr >= 20) { PJ.interrompue = `trop d’erreurs (${nErr}) le ${PJ.date()}`; break; }
      }
      if (state.day % 7 === 0) {
        try { chaqueSemaine(); } catch (e) { erreur('relevé', e.stack || e); }
        const m = moisDe(state.day);
        if (m !== moisEnCours) { try { finirMois(moisEnCours); chercherNaN(); } catch (e) { erreur('relevé', e.stack || e); } moisEnCours = m; }
      }
      if (++n % 7 === 0) { afficher(`Partie jouée : ${PJ.date()} · étape ${PJ.etapeCourante} · ${PJ.anomalies.filter(a => a.niveau === 'rouge').length} rouges`); await souffler(); }
    }
    try { finirMois(moisEnCours); } catch (e) { erreur('relevé', e.stack || e); }
    try { PJ.scenario.finir(); } catch (e) { erreur('scénario', e.stack || e); }
    if (window.RELEVE) { afficher('Relevé en CSV…'); await souffler(); await RELEVE.envoyer(params.get('nom') || (sansJoueur ? 'sansjoueur' : 'jouee')); }
    if (sansJoueur) {
      const A = RELEVE.audit || {};
      afficher(`Partie sans joueur finie : ${PJ.date()} · ${PJ.erreurs.length} erreurs JavaScript · audit de la monnaie : écart cumulé ${fmt(A.total || 0)}, plus grand écart d’un mois ${fmt(A.max || 0)}`);
      window.PJ_FINI = { jour: state.day, erreurs: PJ.erreurs.map(e => e.msg), audit: A, nan: PJ.nan.length };
      return;
    }
    afficher('Contrôle de toutes les pages…'); await souffler();
    PJ.controlePages('fin de la partie');
    PJ.finReel = new Date();
    if (params.has('garder')) { afficher('Partie finie (garder) : l’état du jeu reste en mémoire pour l’examiner'); return; } // pour examiner l'état à la date voulue (&jusqua=)
    afficher('Compte rendu…'); await souffler();
    try { sessionStorage.setItem('PJ_LIC', JSON.stringify(PJ.licOutils || [])); } catch (e) { /* sans stockage */ }
    try { sessionStorage.setItem('PJ_MOIS', JSON.stringify(PJ.mois.map(x => ({ m: x.mois, ch: x.charrettes, occ: x.charOcc, sat: x.saturation, satS: x.satSemaines, snt: Math.round(x.sntCaisse), att: x.attenteEntrepot, ou: x.outilsUses, viv: Math.round(x.vivresMin * 100), indep: x.indep, treso: Math.round(x.treso) })))); } catch (e) { /* sans stockage */ }
    const html = window.PJ_COMPTE_RENDU(PJ);
    try {
      const r = await fetch('compte_rendu', { method: 'POST', headers: { 'Content-Type': 'text/html; charset=utf-8' }, body: html });
      if (!r.ok) throw new Error(r.status);
      location.href = 'compte_rendu.html';
    } catch (e) {
      location.href = URL.createObjectURL(new Blob([html], { type: 'text/html' })); // serveur sans enregistrement : le compte rendu s'ouvre quand même
    }
  };

  if (params.has('jouer') || sansJoueur) window.addEventListener('load', () => setTimeout(() => PJ.jouer().catch(e => { erreur('moteur', e.stack || e); afficher('Partie jouée interrompue : ' + e.message); }), 200));
})();
