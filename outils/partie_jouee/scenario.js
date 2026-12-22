'use strict';
// Partie jouée (lot T) : le scénario, la manière de jouer de l'auteur, en 7 étapes dans l'ordre.
// Chaque étape attend que la précédente soit faite ; elle a une date limite (dépassée = anomalie rouge ; la partie continue alors
// quand même, sinon un retard arrêterait tout le test). Le scénario agit par les boutons et les champs du jeu (PJ.clic, PJ.saisir :
// onAction et les écouteurs « change » du volet), jamais en écrivant dans l'état.
(function () {
  const PJ = window.PJ;
  const J = (a, m, j) => PJ.jour(a, m, j);
  const dateTxt = d => PJ.date(d);
  const pj = {};            // mémoire du scénario (hors du jeu)
  const projets = new Set(); // chantiers lancés par le scénario
  const minSem = {};
  let courant = -1, debutEtape = 0, rapportes = new Set();

  // ---------- Gestes de joueur ----------
  const candidats = (type, exclure = []) => state.cells.filter(c => isLandCell(c) && !siteError(PROJECTS[type], c) && !exclure.some(e => e.x === c.x && e.y === c.y))
    .sort((a, b) => travelDays(homeCell(), a) - travelDays(homeCell(), b));
  // Préparer un chantier du catalogue (sur la case choisie, sinon celle que le jeu propose), puis le commander
  function commander(type, cell = null) {
    PJ.clic('prepare', cell ? { type, x: cell.x, y: cell.y } : { type });
    const p = projectById(ui.project);
    if (!p) return { err: 'le brouillon n’a pas été créé' };
    const err = PJ.clic('launch', { id: p.id });
    PJ.fermer();
    if (p.status === 'draft') { state.projects = state.projects.filter(x => x !== p); return { err: err || 'refusé' }; } // brouillon abandonné
    projets.add(p.id);
    try { minSem[p.id] = projectPlan(p).minWeeks; } catch (e) { minSem[p.id] = 20; }
    return { p, err: null };
  }
  const tousLances = taches => taches.every(t => t.p && t.p.status !== 'draft');
  const tousFinis = taches => taches.every(t => t.p && t.p.status === 'done');
  // Une tâche = un chantier à commander ; on réessaie chaque semaine tant que le jeu refuse
  function essayer(taches) {
    for (const t of taches) {
      if (t.p) continue;
      const cell = t.cell ? t.cell() : null;
      const r = commander(t.type, cell);
      t.essais = (t.essais || 0) + 1;
      if (r.p) { t.p = r.p; t.err = null; } else t.err = r.err;
    }
  }
  const nomChantier = p => `${p.name}${p.x !== undefined ? ' en ' + cellName(cellAt(p.x, p.y)) : ''}`;
  const resume = taches => taches.map(t => t.p ? nomChantier(t.p) : `${PROJECTS[t.type].name} refusé (${t.err})`).join(' ; ');

  // ---------- Les étapes ----------
  const etapes = [
    { // 1
      titre: 'Bureau des ingénieurs, puis l’entrepôt', action: 'Bâtir le Bureau des ingénieurs (siège des Travaux publics), tout premier bâtiment, le 1er janvier 1860, puis un entrepôt près du port en deuxième chantier, puis un quai sauvage en troisième.',
      attendu: 'Bureau des ingénieurs achevé avant le 30 avril 1860, entrepôt et quai sauvage commandés', limite: J(1860, 4, 30),
      go() { pj.t1 = [{ type: 'hqWorks' }, { type: 'warehouse', cell: () => candidats('warehouse', [state.landing])[0] }, { type: 'wildQuay', cell: () => candidats('wildQuay').filter(c => travelDays(homeCell(), c) > 1)[0] || candidats('wildQuay')[1] }]; essayer(pj.t1); return resume(pj.t1); }, // lot R2g : puis un quai sauvage, comme l'auteur
      encore() { essayer(pj.t1); },
      fait: () => tousFinis([pj.t1[0]]) && tousLances(pj.t1), obs: () => resume(pj.t1),
    },
    { // 2
      titre: 'Corps, chantiers, plafond, impôt', action: 'Corps des ouvriers à 50 N et 10 Q, 5 chantiers à la fois (techniciens), plafond des Travaux publics à 25 % du PIB, impôt sur les revenus à 25 %.',
      attendu: '50 N au travail du corps dans les 17 semaines, 5 places de chantier, réglages pris en compte', limite: null,
      go() {
        PJ.saisir({ corps: 'N' }, 50); PJ.saisir({ corps: 'Q' }, 10); PJ.saisir({ worksTechs: '1' }, 5);
        PJ.saisir({ worksCap: 'mode' }, 'gdpShare'); PJ.saisir({ worksCap: 'gdpShare' }, 25); PJ.saisir({ rate: 'income' }, 25);
        pj.jourCorps = state.day; this.limite = state.day + 17 * 7;
        return 'réglages saisis (corps 50 N / 10 Q, 5 techniciens, plafond 25 % du PIB, impôt 25 %)';
      },
      fait: () => corpsHired('N') >= 50 && state.worksTechs >= 5 && worksCapCfg().mode === 'gdpShare' && Math.abs(state.taxRate - 0.25) < 1e-6,
      obs: () => `corps : ${corpsHired('N')} N inscrits sur 50 voulus (${corpsAtWork('N')} au travail, ${corpsIdle('N')} sans chantier) ; ${worksSlots().n} places (${worksSlots().why || 'aucune limite'}) ; plafond ${worksCapCfg().mode} ${fmt(worksCapCfg().gdpShare * 100)} % ; impôt ${fmt(state.taxRate * 100)} %`,
    },
    { // 3
      titre: 'Les sièges', action: 'Bâtir les sièges : Institut des statistiques (Économie), Bureau du commerce, Résidence du gouverneur, Bureau des relations extérieures.',
      attendu: 'les quatre sièges achevés avant le 31 décembre 1860', limite: J(1860, 12, 31),
      go() { pj.t3 = ['hqEconomy', 'hqCommerce', 'hqGovernor', 'hqForeign'].map(type => ({ type })); essayer(pj.t3); return resume(pj.t3); },
      encore() { essayer(pj.t3); },
      fait: () => tousFinis(pj.t3), obs: () => resume(pj.t3),
    },
    { // 4
      titre: 'Entrepôt, marché, bourg', action: 'Bâtir un entrepôt, une extension de marché de boutiques et une de dépôts, le premier urbanisme (bourg). Les concessions et licences du privé sont accordées.',
      attendu: 'tous achevés avant le 30 juin 1861', limite: J(1861, 6, 30),
      go() {
        pj.t4 = [{ type: 'warehouse', cell: () => candidats('warehouse', [state.landing])[1] },
          { type: 'marketShops' }, { type: 'marketDepots' }, { type: 'town', cell: () => candidats('town', [state.landing])[2] }];
        essayer(pj.t4); return resume(pj.t4);
      },
      encore() { essayer(pj.t4); },
      fait: () => tousFinis(pj.t4), obs: () => resume(pj.t4),
    },
    { // 5
      titre: 'Administration et infrastructures', action: 'Commander les autres sièges (Finances, Intérieur, Transports, Veille économique, Industrie, Mines, Agriculture, Recherche, Santé, Défense), le dispensaire, cadastre, état civil, police, l’avant-poste, deux quais, la piste nord-sud et deux entrepôts de plus.',
      attendu: 'tous commandés avant le 30 septembre 1861', limite: J(1861, 9, 30),
      go() {
        const hq = ['hqFinance', 'hqInterior', 'hqTransport', 'hqHoldings', 'hqIndustry', 'hqMines', 'hqAgriculture', 'hqResearch', 'hqHealth', 'hqDefense', 'dispensary'];
        pj.t5 = [...hq, 'cadastre', 'civil', 'police', 'outpost'].map(type => ({ type }));
        pj.t5.push({ type: 'wildQuay', cell: () => candidats('wildQuay')[0] }, { type: 'wildQuay', cell: () => candidats('wildQuay').filter(c => travelDays(homeCell(), c) > 1)[0] || candidats('wildQuay')[1] });
        pj.t5.push({ type: 'road' }, { type: 'warehouse', cell: () => candidats('warehouse', [state.landing])[4] }, { type: 'warehouse', cell: () => candidats('warehouse', [state.landing])[6] });
        essayer(pj.t5); return resume(pj.t5);
      },
      encore() { essayer(pj.t5); },
      fait: () => tousLances(pj.t5), obs: () => resume(pj.t5),
    },
    { // 6
      titre: 'Exportations', action: 'Mission pour un contrat d’huile de palme (5 t par mois), palmeraie publique, bois brut à exporter (mission), concessions de palmeraie accordées.',
      attendu: 'contrat d’huile de palme et de bois brut signés, palmeraie commandée, avant le 31 décembre 1861', limite: J(1861, 12, 31),
      go() { pj.mission = null; pj.contrat = {}; pj.palm = null; return 'préparation des missions'; },
      encore() { exportations(); },
      fait: () => !!pj.contrat.palmOil && !!pj.contrat.rawWood && !!pj.palm && (!pj.t6 || tousLances(pj.t6)),
      obs: () => `contrats : ${Object.entries(pj.contrat).map(([g, c]) => `${GOODS[g].name} ${c}`).join(', ') || 'aucun'} ; palmeraie ${pj.palm ? nomChantier(pj.palm) : 'pas commandée'} ; ${pj.notes || ''}`,
    },
    { // 7
      titre: 'La partie tourne', action: 'La partie tourne jusqu’au 1er janvier 1863 (cérémonies et objectifs annuels validés tels que proposés ; impôt baissé d’un point chaque 1er janvier).',
      attendu: 'arrivée au 1er janvier 1863 sans arrêt', limite: J(1863, 1, 1),
      go() { return 'la partie court'; }, fait: () => state.day >= J(1863, 1, 1), obs: () => `au ${dateTxt()}`,
    },
  ];

  // Étape 6 : une mission à la fois ; si le pays n'achète pas le bien, on essaie le pays suivant
  const PAYS = { palmOil: ['visiwani', 'bahari', 'far', 'irin'], rawWood: ['visiwani', 'miji'] };
  const MONTANT = { palmOil: 5, rawWood: 60 };
  function exportations() {
    // Lot R5 : trois palmeraies nourrissent une huilerie (5 t d'huile par mois ≈ 33 t de noix ≈ 60 cueilleurs), puis un ranch et un abattoir
    if (!pj.t6 && PROJECTS.oilMill) {
      const prises = () => (pj.t6 || []).filter(t => t.type === 'palm' && t.p).map(t => ({ x: t.p.x, y: t.p.y }));
      const pal = () => candidats('palm', prises())[0] || null;
      pj.t6 = [{ type: 'palm', cell: pal }, { type: 'palm', cell: pal }, { type: 'palm', cell: pal }, { type: 'oilMill', cell: () => pj.t6[0].p ? cellAt(pj.t6[0].p.x, pj.t6[0].p.y) : null },
        { type: 'ranch' }, { type: 'slaughterhouse' }];
    }
    if (pj.t6) {
      essayer(pj.t6); if (pj.t6[0].p) pj.palm = pj.t6[0].p; pj.notes = resume(pj.t6);
      // Comme le ferait l'auteur : ces six chantiers passent en tête de la file des Travaux publics dès leur commande (flèche ↑)
      for (const t of pj.t6) if (t.p && !t.enTete && ['queued', 'active'].includes(t.p.status)) {
        for (let i = 0; i < 60 && worksOrder()[0] !== t.p; i++) PJ.clic('prio-up', { id: t.p.id });
        t.enTete = true;
      }
    }
    else if (!pj.palm && !pj.palmTente) {
      const cs = candidats('palm'); pj.palmTente = true;
      const r = commander('palm', cs[0]); if (r.p) pj.palm = r.p; else { pj.palmTente = false; pj.notes = 'palmeraie : ' + r.err; }
    }
    // une mission à la fois : l'envoyé revient, on regarde ses offres
    if (pj.mission && !state.missions.some(m => m.id === pj.mission.id)) {
      const o = state.offers.find(x => x.kind === 'buyer' && x.good === pj.mission.good && x.country === pj.mission.country && !x.renewal);
      if (o) { const t = PJ.clic('accept-offer', { id: o.id }); pj.contrat[o.good] = `${MARKETS[o.country].name}, ${fmt(o.monthly)} t par mois à ${fmt(o.price)} (demandé ${MONTANT[o.good]})`; PJ.ligne(6, { action: `Accepter l’offre de ${MARKETS[o.country].name} : ${GOODS[o.good].name}`, attendu: `contrat de ${MONTANT[o.good]} t par mois`, observe: pj.contrat[o.good] + (t ? ' ; ' + t : ''), ok: o.monthly <= MONTANT[o.good] * 2 }); }
      else { pj.essaisPays[pj.mission.good]++; PJ.ligne(6, { action: `Mission vers ${MARKETS[pj.mission.country].name} : ${GOODS[pj.mission.good].name}`, attendu: 'une offre d’achat', observe: 'aucune offre d’achat rapportée', ok: false }); PJ.anomalie('orange', 'Mission sans offre', `${MARKETS[pj.mission.country].name} n’a rien offert pour ${GOODS[pj.mission.good].name}`, 'msn:' + pj.mission.country + pj.mission.good); }
      pj.mission = null;
    }
    if (pj.mission || freeDiplomats() <= 0 || !hqBuilt('foreign')) return;
    pj.essaisPays = pj.essaisPays || { palmOil: 0, rawWood: 0 };
    for (const g of ['palmOil', 'rawWood']) {
      if (pj.contrat[g]) continue;
      const pays = PAYS[g][pj.essaisPays[g]];
      if (!pays) continue;
      ui.mission = { country: pays, kind: 'sell', good: g, monthly: MONTANT[g], price: 0 };
      const t = PJ.clic('launch-mission');
      const m = state.missions[state.missions.length - 1];
      if (m && m.country === pays && m.mandate.good === g && !m.seen) { m.seen = true; pj.mission = { id: m.id, country: pays, good: g }; PJ.ligne(6, { action: `Mission vers ${MARKETS[pays].name} : vendre ${MONTANT[g]} t par mois de ${GOODS[g].name.toLowerCase()}`, attendu: 'mission partie', observe: t || 'partie', ok: true }); }
      else PJ.ligne(6, { action: `Mission vers ${MARKETS[pays].name} (${GOODS[g].name})`, attendu: 'mission partie', observe: t || 'refusée', ok: false });
      return;
    }
  }

  // ---------- Ce que l'auteur fait dès que le jeu le permet, quelle que soit l'étape ----------
  const VIVRES = { sacs: 500 };                  // test court terme : commande spéciale de vivres en janvier 1860
  const FERMES = 3;                              // fermes vivrières lancées en 1860 (une couvre 7 à 17 t par mois, le besoin est d'environ 11 t)
  const OUTILS = { special: 100, mensuel: 20 }; // caisses d'outils : commande spéciale, puis fourniture régulière par mois
  const QUOTA = { N: 0, Q: 40 };                 // contractuels de Visiwani par an : des Q seulement, comme l'auteur (patch des contractuels, lot R2e)
  const Q_BASE = 10;                              // cible de Q du corps avant l'arrivée des contractuels
  function reflexes() {
    const etape = PJ.etapeCourante || 1;
    // Canal des contractuels de Visiwani, quota de Q au maximum
    if (!pj.canal) {
      pj.canal = true;
      PJ.saisir({ channel: 'visiwani', field: 'quotaPerYear' }, QUOTA.N); PJ.saisir({ channel: 'visiwani', field: 'qualPerYear' }, QUOTA.Q); PJ.saisir({ channel: 'visiwani', field: 'open' }, true);
      const C = state.channels.visiwani;
      PJ.ligne(etape, { action: 'Ouvrir le canal des contractuels de Visiwani, quota de Q au maximum', attendu: `canal ouvert, ${QUOTA.Q} Q et ${QUOTA.N} N par an`, observe: `canal ${C.open ? 'ouvert' : 'fermé'}, ${C.qualPerYear} Q et ${C.quotaPerYear} N par an`, ok: C.open && C.qualPerYear === QUOTA.Q });
    }
    // Cible de Q du corps relevée à mesure que les contractuels Q arrivent
    if (state.day % 7 === 0 && state.day > 0) {
      const voulu = Q_BASE + Math.floor(state.groups.contract.actives.Q || 0);
      if (voulu !== (state.corps.Q || 0)) {
        const avant = state.corps.Q; PJ.saisir({ corps: 'Q' }, voulu);
        PJ.ligne(etape, { action: `Relever la cible de Q du corps : ${avant} → ${voulu}`, attendu: `${voulu} Q voulus (${Q_BASE} + ${Math.floor(state.groups.contract.actives.Q || 0)} contractuels Q)`, observe: `${state.corps.Q} voulus, ${corpsHired('Q')} inscrits, ${corpsAtWork('Q')} au travail`, ok: state.corps.Q === voulu });
      }
    }
    // Test court terme (7 décembre 2026) : le joueur passe une commande spéciale de 500 sacs de vivres dès qu'il le peut (dès janvier 1860), puis lance des fermes vivrières
    if (!pj.cmdVivres && state.day % 7 === 0) {
      ui.spGood = 'food'; ui.spQty = VIVRES.sacs;
      const t = PJ.clic('special-order');
      const nav = state.ships.find(x => x.good === 'food' && x.qty >= VIVRES.sacs - 1 && x.owner !== 'private' && x.orderDay === state.day);
      pj.essaisVivres = (pj.essaisVivres || 0) + 1;
      if (nav) { pj.cmdVivres = { jour: state.day, ship: nav.id, qty: nav.qty, route: nav.route }; PJ.ligne(etape, { action: `Commande spéciale de ${VIVRES.sacs} sacs de vivres (le ${dateTxt()}, essai ${pj.essaisVivres})`, attendu: 'commande passée', observe: t || 'passée', ok: true }); }
      else if (/pénurie/.test(t || '') && (pj.recap || 0) < 8 && state.day >= (pj.recapJour || 0)) { // le joueur recapitalise la Société (avance du Trésor) puis recommande
        const r = PJ.clic('recapitalize'); pj.recap = (pj.recap || 0) + 1; pj.recapJour = state.day + 7;
        PJ.ligne(etape, { action: `Recapitaliser la Société avant la commande de vivres (${pj.recap}re fois)`, attendu: 'caisse relevée', observe: `${t} ; ${r || 'fait'} ; caisse ${fmt(state.snd.cash)}`, ok: true });
      }
      else if (pj.essaisVivres === 1 || pj.essaisVivres % 13 === 0) PJ.ligne(etape, { action: `Commande spéciale de ${VIVRES.sacs} sacs de vivres (essai ${pj.essaisVivres})`, attendu: 'commande passée', observe: t || 'refusée', ok: false });
    }
    // le Bureau du commerce passe en tête dès qu'il est commandé (la commande spéciale l'exige), les fermes viennent juste derrière, une fois le Bureau des ingénieurs fini
    const hqC = pj.t3 && pj.t3.find(t => t.type === 'hqCommerce');
    if (hqC && hqC.p && !hqC.enTete && ['queued', 'active'].includes(hqC.p.status)) { for (let i = 0; i < 60 && worksOrder()[0] !== hqC.p; i++) PJ.clic('prio-up', { id: hqC.p.id }); hqC.enTete = true; }
    // L'alerte « manque de capital » du Commerce : le joueur recapitalise du montant proposé, puis classe la recommandation
    if (state.day % 7 === 0) {
      const r = (state.recs || []).find(x => x.key === 'sndcapital' && x.act);
      if (r) {
        const cash0 = state.snd.cash, montant = r.act.amount, t = PJ.clic('recapitalize', { amount: montant });
        pj.recaps = pj.recaps || []; pj.recaps.push({ jour: state.day, voulu: montant, verse: Math.round(state.snd.cash - cash0) });
        PJ.ligne(etape, { action: `Alerte « manque de capital » : recapitaliser la Société de ${fmt(montant)}`, attendu: 'caisse relevée', observe: `${t || 'fait'} ; caisse ${fmt(cash0)} → ${fmt(state.snd.cash)}`, ok: state.snd.cash > cash0 });
        parapheurDecide('rec', r.id, 'suivie'); // les recommandations ne s'affichent plus (22 décembre 2026)
      }
    }
    if (state.day % 7 === 0 && !pj.fermesLancees && hqBuilt('commerce') && pj.t1 && pj.t1[0].p && pj.t1[0].p.status === 'done') fermes(); // les fermes viennent avec la commande spéciale : le Bureau du commerce d'abord
    // Commande spéciale d'outils dès que le Commerce a son siège
    if (!pj.cmdOutils && hqBuilt('commerce') && state.day % 7 === 0) {
      ui.spGood = 'tools'; ui.spQty = OUTILS.special;
      const t = PJ.clic('special-order');
      pj.essaisCmd = (pj.essaisCmd || 0) + 1;
      const ok = !/Pas de commande|insuffisant|pénurie|invalide/i.test(t || '') && state.ships.some(x => x.good === 'tools' && x.qty >= 1 && x.orderDay === state.day);
      if (ok || pj.essaisCmd >= 8) { pj.cmdOutils = true; PJ.ligne(etape, { action: `Commande spéciale de ${OUTILS.special} caisses d’outils au Commerce`, attendu: 'commande passée', observe: t || 'sans message', ok }); }
    }
    // Contrat de fourniture régulière d'outils avec Bahari dès que les Relations extérieures sont ouvertes
    if (!pj.contratOutils && hqBuilt('foreign')) {
      if (pj.mOutils && !state.missions.some(m => m.id === pj.mOutils.id)) {
        const o = state.offers.find(x => x.kind === 'supplier' && x.good === 'tools' && x.country === 'bahari');
        if (o) { const t = PJ.clic('accept-offer', { id: o.id }); pj.contratOutils = true; PJ.ligne(etape, { action: 'Accepter l’offre de Bahari : outils en fourniture régulière', attendu: `${OUTILS.mensuel} caisses par mois`, observe: `${fmt(o.monthly)} caisses par mois à ${fmt(o.factor * 100)} % du prix mondial${t ? ' ; ' + t : ''}`, ok: o.monthly >= OUTILS.mensuel / 2 }); }
        else { pj.mOutils = null; PJ.ligne(etape, { action: 'Mission vers Bahari : outils', attendu: 'une offre de fourniture', observe: 'aucune offre rapportée', ok: false }); pj.essaisMOutils = (pj.essaisMOutils || 0) + 1; if (pj.essaisMOutils >= 3) pj.contratOutils = true; }
      } else if (!pj.mOutils && freeDiplomats() > 0 && state.day % 7 === 0) {
        ui.mission = { country: 'bahari', kind: 'buy', good: 'tools', monthly: OUTILS.mensuel, factor: 0.9 };
        const t = PJ.clic('launch-mission');
        const m = state.missions[state.missions.length - 1];
        if (m && m.country === 'bahari' && m.mandate.good === 'tools' && !m.seen) { m.seen = true; pj.mOutils = { id: m.id }; PJ.ligne(etape, { action: `Mission vers Bahari : acheter ${OUTILS.mensuel} caisses d’outils par mois`, attendu: 'mission partie', observe: t || 'partie', ok: true }); }
      }
    }
  }

  // Fermes vivrières : commandées dès que le jeu le permet, placées en tête de la file, matériaux manquants commandés à la main comme le ferait un joueur
  function fermes() {
    pj.fermes = pj.fermes || [];
    while (pj.fermes.length < FERMES) pj.fermes.push({ type: 'farm', cell: () => candidats('farm', pj.fermes.filter(t => t.p).map(t => ({ x: t.p.x, y: t.p.y })))[0] || null, jours: [], blocs: {}, sortie: [], deb: null });
    essayer(pj.fermes);
    for (const t of pj.fermes) if (t.p && !t.cmd) { t.cmd = state.day; PJ.ligne(PJ.etapeCourante || 1, { action: `Ferme vivrière commandée : ${nomChantier(t.p)}`, attendu: 'commandée', observe: `le ${dateTxt()}`, ok: true }); }
    for (const t of pj.fermes) if (t.p && !t.enTete && ['queued', 'active'].includes(t.p.status)) {
      const hqC = pj.t3 && pj.t3.find(x => x.type === 'hqCommerce');
      for (let i = 0; i < 60 && worksOrder()[0] !== t.p && !(hqC && hqC.p && worksOrder()[0] === hqC.p && hqC.p.status !== 'done'); i++) PJ.clic('prio-up', { id: t.p.id });
      t.enTete = true;
    }
    if (pj.fermes.every(t => t.p)) pj.fermesLancees = true;
  }
  // Chaque semaine : suivi des fermes, déblocage de ce qui manque, production après ouverture
  function suiviFermes() {
    if (!pj.fermes) return;
    const mois = dateOf(state.day).getUTCMonth(), debutMois = dateOf(state.day).getUTCDate() <= 7;
    for (const t of pj.fermes) {
      if (!t.p) continue;
      const p = t.p, b = (p.blockers && p.blockers[0]) || (p.status === 'active' ? '' : p.status);
      if (p.status !== 'done' && b) t.blocs[b] = (t.blocs[b] || 0) + 1;
      if (p.status === 'active' && !t.lance) t.lance = state.day;
      if (p.status === 'done' && !t.ouverture) t.ouverture = p.endDay;
      // un joueur commande à la main ce qui manque (outils, planches) quand le chantier attend un matériau
      if (['queued', 'active'].includes(p.status) && state.day % 14 === 0) for (const m in p.materials) {
        const reste = Math.ceil(p.materials[m] - (p.consumed[m] || 0));
        if (reste <= 0 || !/mat|manque|attend|stock/i.test(b || '') || !GOODS[m]) continue;
        if (state.ships.some(x => x.good === m && x.status !== 'done' && x.owner !== 'private')) continue;
        if (!hqBuilt('commerce')) continue;
        ui.spGood = m; ui.spQty = reste; const r = PJ.clic('special-order');
        PJ.ligne(PJ.etapeCourante || 1, { action: `Commande spéciale de ${reste} ${GOODS[m].name.toLowerCase()} pour la ferme de ${cellName(cellAt(p.x, p.y))}`, attendu: 'commande passée', observe: r || 'passée', ok: true });
        t.blocs['commande spéciale de ' + GOODS[m].name.toLowerCase()] = state.day;
      }
      if (debutMois && state.day % 28 < 7 && p.status !== 'done') PJ.ligne(PJ.etapeCourante || 1, { type: 'chantier', action: `Suivi mensuel de la ferme de ${cellName(cellAt(p.x, p.y))}`, attendu: 'avance', observe: `${p.status}, ${fmt(p.progress * 100)} % ; ouvriers ${JSON.stringify(p.workers)} ; ${b || 'rien ne bloque'}`, ok: p.status !== 'queued' || (t.blocs[b] || 0) < 8 });
      if (p.status === 'done') {
        const f = state.facilities.find(x => x.type === 'farm' && x.x === p.x && x.y === p.y);
        const an = dateOf(state.day).getUTCFullYear();
        if (f && (an === 1861 || an === 1862)) t.sortie.push(f.lastOutput || 0);
        if (f) t.fac = f;
      }
    }
  }

  // ---------- Chaque jour : le joueur répond aux demandes du privé, ouvre l'étape suivante ----------
  function chaqueJour() {
    const d = dateOf(state.day);
    // Toutes les demandes du privé (concessions, licences) sont accordées
    if (state.day > 0 && state.day % 2 === 0 && pj.t1 && tousLances(pj.t1)) { // une fois l'entrepôt commandé
      for (const x of state.dossiers.filter(x => x.type === 'concession' && x.until <= state.day)) PJ.clic('dossier-accept', { id: x.id });
      for (const l of (state.licenses || []).filter(l => l.status === 'pending')) PJ.clic('license', { id: l.id, share: 1 });
    }
    // Impôt baissé d'un point chaque 1er janvier
    if (d.getUTCMonth() === 0 && d.getUTCDate() === 1 && d.getUTCFullYear() > 1860 && pj.impotAn !== d.getUTCFullYear() && courant >= 1) {
      pj.impotAn = d.getUTCFullYear();
      const avant = state.taxRate; PJ.saisir({ rate: 'income' }, Math.round(avant * 100) - 1);
      PJ.ligne(PJ.etapeCourante, { action: 'Baisser l’impôt sur les revenus d’un point', attendu: `${fmt(avant * 100 - 1)} %`, observe: `${fmt(state.taxRate * 100)} %`, ok: Math.abs(state.taxRate - (avant - 0.01)) < 1e-6 });
    }
    reflexes();
    if (courant < 0) { ouvrir(0); }
    const e = etapes[courant];
    if (!e) return;
    // Une étape en retard reste suivie : le joueur continue de la mener, et on note le jour où elle se termine
    for (let i = 0; i < courant; i++) {
      const x = etapes[i];
      if (!x.enRetard || x.tardiveFaite) continue;
      if (state.day % 7 === 0 && x.encore) x.encore();
      if (x.fait()) { x.tardiveFaite = true; PJ.ligne(i + 1, { type: 'fin', titre: x.titre, action: `Fin tardive de l’étape ${i + 1}`, attendu: x.attendu, observe: `faite le ${dateTxt()}, ${Math.round((state.day - x.limite) / 7)} semaines après la limite ; ${x.obs()}`, ok: false }); }
    }
    if (state.day % 7 === 0 && e.encore) e.encore();
    if (e.fait()) { cloturer(e, true); if (courant < etapes.length - 1) ouvrir(courant + 1); }
    else if (e.limite && state.day > e.limite && !e.enRetard) {
      e.enRetard = true;
      PJ.anomalie('rouge', `Étape ${courant + 1} en retard : ${e.titre}`, `limite ${dateTxt(e.limite)} dépassée ; ${e.obs()}`, 'retard:' + courant);
      cloturer(e, false);
      if (courant < etapes.length - 1) ouvrir(courant + 1, true); // la partie continue, l'étape précédente reste suivie
    }
  }
  function ouvrir(i, malgre = false) {
    courant = i; PJ.etapeCourante = i + 1; debutEtape = state.day;
    const e = etapes[i];
    let obs;
    try { obs = e.go(); } catch (x) { obs = 'ERREUR : ' + x.message; PJ.anomalie('rouge', `Étape ${i + 1} : le scénario a échoué`, x.stack || x.message, 'sc:' + i); }
    e.jourDebut = state.day;
    PJ.ligne(i + 1, { type: 'etape', titre: e.titre, action: e.action, attendu: e.attendu + (e.limite ? ` (limite ${dateTxt(e.limite)})` : ''), observe: (malgre ? '⚠ lancée alors que la précédente n’est pas faite. ' : '') + obs, ok: null });
  }
  function cloturer(e, ok) {
    const i = etapes.indexOf(e);
    e.cloturee = true;
    PJ.ligne(i + 1, { type: 'fin', titre: e.titre, action: `Fin de l’étape ${i + 1}`, attendu: e.attendu, observe: `${ok ? 'faite le ' + dateTxt() : 'pas faite à la limite (' + dateTxt() + ')'} (${Math.round((state.day - e.jourDebut) / 7)} semaines après son début) ; ${e.obs()}`, ok });
    bilan(i + 1);
  }
  // Vérifications générales à la fin de chaque étape
  function bilan(n) {
    const s = PJ.semaines[PJ.semaines.length - 1]; if (!s) return;
    const arret = Object.values(PJ.chantiers).filter(c => c.statut === 'active' && !c.prive && c.serie > 4);
    const pb = [];
    if (s.treso < 1) pb.push('trésorerie à zéro'); if (s.vivres < 0.8) pb.push(`vivres à ${fmt(s.vivres * 100)} %`);
    if (s.chomage > 0.1) pb.push(`chômage ${fmt(s.chomage * 100)} %`); if (arret.length) pb.push(`${arret.length} chantier(s) arrêtés depuis plus de 4 semaines`);
    PJ.ligne(n, { type: 'bilan', action: 'Vérifications de l’étape', attendu: 'trésorerie > 0, vivres ≥ 80 %, chômage ≤ 10 %, aucun chantier arrêté plus de 4 semaines',
      observe: `trésorerie ${fmt(s.treso)} ; solde courant ${fmt(s.solde)} ; vivres ${fmt(s.vivres * 100)} % ; chômage ${fmt(s.chomage * 100)} % (contractuels ${fmt(s.chomCon * 100)} %) ; ${s.enCours} chantiers en cours sur ${s.places} places, ${s.enFile} en file ; commerçants ${s.commercants}, sociétés privées ${s.societes}`
        + (pb.length ? ' — ' + pb.join(', ') : ''), ok: !pb.length });
  }

  // ---------- Chaque semaine : achèvements des chantiers du scénario et recrutement du corps ----------
  function chaqueSemaine(s) {
    suiviFermes();
    // les 500 sacs : le navire, son arrivée au quai, puis les vivres achetés par les ménages
    if (pj.cmdVivres) {
      const V = pj.cmdVivres, nav = state.ships.find(x => x.id === V.ship);
      V.serie = V.serie || [];
      if (nav && !V.arrive && nav.status === 'anchor') V.arrive = state.day;
      if ((!nav || nav.status === 'done') && !V.fini) V.fini = state.day;
      V.serie.push([state.day, Math.round((state.hh.supply || {}).farmT * 100) / 100, Math.round(state.hh.coverage * 100)]);
    }
    for (const p of state.projects) {
      if (!projets.has(p.id) || p.status !== 'done' || rapportes.has(p.id)) continue;
      rapportes.add(p.id);
      const c = PJ.chantiers[p.id] || {};
      const causes = Object.entries(c.causes || {}).map(([k, v]) => `${k} ${v} sem.`).join(', ');
      const total = Math.round((p.endDay - (c.commande ?? p.startDay)) / 7), dure = Math.round((p.endDay - p.startDay) / 7), mini = Math.ceil(minSem[p.id] || 0);
      const limite = Math.ceil(mini * 2 + 8);
      const raisons = Object.entries(c.raisons || {}).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([r, n]) => `${r} (${n} sem.)`).join(' ; ');
      PJ.ligne(PJ.etapeCourante, { type: 'chantier', action: `Achèvement : ${nomChantier(p)}`, attendu: `au plus ${limite} semaines de travaux (minimum technique ${mini})`,
        observe: `fini le ${dateTxt(p.endDay)} : ${total} semaines depuis la commande, ${c.file || 0} en file${raisons ? ' (' + raisons + ')' : ''}, ${dure} de travaux, ${c.arret || 0} à l’arrêt${causes ? ' (' + causes + ')' : ''}`, ok: dure <= limite });
    }
    if (pj.jourCorps && !pj.corpsFait && corpsHired('N') >= 50) {
      pj.corpsFait = true; const sem = Math.round((state.day - pj.jourCorps) / 7);
      PJ.ligne(2, { type: 'chantier', action: 'Recrutement du corps : 50 N', attendu: 'en 12 semaines au plus', observe: `${sem} semaines (${corpsAtWork('N')} au travail, ${corpsIdle('N')} sans chantier)`, ok: sem <= 12 });
    }
  }

  function finir() {
    { const R = pj.recaps || [], tot = R.reduce((t, x) => t + x.verse, 0);
      PJ.ligne(PJ.etapeCourante, { type: 'chantier', action: 'Recapitalisations de la Société (alerte « manque de capital »)', attendu: 'faites quand l’alerte paraît', observe: `${R.length} versements, ${fmt(tot)} au total : ${R.map(x => dateTxt(x.jour) + ' ' + fmt(x.verse)).join(' ; ') || 'aucun'}`, ok: true }); }
    if (pj.cmdVivres) {
      const V = pj.cmdVivres, an = V.serie.filter(x => x[0] >= (V.fini || V.arrive || 0)), avant = V.serie.filter(x => x[0] < (V.arrive || 0)).slice(-8);
      const somme = l => l.reduce((t, x) => t + x[1], 0);
      PJ.ligne(PJ.etapeCourante, { type: 'chantier', action: `Les ${VIVRES.sacs} sacs de vivres`, attendu: 'arrivés jusqu’aux ménages',
        observe: `commandés le ${dateTxt(V.jour)} (${fmt(V.qty)} sacs) ; au mouillage le ${V.arrive ? dateTxt(V.arrive) : 'jamais'} ; déchargés le ${V.fini ? dateTxt(V.fini) : 'jamais'} ; vivres achetés par les ménages dans les 12 semaines suivantes : ${fmt(somme(an.slice(0, 12)))} t (8 semaines avant : ${fmt(somme(avant))} t), couverture ${an.slice(0, 12).map(x => x[2]).join('/')} %`, ok: !!V.fini });
    } else PJ.ligne(PJ.etapeCourante, { type: 'chantier', action: `Les ${VIVRES.sacs} sacs de vivres`, attendu: 'commande passée', observe: `jamais passée (${pj.essaisVivres || 0} essais)`, ok: false });
    for (const t of pj.fermes || []) {
      const bl = Object.entries(t.blocs).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, n]) => `${k} (${n})`).join(' ; ');
      const sem = t.sortie.length, moy = sem ? t.sortie.reduce((a, b) => a + b, 0) / sem : 0;
      PJ.ligne(PJ.etapeCourante, { type: 'chantier', action: `Ferme vivrière ${t.p ? cellName(cellAt(t.p.x, t.p.y)) : '(jamais commandée : ' + t.err + ')'}`, attendu: 'ouverte en 1860',
        observe: t.p ? `commandée le ${dateTxt(t.cmd)}, lancée le ${t.lance ? dateTxt(t.lance) : 'jamais'}, ouverte le ${t.ouverture ? dateTxt(t.ouverture) : 'jamais'} ; blocages : ${bl || 'aucun'} ; production en 1861-62 : ${fmt(moy)} t par semaine en moyenne sur ${sem} semaines` : t.err, ok: !!t.ouverture });
    }
    for (const e of etapes) if (!e.cloturee && etapes.indexOf(e) <= courant) cloturer(e, !!e.fait());
    // les chantiers du scénario jamais finis
    for (const p of state.projects) if (projets.has(p.id) && p.status !== 'done') {
      const c = PJ.chantiers[p.id] || {};
      PJ.ligne(PJ.etapeCourante, { type: 'chantier', action: `Chantier non fini : ${nomChantier(p)}`, attendu: 'fini avant le 1er janvier 1863', observe: `${p.status === 'queued' ? 'toujours en file : ' + (p.blockers[0] || '') : 'à ' + fmt(p.progress * 100) + ' % : ' + ((p.blockers || []).join(' ; ') || 'en cours')} ; ${c.file || 0} semaines en file, ${c.arret || 0} à l’arrêt`, ok: false });
    }
  }

  window.PJ_SCENARIO = { etapes, chaqueJour, chaqueSemaine, finir };
})();
