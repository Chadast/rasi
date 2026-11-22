'use strict';
// Partie jouée (lot T) : le compte rendu. Une page HTML : anomalies (rouge, puis orange) avec leur date et un lien vers leur étape,
// une ligne par étape, puis un tableau par mois dont les cases hors seuil sont en couleur, puis le détail (chantiers, commerçants,
// sociétés, contrats, coûts et prix, pages). Tout le texte est en français.
window.PJ_COMPTE_RENDU = function (PJ) {
  const e = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const n = (v, d = 0) => v === null || v === undefined || Number.isNaN(v) ? '—' : new Intl.NumberFormat('fr-FR', { maximumFractionDigits: d }).format(v);
  const pc = v => v === null || v === undefined || Number.isNaN(v) ? '—' : n(v * 100) + ' %';
  const d = j => PJ.date(j);
  const rouges = PJ.anomalies.filter(a => a.niveau === 'rouge').sort((a, b) => a.jour - b.jour);
  const oranges = PJ.anomalies.filter(a => a.niveau === 'orange').sort((a, b) => a.jour - b.jour);
  const v = window.PARTIE_JOUEE_VERSION || {};
  const cellule = (txt, niveau) => `<td class="${niveau || ''}">${txt}</td>`;
  const seuil = (x, rouge, orange, sens = 1) => (sens * x > sens * rouge ? 'r' : sens * x > sens * orange ? 'o' : '');

  // ---- Anomalies ----
  const liste = (as, t) => as.length ? `<table class="lg"><tr><th>Date</th><th>Anomalie</th><th>Détail</th><th>Fois</th><th>Étape</th></tr>${as.map(a =>
    `<tr class="${t}"><td>${d(a.jour)}</td><td>${e(a.titre)}</td><td>${e(a.detail)}</td><td>${a.fois > 1 ? '× ' + a.fois : ''}</td><td><a href="#etape-${a.etape || 1}">étape ${a.etape || 1}</a></td></tr>`).join('')}</table>` : '<p class="ok">Aucune.</p>';

  // ---- Étapes ----
  const lignes = PJ.lignes.map(l => {
    const marque = l.ok === null ? '' : l.ok ? '✓' : '✗';
    const t = l.type === 'etape' ? `<tr class="et" id="etape-${l.etape}"><td colspan="5">Étape ${l.etape} · ${e(l.titre)}</td></tr>` : '';
    return t + `<tr class="${l.type || ''} ${l.ok === false ? 'ko' : ''}"><td>${d(l.jour)}</td><td>${e(l.action)}</td><td>${e(l.attendu)}</td><td>${e(l.observe)}</td><td class="mq ${l.ok ? 'bon' : l.ok === false ? 'mal' : ''}">${marque}</td></tr>`;
  }).join('');

  // ---- Tableau par mois ----
  const M = PJ.mois;
  const colonnes = [
    ['Mois', m => PJ.nomMois(m.mois), () => ''],
    ['Étape', m => m.etape, () => ''],
    ['Trésorerie', m => n(m.treso), m => m.treso < 1 ? 'r' : ''],
    ['Solde courant', m => n(m.solde), m => m.solde < 0 ? 'o' : ''],
    ['Sem. à zéro', m => m.semZero, m => m.semZero ? 'r' : ''],
    ['Population', m => n(m.pop), () => ''],
    ['Vivres (min)', m => pc(m.vivresMin), m => seuil(m.vivresMin, 0.8, 0.9, -1)],
    ['Vivres produits / importés (t)', m => `${n(m.vivresProdT)} / ${n(m.vivresImpT)}`, () => ''],
    ['Chômage', m => pc(m.chomage), m => seuil(m.chomage, 0.2, 0.1)],
    ['dont résidents', m => pc(m.chomRes), m => seuil(m.chomRes, 0.2, 0.1)],
    ['dont contractuels', m => pc(m.chomCon), m => seuil(m.chomCon, 0.3, 0.15)],
    ['Indépendants', m => n(m.indep), () => ''],
    ['Corps N : inscrits / au travail / sans chantier', m => `${n(m.corpsInscrits)} / ${n(m.corpsTravail)} / ${n(m.corpsSans)}`, m => m.corpsInscrits < m.corpsVoulu * 0.8 ? 'o' : ''],
    ['Chantiers en cours / places / en file', m => `${m.enCours} / ${m.places} / ${m.enFile}`, m => m.enFile > 0 && m.enCours < m.places ? 'o' : ''],
    ['Chantiers arrêtés > 4 sem.', m => m.arretes, m => m.arretes ? 'r' : ''],
    ['Au mouillage (t) : total / par port', m => `${n(m.mouillageT)} / ${Object.entries(m.mouillage || {}).map(([k, t]) => 'port ' + k + ' : ' + n(t)).join(', ') || '—'}`, m => m.mouillageT > 300 ? 'o' : ''],
    ['Chantiers publics sans matériaux (sem.) : en tout / un navire en porte / au mouillage', m => `${m.matSem} / ${m.matMer} / ${m.matMouille}`, m => m.matSem > 8 ? 'o' : ''],
    ['Navires redirigés (main / seuls), surestaries cumulées', m => `${m.redirMain} / ${m.redirAuto}, ${n(m.surestaries)}`, () => ''],
    ['Commerçants (entrés / sortis)', m => `${m.commercants} (+${m.entrees} / −${m.sorties})`, m => m.sorties ? 'o' : ''],
    ['Sociétés privées (en perte ≥ 3 mois)', m => `${m.societes} (${m.societesPerte})`, m => m.societesPerte ? 'o' : ''],
    ['Faillites', m => m.faillites, m => m.faillites ? 'r' : ''],
    ['Avances du Trésor', m => n(m.avances), m => m.avances > 0.5 ? 'o' : ''],
    ['Contrats : livré / exigé', m => m.contratsExige ? `${n(m.contratsLivre, 1)} / ${n(m.contratsExige, 1)}` : '—', m => m.contratsKo ? 'r' : ''],
    ['Bois brut : prix / plafond', m => m.prix.rawWood ? `${n(m.prix.rawWood.p, 1)} / ${n(m.prix.rawWood.plafond, 1)}` : '—', m => m.prix.rawWood && m.prix.rawWood.p >= m.prix.rawWood.plafond * 0.99 ? 'o' : ''],
    ['Planches : prix / plafond', m => m.prix.sawnWood ? `${n(m.prix.sawnWood.p, 1)} / ${n(m.prix.sawnWood.plafond, 1)}` : '—', m => m.prix.sawnWood && m.prix.sawnWood.p >= m.prix.sawnWood.plafond * 0.99 ? 'o' : ''],
    ['Erreurs JS', m => m.erreurs, m => m.erreurs ? 'r' : ''],
  ];
  const tableau = `<div class="large"><table class="mois"><tr>${colonnes.map(c => `<th>${e(c[0])}</th>`).join('')}</tr>${M.map(m =>
    `<tr>${colonnes.map(c => cellule(e(c[1](m)), c[2](m))).join('')}</tr>`).join('')}</table></div>`;

  // ---- Détails ----
  const chantiers = Object.values(PJ.chantiers).filter(c => c.id).sort((a, b) => (a.commande ?? 0) - (b.commande ?? 0));
  const tChant = `<div class="large"><table class="lg"><tr><th>Chantier</th><th>Porteur</th><th>Commandé</th><th>Fini</th><th>Sem. en file</th><th>Sem. à l’arrêt</th><th>Causes d’arrêt</th><th>Raisons d’attente</th><th>État</th></tr>${chantiers.map(c => {
    const causes = Object.entries(c.causes).map(([k, x]) => `${k} ${x}`).join(', '), raisons = Object.entries(c.raisons).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, x]) => `${k} (${x})`).join(' ; ');
    return `<tr class="${c.serie > 4 ? 'r' : c.arret > 4 ? 'o' : ''}"><td>${e(c.nom)}</td><td>${e(c.porteur)}</td><td>${c.commande !== undefined ? d(c.commande) : '—'}</td><td>${c.fin ? d(c.fin) : '—'}</td><td>${c.file}</td><td>${c.arret}</td><td>${e(causes)}</td><td>${e(raisons)}</td><td>${c.statut === 'done' ? 'fini' : c.statut === 'active' ? 'en cours à ' + pc(c.avance) : 'en file'}</td></tr>`;
  }).join('')}</table></div>`;
  const tCom = PJ.commercants.entrees.length + PJ.commercants.sorties.length ? `<table class="lg"><tr><th>Date</th><th>Événement</th><th>Commerçant</th><th>Raison</th></tr>${[...PJ.commercants.entrees.map(x => ({ ...x, t: 'entrée' })), ...PJ.commercants.sorties.map(x => ({ ...x, t: 'sortie' }))].sort((a, b) => a.jour - b.jour).map(x =>
    `<tr class="${x.t === 'sortie' ? 'o' : ''}"><td>${d(x.jour)}</td><td>${x.t}</td><td>${e(x.nom)} (${e(x.specialite)})</td><td>${e(x.raison || '')}${x.t === 'sortie' ? ` · ${x.pertes} mois de pertes, ${x.mois} mois de présence` : ''}</td></tr>`).join('')}</table>` : '<p>Aucune entrée ni sortie.</p>';
  const tSoc = `<table class="lg"><tr><th>Date</th><th>Événement</th><th>Société</th></tr>${[...PJ.societes.entrees.map(x => ({ ...x, t: 'ouverture' })), ...PJ.societes.faillites.map(x => ({ ...x, t: 'faillite' }))].sort((a, b) => a.jour - b.jour).map(x =>
    `<tr class="${x.t === 'faillite' ? 'r' : ''}"><td>${d(x.jour)}</td><td>${x.t}</td><td>${e(x.nom)} (${e(x.type)})</td></tr>`).join('') || '<tr><td colspan="3">Aucune société privée.</td></tr>'}</table>`;
  const tAv = Object.entries(PJ.avances).length ? `<table class="lg"><tr><th>Entreprise</th><th>Total avancé</th><th>Première avance</th><th>Semaines d’avance</th></tr>${Object.entries(PJ.avances).map(([k, a]) => `<tr class="o"><td>${e(k)}</td><td>${n(a.total)}</td><td>${d(a.premier)}</td><td>${a.semaines}</td></tr>`).join('')}</table>` : '<p class="ok">Aucune avance du Trésor.</p>';
  const tCtr = PJ.contrats.length ? `<table class="lg"><tr><th>Mois</th><th>Contrat</th><th>Exigé</th><th>Livré</th><th>Raison</th></tr>${PJ.contrats.map(c => `<tr class="${c.ok ? '' : 'r'}"><td>${PJ.nomMois(c.mois)}</td><td>${e(c.bien)} → ${e(c.pays)}</td><td>${n(c.exige, 1)}</td><td>${n(c.livre, 1)}</td><td>${e(c.raison)}</td></tr>`).join('')}</table>` : '<p>Aucun contrat de livraison en vigueur.</p>';
  const biens = [...new Set(M.flatMap(m => Object.keys(m.couts || {})))];
  const tCout = biens.length ? `<div class="large"><table class="mois"><tr><th>Mois</th>${biens.map(g => `<th>${e(GOODS[g].name)}<br>revient / prix</th>`).join('')}</tr>${M.map(m => `<tr><td>${PJ.nomMois(m.mois)}</td>${biens.map(g => { const x = (m.couts || {})[g]; return x ? cellule(`${n(x.c, 1)} / ${n(x.p, 1)}`, x.p < x.c * 0.98 ? 'o' : '') : '<td>—</td>'; }).join('')}</tr>`).join('')}</table></div>` : '<p>Aucun bien produit.</p>';
  const entNoms = [...new Set(M.flatMap(m => Object.keys(m.ent)))];
  const tEnt = `<div class="large"><table class="mois"><tr><th>Mois</th>${entNoms.map(k => `<th>${e(k)}<br>marge du mois</th>`).join('')}</tr>${M.map(m => `<tr><td>${PJ.nomMois(m.mois)}</td>${entNoms.map(k => { const x = m.ent[k]; if (!x) return '<td>—</td>'; const marge = x.ventes - x.charges; return cellule(n(marge) + (x.pertes ? ` (${x.pertes} m. de pertes)` : ''), marge < 0 ? 'o' : ''); }).join('')}</tr>`).join('')}</table></div>`;
  const tPages = (PJ.listeControles || []).map(c => `<li>${c.quand} (${d(c.jour)}) : ${c.pages} pages, ${c.echecs} échec${c.echecs > 1 ? 's' : ''}</li>`).join('');
  const nbEtapesKo = PJ.lignes.filter(l => l.type !== 'bilan' && l.ok === false).length;
  // Chiffres de comparaison avant / après un lot
  const sorte = a => /NaN/.test(a.titre) ? 'valeurs NaN' : /Faillite/.test(a.titre) ? 'faillites' : /arrêté.*\(matériaux\)/.test(a.titre) ? 'chantiers arrêtés faute de matériaux' : /arrêté.*\(ouvriers\)/.test(a.titre) ? 'chantiers arrêtés faute d’ouvriers' : /arrêté/.test(a.titre) ? 'autres chantiers arrêtés' : /Trésorerie/.test(a.titre) ? 'trésorerie à zéro' : /Famine/.test(a.titre) ? 'famine' : /Contrat/.test(a.titre) ? 'contrats non tenus' : /retard/.test(a.titre) ? 'étapes en retard' : 'autres';
  const par = {}; for (const a of rouges) par[sorte(a)] = (par[sorte(a)] || 0) + 1;
  const ch = Object.values(PJ.chantiers).filter(c => c.id);
  const entrepots = ch.filter(c => c.type === 'warehouse').sort((a, b) => (a.commande ?? 0) - (b.commande ?? 0));
  const sQ = ch.filter(c => !c.prive).reduce((t, c) => t + (c.semQ || 0), 0), sOut = ch.filter(c => !c.prive).reduce((t, c) => t + (c.semOutils || 0), 0);
  const lic = (PJ.licOutils || []).length;
  const synthese = `<h2>Chiffres de comparaison</h2><table class="lg"><tr><th>Mesure</th><th>Valeur</th></tr>
    <tr><td>Anomalies rouges par sorte</td><td>${Object.entries(par).map(([k, x]) => `${e(k)} : ${x}`).join(' ; ') || 'aucune'}</td></tr>
    <tr><td>Entrepôts (commandé → fini)</td><td>${entrepots.map(c => `${c.commande !== undefined ? d(c.commande) : '—'} → ${c.fin ? d(c.fin) : 'pas fini'}`).join(' ; ') || '—'}</td></tr>
    <tr><td>Caisses d’outils commandées / arrivées au port</td><td>${n(PJ.outils ? PJ.outils.commandees : 0)} / ${n(PJ.outils ? PJ.outils.arrivees : 0)}</td></tr>
    <tr><td>Contractuels Q de Visiwani arrivés</td><td>${n(PJ.qContrat ? PJ.qContrat.arrives : 0)}</td></tr>
    <tr><td>Semaines de chantiers publics arrêtés sur « ouvriers Q » / sur « manque d’outils »</td><td>${sQ} / ${sOut}</td></tr>
    <tr><td>Demandes de licence d’importation d’outils</td><td>${lic}</td></tr>
    <tr><td>Chantiers arrêtés faute de matériaux : biens « en mer » / « en entrepôt »</td><td>${rouges.filter(a => /\(matériaux\)/.test(a.titre) && /en mer/.test(a.detail)).length} / ${rouges.filter(a => /\(matériaux\)/.test(a.titre) && /en entrepôt/.test(a.detail)).length} (sur ${rouges.filter(a => /\(matériaux\)/.test(a.titre)).length})</td></tr>
    <tr><td>Semaines de chantiers publics arrêtés faute de matériaux : en tout / dont un navire en porte / dont au mouillage</td><td>${M.reduce((t, m) => t + m.matSem, 0)} / ${M.reduce((t, m) => t + m.matMer, 0)} / ${M.reduce((t, m) => t + m.matMouille, 0)}</td></tr>
    <tr><td>Chômage moyen sur la partie / au plus haut</td><td>${M.length ? pc(M.reduce((t, m) => t + m.chomage, 0) / M.length) : '—'} / ${M.length ? pc(Math.max(...M.map(m => m.chomage))) : '—'}</td></tr>
    <tr><td>Tonnes au mouillage : au plus haut (mois), à la fin</td><td>${M.length ? (() => { const m = M.reduce((a, b) => b.mouillageT > a.mouillageT ? b : a); return `${n(m.mouillageT)} t (${PJ.nomMois(m.mois)}) ; ${n(M[M.length - 1].mouillageT)} t` })() : '—'}</td></tr>
    <tr><td>Navires redirigés à la main / tout seuls ; surestaries payées</td><td>${M.length ? `${M[M.length - 1].redirMain} / ${M[M.length - 1].redirAuto} ; ${n(M[M.length - 1].surestaries)}` : '—'}</td></tr>
    <tr><td>Navires en mer au plus fort (tonnes, date)</td><td>${PJ.mer ? `${PJ.mer.navires} navires, ${n(PJ.mer.tonnes)} t, le ${d(PJ.mer.jour)}` : '—'}</td></tr>
    <tr><td>Trésorerie à la fin</td><td>${M.length ? n(M[M.length - 1].treso) : '—'}</td></tr></table>`;
  const duree = PJ.finReel ? Math.round((PJ.finReel - PJ.debutReel) / 1000) : 0;

  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Partie jouée — compte rendu</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>
  body{font:15px/1.45 system-ui,Segoe UI,sans-serif;margin:0;padding:18px 24px;color:#1d2633;background:#fafaf7}
  h1{margin:0 0 4px;font-size:24px}h2{margin:30px 0 8px;font-size:19px;border-bottom:2px solid #1d2633;padding-bottom:3px}
  .sous{color:#5a6472;margin-bottom:12px}.pastilles span{display:inline-block;padding:4px 12px;margin:0 8px 6px 0;border-radius:14px;font-weight:700;color:#fff}
  .p-r{background:#c0392b}.p-o{background:#d9822b}.p-v{background:#2e8b57}.p-g{background:#5a6472}
  table{border-collapse:collapse;width:100%;background:#fff;font-size:13.5px}th,td{border:1px solid #d6d6cf;padding:4px 7px;text-align:left;vertical-align:top}
  th{background:#eceae2;position:sticky;top:0}.large{overflow-x:auto}table.mois td,table.mois th{text-align:right;white-space:nowrap}table.mois td:first-child,table.mois th:first-child{text-align:left}
  tr.rouge td:first-child,tr.rouge td:nth-child(2){background:#f7d7d3;font-weight:700}tr.orange td:first-child,tr.orange td:nth-child(2){background:#fbe6cc;font-weight:600}
  td.r,tr.r td{background:#f2b8b0}td.o,tr.o td{background:#fbd9a8}.ok{color:#2e8b57;font-weight:600}
  tr.et td{background:#1d2633;color:#fff;font-weight:700;font-size:15px}tr.ko td{background:#fdecea}tr.bilan td{background:#f1f1ec;font-style:italic}
  td.mq{text-align:center;font-weight:700;font-size:17px}td.bon{color:#2e8b57}td.mal{color:#c0392b}a{color:#1b5fa8}
  </style></head><body>
  <h1>Partie jouée à la manière de l’auteur</h1>
  <div class="sous">Jeu : version ${e(v.ref)} (${e(v.commit)}) · du 1er janvier 1860 au ${d(PJ.jourFin)} · jouée en ${duree} s${PJ.interrompue ? ` · <b>interrompue : ${e(PJ.interrompue)}</b>` : ''}</div>
  <div class="pastilles"><span class="p-r">${rouges.length} anomalies rouges</span><span class="p-o">${oranges.length} oranges</span><span class="${nbEtapesKo ? 'p-r' : 'p-v'}">${nbEtapesKo} vérifications ratées</span><span class="p-g">${PJ.erreurs.length} erreurs JS</span><span class="p-g">${PJ.nan.length} NaN</span></div>
  ${synthese}
  <h2>Anomalies rouges</h2>${liste(rouges, 'rouge')}
  <h2>Anomalies orange</h2>${liste(oranges, 'orange')}
  <h2>Les étapes</h2><div class="large"><table><tr><th>Date</th><th>Ce qui a été fait</th><th>Ce qui était attendu</th><th>Ce qui s’est passé</th><th></th></tr>${lignes}</table></div>
  <h2>Mois par mois</h2><div class="sous">Rouge : seuil franchi (trésorerie à zéro, vivres sous 80 %, chômage au-delà de 20 %, chantier arrêté, faillite, contrat non tenu, erreur). Orange : à surveiller (vivres sous 90 %, chômage au-delà de 10 %, solde négatif, sortie de commerçant, avance du Trésor, prix au plafond).</div>${tableau}
  <h2>Chantiers</h2>${tChant}
  <h2>Commerçants : entrées et sorties</h2>${tCom}
  <h2>Sociétés privées</h2>${tSoc}
  <h2>Marge du mois par entreprise publique et société privée</h2>${tEnt}
  <h2>Avances du Trésor</h2>${tAv}
  <h2>Coût de revient face au prix du marché</h2>${tCout}
  <h2>Contrats de livraison : livré face à l’exigé</h2>${tCtr}
  <h2>Pages</h2><ul>${tPages}</ul>${PJ.pages.length ? `<table class="lg"><tr><th>Date</th><th>Page</th><th>Erreur</th></tr>${PJ.pages.map(p => `<tr class="r"><td>${d(p.jour)}</td><td>${e(p.page)}</td><td>${e(p.msg)}</td></tr>`).join('')}</table>` : '<p class="ok">Toutes les pages s’affichent.</p>'}
  </body></html>`;
};
