'use strict';
// Relevé des prix et des régulateurs (lot R10, partie 1). Lit le jeu sans rien y écrire : une ligne par semaine et par bien
// (prix, stock, couverture, effectif voulu et pourvu, production, ventes, coût de revient, marge), une ligne par mois et par
// entreprise (avances, dividendes), le nombre de fois où chaque régulateur a agi, l'audit de la monnaie.
// Chargé par la copie du jeu (lancer.py) ; sert la partie jouée (moteur.js) et la partie sans joueur (?sansjoueur&annees=10).
(function () {
  const R = window.RELEVE = { biens: [], mois: [], regulateurs: {}, audit: null, depart: null };
  const r2 = x => x === null || x === undefined || !isFinite(x) ? '' : Math.round(x * 100) / 100;
  const date = () => dateOf(state.day).toISOString().slice(0, 10);
  const num = (f, d = 0) => { try { const v = f(); return v === undefined || v === null || Number.isNaN(v) ? d : v; } catch (e) { return d; } };

  // ---------- Compteurs des régulateurs : on enveloppe la fonction, on compte les appels et les lignes de journal ajoutées ----------
  function espionner(nom, test) {
    const f = window[nom];
    if (typeof f !== 'function' || f.__espion) return;
    const c = R.regulateurs[nom] = { appels: 0, actes: 0 };
    const g = function (...a) {
      const l0 = (state.log || []).length, r = f.apply(this, a);
      c.appels++;
      if (test ? test(r, a) : (state.log || []).length > l0) c.actes++;
      return r;
    };
    g.__espion = true;
    window[nom] = g;
  }
  R.installer = function () {
    espionner('selfControlCut', r => r > 0);
    espionner('tapCut');
    espionner('exceptionalPayout', r => r > 0);
    espionner('enterpriseAnnualPayout');
    espionner('expansionProgramsWeek');
    espionner('enterpriseInvest');
    espionner('foremenMonth');
    espionner('resumeHeldProjects');
    R.depart = state.day;
  };
  // Après le réglage mensuel des effectifs : ce qu'il a fait, classé par cause
  function classerEffectifs() {
    const A = state.staffAdj;
    if (!A || A.day !== state.day) return;
    for (const x of A.list) {
      const f = facilityById(x.id), nom = x.drink ? 'effectif: autocontrôle (avances)' : x.after < x.before ? 'effectif: baisse (stock)'
        : f && isFoodSite(f) && state.hh && state.hh.coverage < HEALTH.famineBelow ? 'effectif: hausse (famine)' : 'effectif: hausse (stock bas)';
      const c = R.regulateurs[nom] = R.regulateurs[nom] || { appels: 0, actes: 0 };
      c.appels++; c.actes++;
    }
  }

  // ---------- Une ligne par bien produit, chaque semaine ----------
  function semaine() {
    const jour = date();
    let goods = [];
    try { goods = domesticGoods(); } catch (e) { goods = []; }
    for (const g of goods) {
      try {
        const I = (state.priceInfo || {})[g] || {};
        const vend = sellersOf(g);
        const sites = state.facilities.filter(f => !f.ruin && siteGood(f) === g);
        const stock = vend.reduce((t, e) => t + Math.max(0, e.unsold[g] || 0), 0);
        const ventes = vend.reduce((t, e) => t + avgWeeklySales(e, g), 0);
        const voulu = sites.reduce((t, f) => t + Object.values(f.wanted || {}).reduce((x, n) => x + n, 0), 0);
        const pourvu = sites.reduce((t, f) => t + Object.values(f.workers || {}).reduce((x, n) => x + n, 0), 0);
        const prod = sites.reduce((t, f) => t + (f.lastOutput || 0), 0);
        const chom = sites.filter(f => f.techIdle).length, chomMarge = sites.filter(f => f.marginIdle).length, chomCaisse = sites.filter(f => f.cashIdle).length;
        const prix = marketPrice(g), cout = avgUnitCost(g);
        const ucv = num(() => {
          let c = 0, q = 0;
          for (const e of vend) for (const x of e.ucHist || []) if (x.v !== undefined) { c += x.v; q += x.q; }
          return q > 1e-6 ? c / q : null;
        }, null);
        R.biens.push([jour, g, r2(prix), r2(I.ceil), r2(I.cover), r2(stock), r2(ventes), r2(num(() => (I.demand || 0))), sites.length, voulu, pourvu, chom, chomMarge, chomCaisse,
          r2(prod), r2(cout), r2(ucv), r2(cout === null ? null : prix - cout), r2(ucv === null ? null : prix - ucv)].join(','));
      } catch (e) { /* un bien sans producteur */ }
    }
    // Chaque début de mois : une ligne par entreprise (avances, dividendes, caisse, effectif)
    if (gameDate().getUTCDate() <= 7 && R.moisVu !== gameDate().getUTCMonth() + 12 * gameDate().getUTCFullYear()) {
      R.moisVu = gameDate().getUTCMonth() + 12 * gameDate().getUTCFullYear();
      classerEffectifs();
      const ligne = (nom, e, sites) => R.mois.push([jour, '"' + nom + '"', r2(e.cash), r2(e.advance || 0), r2(e.advanced || 0), r2(e.dividends || 0),
        r2((e.cum || {}).sales), r2((e.cum || {}).wages), sites.length,
        sites.reduce((t, f) => t + Object.values(f.wanted || {}).reduce((x, n) => x + n, 0), 0), sites.reduce((t, f) => t + Object.values(f.workers || {}).reduce((x, n) => x + n, 0), 0)].join(','));
      for (const t in state.enterprises) ligne(ENTERPRISES[t].name, state.enterprises[t], state.facilities.filter(f => !f.ruin && !f.firm && f.type === t));
      for (const x of state.firms || []) if (!x.closed) ligne(x.name, x, state.facilities.filter(f => !f.ruin && f.firm === x.id));
    }
    const A = state.audit;
    if (A) R.audit = { total: A.totalGap, max: Math.max(R.audit ? R.audit.max : 0, ...(A.rows || []).map(w => Math.abs(w.gap))) };
  }
  R.semaine = semaine;

  R.entetes = {
    biens: 'date,bien,prix,plafond_import,couverture_prix,stock_invendus,ventes_sem,demande_sem,sites,effectif_voulu,effectif_pourvu,sites_chomage_technique,sites_marge_negative,sites_caisse_vide,production_sem,cout_revient,cout_variable,marge,marge_variable',
    mois: 'date,entreprise,caisse,avance_en_cours,avances_cumul,dividendes_cumul,ventes_cumul,salaires_cumul,sites,effectif_voulu,effectif_pourvu',
  };
  R.csv = () => ({
    biens: R.entetes.biens + '\n' + R.biens.join('\n'),
    mois: R.entetes.mois + '\n' + R.mois.join('\n'),
    regulateurs: 'regulateur,appels,actes\n' + Object.entries(R.regulateurs).map(([k, v]) => `"${k}",${v.appels},${v.actes}`).join('\n'),
  });
  // Envoyer les trois CSV au serveur de lancer.py (dossier releves/ de la copie)
  R.envoyer = async function (nom) {
    const c = R.csv();
    for (const k of Object.keys(c)) {
      try { await fetch(`releve/${nom}_${k}.csv`, { method: 'POST', headers: { 'Content-Type': 'text/csv; charset=utf-8' }, body: c[k] }); } catch (e) { /* serveur sans enregistrement */ }
    }
    return c;
  };
})();
