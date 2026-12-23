'use strict';
// Rasi – interface : fiches d'entreprises, pays et marchés, commerçants, veille économique, entrepôts, politique commerciale, vocations.


// ---------- Fiche d'une entreprise publique : ses comptes, ses sites, leurs effectifs et leurs agrandissements ----------
function expandCell(f) {
  const lvl = f.level || 1;
  const busy = state.projects.find(p => p.type === 'expand' && p.facilityId === f.id && p.status === 'active');
  const aim = f.targetLevel ? `<br><small title="${f.targetWhy || ''}">niveau visé ${fmt(f.targetLevel)}${f.targetWhy ? ' · en attente : ' + f.targetWhy : ''}</small>` : '';
  if (busy) return `${fmt(lvl)} · <a href="#" data-action="open-project" data-id="${busy.id}">agrandissement ${fmt(busy.progress * 100)} %</a>${aim}`;
  const demolish = f.firm ? '' : ' ' + button('demolish-site', `Démolir (${fmt(DEMOLITION.cost)})`, `data-id="${f.id}"`);
  const size = `<br><small>bâtiment de ${fmt(buildingSize(f))} niveaux</small>`;
  if (lvl >= depositMaxLevel(f)) return `${fmt(lvl)} <small>(maximum du gisement)</small>${demolish}`;
  if (landLevelBlock(f)) return `${fmt(lvl)} <small title="${landLevelBlock(f)}">(maximum de la ${f.type === 'palm' ? 'palmeraie' : 'forêt'} de la case)</small>${demolish}`;
  const g = nextGrowth(f);
  if (!g.kind) return `${fmt(lvl)} <small title="${g.why}">(plus de terre libre)</small>${size}${demolish}`;
  const ext = g.kind === 'extension', cost = specCost(g.spec), wk = Math.max(1, Math.ceil(specMonths(g.spec) * WEEKS_PER_MONTH - 1e-9));
  const why = ext ? `Le bâtiment est plein : une extension ajoute ${fmt(BUILDING.extensionPlaces)} niveaux (la moitié du prix du bâtiment), puis chaque niveau se paie à son prix.` : 'Un niveau : +50 % de postes, à prix fixe.';
  const grow = !f.firm && fxS('entDoctrine') === 'mixte' ? `<small title="Doctrine mixte : l’entreprise monte ses sites de niveau elle-même, sur ses bénéfices ; vous pouvez bâtir de nouveaux sites depuis le catalogue des chantiers.">(l’entreprise décide)</small>`
    : button('expand-site', ext ? `Extension (niveaux ${fmt(buildingSize(f) + 1)} à ${fmt(buildingSize(f) + BUILDING.extensionPlaces)}), ${fmt(cost)}` : `Agrandir (niveau ${fmt(lvl + 1)}), ${fmt(cost)}`,
      `data-id="${f.id}" title="${why} Environ ${fmt(cost)} au prix d’aujourd’hui, ${fmt(wk)} semaine${wk > 1 ? 's' : ''} au moins."`);
  return `${fmt(lvl)} ${grow}${aim}${size}${demolish}`;
}
// Lot R14b : les sites d'une entreprise en tableau croisé, une ligne par case ou par niveau, avec les actions du groupe
const siteMonthMargin = f => { const s = siteCostSummary(f); return s ? (marketPrice(FACILITIES[f.type].output) * s.out - s.variable) / s.weeks * WEEKS_PER_MONTH : null; };
function entGroupsHtml(t, view) {
  const def = FACILITIES[t], m = WEEKS_PER_MONTH, sites = publicSites(t), refusal = siteGrowthRefusal(), mixte = fxS('entDoctrine') === 'mixte';
  if (!sites.length) return note('Aucun site pour l’instant.');
  const groups = new Map();
  for (const f of sites) {
    const key = view === 'niveau' ? f.level || 1 : `${f.x},${f.y}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(f);
  }
  const rows = [...groups.values()].sort((a, b) => view === 'niveau' ? (a[0].level || 1) - (b[0].level || 1) : cellName(a[0]).localeCompare(cellName(b[0])));
  const line = (label, list, total) => {
    const ids = list.map(f => f.id).join(','), live = list.filter(f => !f.ruin);
    const levels = [...list.reduce((mp, f) => mp.set(f.level || 1, (mp.get(f.level || 1) || 0) + 1), new Map())].sort((a, b) => a[0] - b[0]);
    const lv = view === 'niveau' ? fmt(list[0].level || 1) : levels.map(([l, n]) => list.length > 1 && levels.length > 1 ? `${fmt(n)} × ${fmt(l)}` : fmt(l)).join(', ');
    const present = list.reduce((s, f) => s + (f.workers.N || 0) + (f.workers.Q || 0), 0), wanted = list.reduce((s, f) => s + Object.keys(def.max).reduce((x, q) => x + (f.wanted[q] || 0), 0), 0);
    const out = list.reduce((s, f) => s + (f.lastOutput || 0), 0) * m;
    const margins = list.map(siteMonthMargin).filter(x => x !== null), mg = margins.length ? margins.reduce((s, x) => s + x, 0) : null;
    if (total) return `<tr><td><b>${label}</b></td><td>${fmt(list.length)}</td><td></td><td>${fmtP(present)} / ${fmtP(wanted)}</td><td>${cargo(def.output, out)}</td><td>${mg === null ? '—' : fmtSigned(mg)}</td><td colspan="2"></td></tr>`;
    const growing = list.filter(f => state.projects.some(p => p.type === 'expand' && p.facilityId === f.id && p.status === 'active')).length;
    const aimed = live.filter(f => f.targetLevel), waiting = aimed.filter(f => f.targetWhy);
    const aimTxt = `${aimed.length ? `visé : ${fmt(Math.max(...aimed.map(f => f.targetLevel)))} (${fmt(aimed.length)} site${aimed.length > 1 ? 's' : ''})` : ''}${growing ? ` · ${fmt(growing)} en chantier` : ''}${waiting.length ? `<br><span class="warn" title="${waiting[0].targetWhy}">${fmt(waiting.length)} en attente : ${waiting[0].targetWhy}</span>` : ''}`;
    const techs =live.some(f => adoptableTechs(f).length);
    const act = [];
    if (!refusal && live.length) {
      act.push(button('sites-grow', 'Agrandir d’un niveau', `data-ids="${ids}" data-type="${t}" title="Un niveau de plus pour chaque site de la ligne : l’entreprise lance elle-même les chantiers, sur sa caisse (le Trésor apporte ce qui manque)"`));
      act.push(`<small>niveau visé</small> <input type="text" inputmode="numeric" class="small" data-sites-target="${ids}" data-type="${t}" title="Niveau que chaque site de la ligne doit atteindre (par exemple 10) ; les niveaux se lancent l’un après l’autre. Tapez le niveau actuel pour annuler. Tapez un niveau, puis Entrée">`);
    } else if (refusal) act.push(`<small title="${refusal}">(l’entreprise décide)</small>`);
    if (techs) act.push(button('sites-modernize', 'Moderniser', `data-ids="${ids}" data-type="${t}"`));
    if (live.length && maxOf(live[0], 'N') > 0) act.push(`<small>${mixte ? 'plancher' : 'effectif N'} par site</small> <input type="text" inputmode="numeric" class="small" data-sites-staff="${ids}" data-type="${t}" value="${mixte ? staffMin(live[0]) : live[0].wanted.N || 0}" title="${mixte ? 'Le même plancher d’effectif pour chaque site de la ligne (au plus la moitié de l’effectif maximal de chaque site)' : 'Le même effectif d’ouvriers N voulu pour chaque site de la ligne (au plus son maximum)'} ; tapez un nombre, puis Entrée">`);
    return `<tr><td><b>${label}</b></td><td>${fmt(list.length)}</td><td>${lv}</td><td>${fmtP(present)} / ${fmtP(wanted)}</td><td>${cargo(def.output, out)}</td><td>${mg === null ? '—' : fmtSigned(mg)}</td><td>${aimTxt || '—'}</td><td>${act.join(' ')}</td></tr>`;
  };
  return `<table class="grid"><tr><th>${view === 'niveau' ? 'Niveau' : 'Case'}</th><th>Sites</th><th>Niveaux</th><th>Pourvus / voulus</th><th>Production du mois</th><th>Marge du mois</th><th>Agrandissement</th><th>Actions du groupe</th></tr>`
    + rows.map(list => line(view === 'niveau' ? `Niveau ${fmt(list[0].level || 1)}` : cellName(list[0]), list, false)).join('')
    + line('Total de l’entreprise', sites, true) + '</table>'
    + note('Les actions d’une ligne s’appliquent à chacun de ses sites. Un agrandissement commandé ici est un chantier de l’entreprise : hors de la file et du plafond des Travaux publics, ouvriers embauchés et payés par elle, sur sa caisse ; ce qui lui manque au-delà de sa réserve de sécurité, le Trésor l’apporte en capital (dans la limite du budget voté pour les agrandissements), sinon le site attend et la raison est écrite. Pour régler un site à part (effectif, ajustement, démolition), lisez « site par site ».');
}
function enterpriseSheetHtml(only) {
  const e = enterpriseAccounts(only), m = WEEKS_PER_MONTH, w = e.week;
  let html = `
    <div class="bureau-head">
      ${button('open-bureau', '← Veille économique', 'data-id="holdings"')}
      <h2>${ENTERPRISES[only].name}</h2><span class="sub">Entreprise publique · ${fmt(e.sites.length)} site${e.sites.length > 1 ? 's' : ''} · ${FACILITIES[only].name.toLowerCase()}</span>
      ${button('close', '✕', 'class="close" title="Fermer"')}
    </div>
    <div class="bureau-body">`;
  html += `<p>${button('recapitalize-ent', `Recapitaliser (+${fmt(ENT_RECAP)} du Trésor)`, `data-type="${only}"`)} <small>caisse ${fmt(enterpriseFor(only).cash)}</small> · ${entLinkButtons(only)}</p>`;
  html += kpis([
    ['Ouvriers', `${fmtP(e.workers.N)} N${e.workers.Q ? ' · ' + fmtP(e.workers.Q) + ' Q' : ''}`],
    ['Production', cargo(FACILITIES[only].output, w.output * m) + ' / mois'],
    ['Ventes', fmt(w.sales * m) + ' / mois'],
    ['Marge réalisée', fmtSigned(margin(w) * m) + ' / mois', margin(w) < 0 ? 'neg' : 'pos'],
    ['Stock invendu', cargo(FACILITIES[only].output, e.unsold)],
    ...(() => { const g = FACILITIES[only].output, c = recentUnitCost(e.ent), cv = variableUnitCost(e.ent), p = marketPrice(g); return c === null ? [] : [['Marge complète', `${fmtSigned(p - c)} <small>(prix ${fmt(p)} − coût complet ${fmt(c)})</small>`, p < c ? 'neg' : 'pos'], ['Marge variable', `${fmtSigned(p - cv)} <small>(prix ${fmt(p)} − coût d’une tonne de plus ${fmt(cv)})</small>`, p < cv ? 'neg' : 'pos']]; })(),
    ['Trésorerie', fmt(e.ent.cash), e.ent.cash < 0 ? 'neg' : ''],
    ['Avance du Trésor', fmt(e.ent.advance || 0), e.ent.advance > 0 ? 'neg' : ''],
  ]);
  html += `<p>Chef : ${leaderText(e.ent.leader)}.</p>`;
  { const techs = [...new Set(publicSites(only).filter(f => !f.ruin).flatMap(f => adoptableTechs(f)))];
    html += `<p>Modernisation : ${techs.length ? techs.map(k => TECHS[k].name).join(', ') + ' ' + modernizeAction(only) : 'rien à adopter pour l’instant'}.</p>`; }
  html += `<p>Ventes ${ofGood(FACILITIES[only].output)} : ${salesBrief(FACILITIES[only].output)}. ${button('open-sec', 'Détail au Commerce', `data-id="commerce" data-sec="Marché intérieur"`)}</p>`;
  html += doctrineLine() + `<p>Politique du capital : réserve de sécurité ${fmt(entSafetyReserve(only))} (${fmt(entReserveMonths())} mois de salaires) ; croissance sur ses bénéfices : ${growthStatus(only)}.</p>`;
  const view = ui.entView || 'case';
  html += '<h3>Sites</h3><p>Lecture : ' + [['case', 'par case'], ['niveau', 'par niveau'], ['site', 'site par site']].map(([v, t]) => v === view ? `<b>${t}</b>` : button('ent-view', t, `data-view="${v}"`)).join(' · ') + '</p>';
  if (view !== 'site') html += entGroupsHtml(only, view);
  if (view === 'site') {
    html += '<table class="grid"><tr><th>Exploitation</th><th>Effectif voulu</th><th>Ajustement</th><th>Présents</th><th>Production / sem.</th><th>Stock sur place</th><th>Expédiée vers</th><th>Niveau</th><th>Blocages</th></tr>';
    for (const f of publicSites(only)) {
      const def = FACILITIES[f.type];
      const d = depotById(f.depotId);
      const wanted = fxS('entDoctrine') === 'mixte' // doctrine mixte : l'entreprise décide de l'effectif, l'État ne fixe que le plancher
        ? Object.keys(def.max).map(q => `${q} ${fmtP(f.wanted[q] || 0)} <small>/ ${fmtP(maxOf(f, q))}</small>`).join(' ') + ' <small>(l’entreprise décide)</small>'
        : Object.keys(def.max).map(q => `${q} <input type="text" inputmode="numeric" value="${f.wanted[q] || 0}" data-staff="${f.id}" data-q="${q}" class="small" title="Tapez un effectif, puis Entrée"> <small>/ ${fmtP(maxOf(f, q))}</small>`).join(' ')
          // En effectif fixe, les contremaîtres (Q) suivent les N, assez pour les encadrer tous (correctif du 1er décembre) ; en automatique, le site les appelle seul quand ils valent leur salaire
          + (foremenFollow(f) ? ' ' + (maxOf(f, 'Q') > 0
            ? `<span title="Contremaîtres : chacun encadre ${fmt(FOREMAN.span)} N au-delà des ${fmt(FOREMAN.free)} premiers ; leur nombre suit les N">Q ${fmtP(foremenFor(f, f.wanted.N || 0))} <small>/ ${fmtP(maxOf(f, 'Q'))} contremaître${maxOf(f, 'Q') > 1 ? 's' : ''} (suivent les N)</small></span>`
            : `<small>Q : aucun poste de contremaître (${fmt(FOREMAN.free)} N au plus)</small>`) : '')
          + ` ${button('staff-max', 'maximum', `data-id="${f.id}"`)}`;
      const present = `${fmtP(f.workers.N || 0)} N` + (f.wanted.Q || f.workers.Q ? ` · ${fmtP(f.workers.Q || 0)} / ${fmtP(f.wanted.Q || 0)} contremaître${(f.wanted.Q || 0) > 1 ? 's' : ''} (Q)` : '') + (unsupervised(f) > 0 ? `<br><span class="stamp">${fmtP(unsupervised(f))} N sans contremaître : −${fmt(Math.min(FOREMAN.floor, FOREMAN.lossPerN * unsupervised(f)) * 100)} %</span>` : '');
      const stock = [...Object.keys(inputsOf(def)), def.output].map(g => cargo(g, d.stock[g] || 0)).join(', ');
      // Doctrine mixte : l'entreprise embauche seule, l'État fixe le plancher ; ailleurs, fixe ou automatique au choix
      const adj = (fxS('entDoctrine') === 'mixte' ? 'automatique <small>(doctrine mixte)</small>' : `<select data-staff-mode="${f.id}"><option value="auto" ${staffMode(f) === 'auto' ? 'selected' : ''}>automatique</option><option value="fixed" ${staffMode(f) === 'fixed' ? 'selected' : ''}>fixe</option></select>`)
        + `<br><small>plancher</small> <input type="text" inputmode="numeric" value="${staffMin(f)}" data-staff-min="${f.id}" class="small" title="Plancher de l’État : effectif (personnes) que l’ajustement automatique ne franchit jamais, sauf budget des Finances dépensé ; au plus ${fmt(STAFFING.floorMaxShare * 100)} % de l’effectif maximal du site"> <small>≤ ${fmtP(staffFloorMax(f))}</small>`
        + `<br><small>couverture ${coverText(f.cover ?? goodOutlook(def.output, entOf(f)).cover)}</small>`;
      html += `<tr><td><b>${facilityName(f)}</b></td><td>${wanted}</td><td>${adj}</td><td>${present}</td><td>${cargo(def.output, f.lastOutput)}</td><td>${stock}</td><td>${outputDestination(f).name}</td><td>${expandCell(f)}</td><td>${f.blockers.length ? `<span class="warn">${f.blockers.join(' ; ')}</span>` : '—'}</td></tr>`;
    }
    html += '</table>';
  }
    html += `<div class="cols"><div>${plHtml(e.ent, 'ent')}</div><div>${entUnitCostHtml(only)}</div></div>` + ledgerFold(e.ent);
    html += note(`Effectif voulu, chaque mois : la production que le marché attend du site (sa part de la demande attendue du bien, famine comprise, plus la correction du stock des producteurs sur ${fmt(STAFFING.stockDrainMonths)} mois pour viser ${fmt(STAFFING.stockTargetWeeks)} semaines de ventes), divisée par ce que produit un ouvrier, au plus le maximum du site. L’effectif comble ${fmt(STAFFING.targetGap * 100)} % de l’écart chaque mois, à la hausse comme à la baisse ; un ouvrier de plus n’est embauché que s’il rapporte plus que son salaire (sa production au prix du marché, moins intrants, charroi et outils), sauf famine, s’il y a des actifs libres. Quand le prix ne couvre plus ce que coûte une tonne de plus, le site produit au minimum (son plancher) et ses ouvriers sont au chômage technique : non payés, postes gardés. De même quand la caisse de l’entreprise ne paie pas toute la paie. En mode fixe, l’effectif voulu ne bouge pas. Le plancher de l’État n’est jamais franchi (par défaut, aucun : c’est vous qui le fixez, au plus ${fmt(STAFFING.floorMaxShare * 100)} % de l’effectif maximal du site). ${fxS('entDoctrine') === 'etat' ? 'État entrepreneur : chaque site est fixe tant que vous ne le passez pas en automatique.' : fxS('entDoctrine') === 'mixte' ? 'Doctrine mixte : l’entreprise décide de l’effectif et des niveaux de ses sites ; vous réglez le plancher.' : ''}`)
      + note(`Effectif voulu : réglez-le selon ce qui se vend ; un stock invendu coûte des salaires sans rapporter. Agrandir un site ajoute ${fmt(EXPAND.perLevel * 100)} % de postes par niveau (sans plafond : la terre libre de la case limite ; un gisement, selon sa taille), sur la même case : un chantier comme les autres, porté par le ministère du site.`);
  return html + '</div>';
}

// Un pays est « connu » quand une mission, une étude, un contrat ou une offre l'a révélé : ses volumes et ses prix sont alors affichés
const countryKnown = c => !!((state.marketFiles || {})[c] || (state.reports || []).some(r => r.country === c) || (state.contracts || []).some(x => x.partner === c)
  || ((state.suppliers || {})[c] && Object.keys(state.suppliers[c]).length) || (state.agreements || []).some(a => a.country === c) || (state.offers || []).some(o => o.country === c)
  || (state.loans || []).some(l => l.lender === c));
// Une page par pays (lot R4) : son profil, sa productivité par secteur, sa population et son PIB, sa capacité de prêt ; puis, une fois
// le pays connu, un tableau par famille de biens (consommation, part importée, demande du mois, ce que Rasi en capte, prix d'achat)
function countriesHtml() {
  let html = '<h3>Pays voisins et marchés extérieurs</h3>';
  for (const c in FOREIGN_PROFILE) {
    const C = COUNTRIES[c], P = FOREIGN_PROFILE[c], m = foreignMetrics(c), cap = captureShare(c), M = MARKETS[c], known = countryKnown(c);
    html += `<div class="card"><h4>${M.name}<small>${C.position} ; ${C.role}${C.areaKm2 ? ` ; ${fmt(C.areaKm2)} km²` : ''} · route ${routeOpen(c) ? 'ouverte' : '<span class="warn">fermée</span>'}${c === 'aarin' && !aarinOpen() ? ' (guerre)' : ''}${c === 'irin' ? ' (par la terre, avec un accord de transit)' : ''}</small></h4>`;
    html += `<p>${P.text}</p>`;
    html += `<table>${row('Population', `${fmtP(m.population)} <small>(+${fmt(m.growth * 100)} % par an)</small>`)}`
      + `${row('Départs vers Rasi', (() => { ensureChannels(); const O = IMMIGRATION.origin[c], om = originModel(c), blk = pathBlock(c); return `${fmtP(m.population * O.rate)} candidats au départ par an avant la poussée, ${fmtP(om.year)} que Rasi capte aujourd’hui (${fmt(om.share * 100)} % des candidats)${blk ? ` <small class="warn">(${blk})</small>` : ''} <small>${goBtn('Immigration', 'interior', 'Immigration')}</small>`; })())}`
      + `${row('PIB', `${fmt(m.gdp)} <small>(${fmt(m.gdpPerCapita)} par habitant ; la productivité croît de ${fmt(m.productivityGrowth * 100)} % par an)</small>`)}`
      + `${row('Cheptel', `${fmtP(m.herd)} têtes <small>(${fmt(P.livestockPerCapita * 100)} têtes pour 100 habitants en 1860, grandit avec la viande consommée ; mange ${fmt(m.herdFoodT)} t de vivres par an, soit ${fmt(m.herdFoodT / Math.max(1, countryDemandParts(c, 'food').need) * 100)} % de sa demande de vivres)</small>`)}`
      + `${row('Part captable par Rasi', `${fmt(cap.share * 100)} % <small>(base ${fmt(cap.base * 100)} %)</small>`)}</table>`;
    html += '<table class="grid"><tr><th>Secteur</th><th>Productivité</th><th>PIB du secteur</th><th>Part</th></tr>'
      + Object.keys(FOREIGN_SECTORS).map(s => `<tr><td>${FOREIGN_SECTORS[s].name}</td><td>${PRODUCTIVITY[P.productivity[s]].name}</td><td>${fmt(m.sectors[s])}${s === 'livestock' ? `<br><small>bêtes ${fmt(m.livestock.beef)} + lait ${fmt(m.livestock.milk)} + produits laitiers ${fmt(m.livestock.dairy)}</small>` : ''}</td><td>${fmt(m.sectors[s] / m.gdp * 100)} %</td></tr>`).join('')
      + `<tr><td>Services</td><td>—</td><td>${fmt(m.sectors.services)}</td><td>${fmt(m.sectors.services / m.gdp * 100)} %</td></tr></table>`;
    const L = LENDERS[c], room = loanRoom(c);
    if (L) html += `<p><b>Capacité de prêt</b> : ${room ? `au plus ${fmt(room.ceiling)} par prêt (capacité du prêteur ${fmt(room.capacity)} — ${fmt(L.creditCapacityShare * 1000)} ‰ de son PIB —, dont ${fmt(room.outstanding)} déjà prêtés à Rasi ; taille de Rasi ${fmt(room.borrowerCeiling)}, soit ${fmt(L.borrowerShareCap * 100)} % de son PIB au moins ${fmt(L.minAmount)} ; plafond nominal ${fmt(L.max)})` : `au plus ${fmt(L.max)}`}.</p>`;
    if (!known) { html += note('Ce que ce pays consomme, ce qu’il importe et les prix qu’il paie sont inconnus : une mission (étude de marché, ou n’importe quelle mission) ou un contrat les révèle.'); html += '</div>'; continue; }
    html += '<table class="grid"><tr><th>Bien</th><th>Consomme</th><th>Importe</th><th>Demande du mois</th><th>Rasi en capte</th><th>Prix d’achat (départ Rasi)</th></tr>';
    for (const g of FOREIGN_FAMILIES) {
      const G = P.goods[g], future = !GOODS[g] || GOODS[g].noTrade, imp = countryImports(c, g);
      const dem = future ? `${fmt(imp)} t <small>(${!GOODS[g] ? 'sans effet, pas encore dans le jeu' : 'sans effet : ne s’exporte pas, pas de froid en 1860'})</small>` : DEMAND.countedInUnits.includes(g) ? qtyLabel(g, imp) : `${fmt(imp)} t`;
      const buy = M.buys[g];
      let price = '—';
      if (!future && G.import > 0 && rasiMakes(g)) { const q = foreignBuyPrice(c, g); price = `${fmt(q.price)} <small>(réf. ${fmt(q.reference)} × ${fmt(q.coef)} : productivité ${fmt(q.prod)}, demande ${fmt(q.demand)}, niveau de vie ${fmt(q.living)})</small>`; }
      html += `<tr><td>${FUTURE_GOODS[g] || (g === 'cattle' ? 'Bœufs sur pied' : GOODS[g].name)}</td><td>${fmt(G.consume)}</td><td>${G.import > 0 ? fmt(G.import * 100) + ' %' : '<small>exporte ou produit tout</small>'}</td><td>${G.import > 0 ? dem : '—'}</td><td>${buy ? cargo(g, buy[1]) : '—'}</td><td>${price}</td></tr>`;
    }
    html += '</table></div>';
  }
  html += `<div class="card"><h4>Marché lointain<small>hors carte (mer) ; débouché lointain · route ouverte</small></h4><p>Huile de palme, poisson et savon : sans limite pratique (le quai de Rasi limite). Il vend des biens de consommation.</p></div>`;
  html += note('Rasi, 10 000 km² au bout d’un cap, est le plus petit pays. Le relief fait bouchon : des chaînes de montagnes longent les côtes, de vastes plaines s’étendent à l’intérieur. Demande d’un pays pour un bien = population × consommation de référence par habitant × propension à consommer × effet de la richesse (PIB par habitant ÷ celui de 1860, puissance 0,35 ; 1,5 pour la viande) × part importée ÷ 12, plus ce que demandent ses forges, ses outils et sa savonnerie. Ce que Rasi en capte = demande × part captable (relation, régularité des livraisons, route ; au plus 3 fois la part de base). Le prix d’achat = prix de référence × productivité du secteur du bien × demande × niveau de vie, entre 0,7 et 1,5 fois la référence.');
  return html;
}
// Dossiers de marché rapportés par les missions « étude de marché »
function marketFilesHtml() {
  const F = state.marketFiles || {};
  let html = '<h3>Dossiers de marché</h3>';
  if (!Object.keys(F).length) return html + note('Aucun dossier. Une mission « étude de marché » rapporte celui du pays visité : tous les biens qu’il achète et vend, les volumes, les prix, les concurrents, la part de Rasi et les leviers pour la monter.');
  for (const [c, f] of Object.entries(F)) {
    const age = (state.day - f.day) / 30.44;
    html += `<div class="card"><h4>${MARKETS[c].name} ${age > MARKET_STUDY.staleMonths ? '<span class="stamp amber">Dossier ancien</span>' : ''}<small>étude du ${shortDate(f.day)} (il y a ${fmt(Math.round(age))} mois) · population ${fmtP(f.pop)} · part de Rasi ${fmt(f.share * 100)} % (base ${fmt(f.base * 100)} %)</small></h4>`;
    html += '<table class="grid"><tr><th>Il achète</th><th>Importation par mois</th><th>Débouché pour Rasi</th><th>Prix départ Rasi</th><th>Coefficients du prix</th></tr>'
      + f.buys.map(b => `<tr><td>${GOODS[b.good].name}</td><td>${DEMAND.countedInUnits.includes(b.good) ? qtyLabel(b.good, b.importsT) : fmt(b.importsT) + ' t'}</td><td>${b.outlet ? cargo(b.good, b.outlet) : '—'}</td><td>${fmt(b.price[0])} à ${fmt(b.price[1])}</td><td>${b.coefs ? `réf. ${fmt(b.reference)} × ${fmt(b.coefs.coef)} <small>(productivité ${fmt(b.coefs.prod)}, demande ${fmt(b.coefs.demand)}, niveau de vie ${fmt(b.coefs.living)})</small>` : '—'}</td></tr>`).join('') + '</table>';
    html += `<p>Il vend : ${f.sells.length ? f.sells.map(s => `${GOODS[s.good].name.toLowerCase()} (${Array.isArray(s.factor) ? `${fmt(s.factor[0] * 100)} à ${fmt(s.factor[1] * 100)} %` : fmt(s.factor * 100) + ' %'} du prix mondial)`).join(', ') : 'rien à Rasi'}. Concurrents en place : ${f.competitors.join(', ')}.</p>`;
    html += '<table>' + f.levers.map(([l, t]) => row(l, t)).join('') + '</table></div>';
  }
  return html + note(`Un dossier vieillit : au-delà de ${fmt(MARKET_STUDY.staleMonths)} mois, une nouvelle mission le met à jour.`);
}
// Transit vers Irin
function transitHtml() {
  const t = activeTransit();
  let html = '<h3>Transit vers Irin</h3>';
  html += t ? `<table>${row('Pays de passage', MARKETS[t.via].name)}${row('Droit de transit', fmt(t.fee * 100) + ' % de la valeur, payé au pays de passage')}${row('Jusqu’au', shortDate(t.endDay))}${row('Plafond mensuel', t.cap ? fmt(t.cap) + ' t' : 'aucun')}${row('Route', `${fmt(ROUTES.irin.weeks)} semaines, fret ${fmt(ROUTES.irin.freightPerTon)} par tonne (deux tronçons)${routeOpen('irin') ? '' : ' — <span class="warn">fermée (guerre d’Aarin)</span>'}`)}</table>`
    : note('Aucun accord : Irin n’est joignable que par la terre, à travers le col. Il faut un poste frontière ouvert (avant-poste nord), puis une mission « accord de transit » vers Agba, Miji ou Aarin.');
  html += '<table class="grid"><tr><th>Par</th><th>Semaines jusqu’à Irin</th><th>Stabilité</th></tr>' + TRANSIT.via.map(v => `<tr><td>${MARKETS[v].name}</td><td>${fmt(ROUTES[v].weeks + TRANSIT.colWeeks)}</td><td>${v === 'aarin' ? `plus court, mais la guerre ferme la route certains mois${aarinOpen() ? '' : ' (fermée en ce moment)'}` : 'plus long, mais stable'}</td></tr>`).join('') + '</table>';
  return html + note(`Termes : droit de ${fmt(TRANSIT.feeRange[0] * 100)} à ${fmt(TRANSIT.feeRange[1] * 100)} % de la valeur, ${fmt(TRANSIT.years[0])} à ${fmt(TRANSIT.years[1])} ans, plafond de tonnage facultatif. La route sert dans les deux sens : exportations vers Irin, importations de fer et d’outils.`);
}
// Lot R2b : d'où viennent les achats des commerçants, par bien : la Société nationale, ou le stock des producteurs dans un entrepôt de distribution,
// polyvalent ou dédié au bien. Un bien dont les producteurs ont du stock mais qu'aucun tel entrepôt n'offre n'atteint pas le marché.
function supplySourcesHtml() {
  const goods = [...new Set(Object.values(MERCHANTS.specialties).flat())].filter(g => GOODS[g]);
  let html = '<h3>Approvisionnement des commerçants, par bien</h3>';
  html += '<table class="grid"><tr><th>Bien</th><th>Stock de la ' + DISTRIBUTION.name + '</th><th>Invendus des producteurs</th><th>Offerts en entrepôt</th><th>Entrepôts qui en ont</th><th>Ce qui se passe</th></tr>';
  let blocked = false;
  for (const g of goods) {
    const snd = Math.max(0, state.snd.stock[g] || 0), owned = sellersOf(g).reduce((t, e) => t + Math.max(0, e.unsold[g] || 0), 0);
    const offer = producerOffer(g), whs = state.depots.filter(d => !d.mobile && (d.stock[g] || 0) > 0.01).length, u = GOODS[g].unit;
    let what = '';
    if (owned > 0.01 && offer <= 0.01) { blocked = true; what = `<span class="warn">les invendus des producteurs n’atteignent pas le marché : aucun entrepôt de distribution, polyvalent ou dédié ne les offre</span>`; }
    else if (owned > 0.01) what = 'la centrale de ville achète ce stock à la bourse, pour les commerçants';
    else if (snd > 0.01) what = 'la centrale de ville l’achète à la Société, à la bourse';
    else what = importableGood(g) ? 'rien en stock : la centrale de ville demande à la bourse, la Société importe' : 'rien en stock, et ce bien ne s’importe pas';
    html += `<tr><td>${GOODS[g].name}</td><td>${fmt(snd)} ${u}</td><td>${fmt(owned)} ${u}</td><td class="${owned > 0.01 && offer <= 0.01 ? 'warn' : ''}">${fmt(offer)} ${u}</td><td>${fmt(whs)}</td><td><small>${what}</small></td></tr>`;
  }
  html += '</table>';
  return html + note(`Un commerçant n’achète plus aux producteurs ni à la Société : il passe ses ordres à la centrale d’achat de sa ville, qui achète à la bourse. Un entrepôt de collecte ne vend pas aux commerçants, ni le stock resté sur un site. La ${DISTRIBUTION.name} garde son circuit.`)
    + (blocked ? `<p>${goBtn('Régler les vocations des entrepôts', 'transport', 'Entrepôts', 'Entrepôts')}</p>` : '');
}
// Marchés et commerçants : le tableau des capacités (boutiques et dépôts occupés, libres, files), puis chaque commerçant avec sa zone, sa caisse, son stock, sa marge, ses prix
function merchantsHtml() {
  let html = '<h3>Marchés</h3>';
  const ms = Object.values(state.markets || {});
  if (!ms.length) return html + note('Aucun marché.');
  html += '<table class="grid"><tr><th>Marché</th><th>Boutiques (5 t) : occupées / places</th><th>Dépôts (50 t) : occupés / places</th><th>Commerçants</th><th>Files d’attente</th><th>Demande non servie (mois)</th><th>Comptoir de dépannage</th></tr>';
  const queueText = q => q.length ? q.map(c => `${c.name} (${MERCHANTS.specialtyNames[c.specialty]})`).join(', ') : '—';
  for (const m of ms) {
    const us = placesUsedShops(m), ud = placesUsedDepots(m), sq = m.shopQueue || [], dq = m.depotQueue || [];
    html += `<tr><td>${marketName(m)}</td><td class="${sq.length && us >= (m.shops || 0) ? 'warn' : ''}">${fmt(us)} / ${fmt(m.shops || 0)} <small>(${fmt(Math.max(0, (m.shops || 0) - us))} libres)</small></td>`
      + `<td class="${dq.length && ud >= (m.depots || 0) ? 'warn' : ''}">${fmt(ud)} / ${fmt(m.depots || 0)} <small>(${fmt(Math.max(0, (m.depots || 0) - ud))} libres)</small></td><td>${fmtP(merchantsAt(m).length)}</td>`
      + `<td><small>Boutiques : ${queueText(sq)}<br>Dépôts : ${queueText(dq)}</small></td>`
      + `<td class="${m.unservedMonth > MERCHANTS.entryUnservedMonth ? 'warn' : ''}">${fmt(m.unservedMonth || 0)}</td><td>${merchantsAt(m).length ? '—' : '<span class="warn">personne ne vend</span>'}</td></tr>`;
  }
  html += '</table>' + note(`Deux zones au marché : les boutiques (5 t) pour les vivres et les biens de consommation, les dépôts (50 t) pour les matériaux (bois, calcaire, briques, argile, outils), chacune avec sa file de candidats. Places louées ${fmt(MARKET.placeRentWeek)} par semaine au district. Un candidat prend d’abord sa licence de commerçant (le droit d’avoir sa place de marché : droit d’entrée), puis se présente quand la demande non servie d’un marché dépasse ${fmt(MERCHANTS.entryUnservedMonth)} par mois (droit d’entrée ${fmt(MERCHANTS.license)}, capital ${fmt(MERCHANTS.startCapital)} en boutique, ${fmt(MERCHANTS.depotCapital)} au dépôt). Places libres : d’abord les commerçants installés, saturés, solvables et à jour dans leur zone (le plus ancien d’abord, une par semaine, ${fmt(MARKET.maxShare * 100)} % du marché au plus), puis les files. Une extension de marché (Chantiers) ajoute 10 boutiques ou 2 dépôts. Les échanges de chaque marché sont à la page « Échanges par marché ».`);
  html += supplySourcesHtml();
  html += '<h3>Commerçants</h3>';
  const xs = state.merchants || [];
  if (!xs.length) return html + note('Aucun commerçant.');
  html += '<table class="grid"><tr><th>Commerçant</th><th>Spécialité</th><th>Places</th><th>Caisse</th><th>Stock</th><th>Épargne</th><th>Marge</th><th>Prix</th><th>Ventes / sem.</th><th>Mois de pertes</th></tr>';
  for (const x of [...xs].sort((a, b) => merchantWealth(b) - merchantWealth(a))) {
    const prices = Object.entries(x.price).filter(([g]) => MERCHANTS.specialties[x.specialty].includes(g)).map(([g, p]) => `${GOODS[g].name.toLowerCase()} ${fmt(p)} / ${GOODS[g].unit.replace(/s$/, '')}`).join(' · ');
    const grace = state.day - x.since < MERCHANTS.graceMonths * 30.44;
    html += `<tr><td>${x.name}<br><small>${marketName(state.markets[x.market])}, depuis le ${shortDate(x.since)}${grace ? ' · <span class="warn">en grâce</span>' : ''}</small></td><td>${MERCHANTS.specialtyNames[x.specialty]}<br><small>zone des ${merchantZone(x) === 'depots' ? 'dépôts' : 'boutiques'}</small></td><td>${x.shops ? `${fmt(x.shops)} boutique${x.shops > 1 ? 's' : ''}` : ''}${x.shops && x.depots ? ', ' : ''}${x.depots ? `${fmt(x.depots)} dépôt${x.depots > 1 ? 's' : ''}` : ''}${x.unpaid ? ` <span class="warn">${fmt(x.unpaid)} sem. impayées</span>` : ''}</td>`
      + `<td class="${x.cash < 100 ? 'warn' : ''}">${fmt(x.cash)}</td><td>${fmt(merchantStockValue(x))}<br><small>${fmt(merchantStockT(x))} / ${fmt(merchantCapT(x))} t</small></td><td>${fmt(x.savings || 0)}</td><td>${fmt(x.margin * 100)} %</td><td><small>${prices || '—'}</small></td><td>${fmt(x.lastSalesWeek || 0)}</td><td class="${(x.lossMonths || 0) >= 3 ? 'warn' : ''}">${fmt(x.lossMonths || 0)} / ${fmt(MERCHANTS.lossMonths)}</td></tr>`;
  }
  html += '</table>' + note(`Chaque semaine, un commerçant paie sa place, ses vendeurs, se réassortit (auprès de la centrale d’achat de sa ville, au coût rendu plus 2 %, dans la limite de sa caisse ; il n’importe jamais : la Société importe), paie le transport jusqu’au marché, garde le reste en épargne, puis fixe son prix (coût et transport, plus sa marge, qui monte quand le stock part trop vite et baisse quand il en reste). Les ménages achètent chez le moins cher d’abord ; les ménages et les sociétés privées achètent leurs matériaux chez les marchands de matériaux. Aucune sortie pendant les ${fmt(MERCHANTS.graceMonths)} premiers mois ; ensuite un commerçant sort après ${fmt(MERCHANTS.lossMonths)} mois de pertes d’affilée (sa marge du mois ne paie pas ses places, ses vendeurs et ce qu’il a pris pour vivre ; un mois de bénéfice remet le compte à zéro), si son patrimoine passe sous zéro (stock compté à ${fmt(MERCHANTS.exitBuyback * 100)} %) ou s’il ne vend rien pendant ${fmt(MERCHANTS.exitNoSalesWeeks)} semaines. Les négociants sont en pause.`);
  return html;
}
// Échanges par marché : pour chaque marché et chaque bien des quatre dernières semaines, la demande, les ventes, la demande non satisfaite, les recettes,
// et le réassort des commerçants (demandé, reçu, reçu de la centrale de ville, non obtenu)
function marketTradeHtml() {
  const ms = Object.values(state.markets || {});
  if (!ms.length) return '<h3>Échanges par marché</h3>' + note('Aucun marché.');
  let html = '<h3>Échanges par marché</h3>';
  const W = 4;
  const goodsOf = m => [...new Set([...(m.tradeHist || []).slice(0, W - 1), m.tradeWeek || {}].flatMap(w => Object.keys(w)).concat(merchantsAt(m).flatMap(x => MERCHANTS.specialties[x.specialty])))].filter(g => GOODS[g]);
  for (const m of ms) {
    html += `<h4>${marketName(m)}</h4>`;
    for (const zone of ['shops', 'depots']) {
      const goods = goodsOf(m).filter(g => (specialtyOf(g) === 'materials') === (zone === 'depots') && (merchantsAt(m).some(x => MERCHANTS.specialties[x.specialty].includes(g) && merchantZone(x) === zone) || marketPeriod(m, g, 'demand', W) > 0));
      const used = zone === 'depots' ? placesUsedDepots(m) : placesUsedShops(m), total = zone === 'depots' ? (m.depots || 0) : (m.shops || 0), q = (zone === 'depots' ? m.depotQueue : m.shopQueue) || [];
      html += `<p><b>${zone === 'depots' ? 'Dépôts (matériaux)' : 'Boutiques (vivres, biens de consommation)'}</b> : ${fmt(used)} occupé${used > 1 ? 's' : ''} sur ${fmt(total)}, ${fmt(Math.max(0, total - used))} libre${total - used > 1 ? 's' : ''}, ${fmt(q.length)} candidat${q.length > 1 ? 's' : ''} en file.</p>`;
      if (!goods.length) { html += note('Aucun échange.'); continue; }
      html += '<table class="grid"><tr><th>Bien</th><th>Demande</th><th>Ventes</th><th>Non satisfaite</th><th>Recettes</th><th>Stock des commerçants</th><th>Couverture</th><th>Ordres à la centrale</th><th>Reçu</th><th>Non obtenu</th></tr>';
      for (const g of goods) {
        const dem = marketPeriod(m, g, 'demand', W), sold = marketPeriod(m, g, 'sold', W), unmet = marketPeriod(m, g, 'unmet', W), rev = marketPeriod(m, g, 'revenue', W);
        const stock = merchantsAt(m).reduce((t, x) => t + Math.max(0, x.stock[g] || 0), 0), weekly = sold / W;
        const cover = weekly > 1e-9 ? stock / weekly : null;
        const u = GOODS[g].unit;
        html += `<tr><td>${GOODS[g].name}</td><td>${fmt(dem)} ${u}</td><td>${fmt(sold)} ${u}</td><td class="${unmet > 1e-6 ? 'warn' : ''}">${fmt(unmet)} ${u}</td><td>${fmt(rev)}</td><td>${fmt(stock)} ${u}</td><td>${cover === null ? '—' : fmt(cover) + ' sem.'}</td>`
          + `<td>${fmt(marketSupplyPeriod(m, g, 'requested', W))}</td><td>${fmt(marketSupplyPeriod(m, g, 'delivered', W))}</td><td class="${marketSupplyPeriod(m, g, 'unfilled', W) > 1e-6 ? 'warn' : ''}">${fmt(marketSupplyPeriod(m, g, 'unfilled', W))}</td></tr>`;
      }
      html += '</table>';
    }
  }
  return html + note(`Quatre dernières semaines, en unités du bien. Demande : ce que les ménages et les sociétés privées ont voulu acheter chez les marchands (une demande bloquée faute de stock compte) ; ventes : ce que les marchands ont vendu ; recettes : en monnaie. Ordres : ce que les commerçants ont demandé à la centrale d’achat de leur ville (qui achète à la bourse), ce qu’ils ont reçu et ce qu’ils n’ont pas obtenu (Bourse › centrales de ville). Un lot de boutiques et de dépôts qui manque se règle par une extension de marché (Chantiers).`);
}
// Veille économique : toutes les entreprises publiques sur une page ; les leviers sur la ligne de chaque site
// Résumé de la Veille économique : le portefeuille de l'État en un coup d'œil
function holdingsSummary() {
  const ents = Object.keys(state.enterprises).map(t => state.enterprises[t]);
  const sites = state.facilities.filter(f => !f.firm && !f.ruin).length;
  const cash = ents.reduce((t, e) => t + e.cash, 0) + state.snd.cash + (state.snt ? state.snt.cash : 0);
  const adv = ents.reduce((t, e) => t + (e.advance || 0), 0) + (state.snd.advance || 0) + (state.snt ? state.snt.advance || 0 : 0);
  const div = ents.reduce((t, e) => t + (e.dividends || 0), 0) + (state.snd.dividends || 0) + (state.snt ? state.snt.dividends || 0 : 0);
  return kpis([
    ['Entreprises publiques', fmt(ents.filter(e => e.cash || e.dividends).length + 1 + (state.snt ? 1 : 0))],
    ['Sites en régie', fmt(sites)],
    ['Trésorerie des entreprises', fmt(cash), cash < 0 ? 'neg' : ''],
    ['Avances du Trésor', fmt(adv), adv > 0 ? 'neg' : ''],
    ['Dividendes versés', fmt(div)],
    ['Dividende', fmt(state.dividendRate * 100) + ' %'],
    ['Friches', fmt(friches().length), friches().length ? 'neg' : ''],
  ]);
}
function holdingsHtml() {
  const m = WEEKS_PER_MONTH;
  let html = '<h3>Entreprises publiques</h3>';
  html += '<table class="grid"><tr><th>Entreprise</th><th>Sites · ouvriers</th><th>Production / mois</th><th>Ventes / mois</th><th>Marge / mois</th><th>Stock invendu</th><th>Trésorerie</th><th>Caisse ce mois</th><th>Avance du Trésor</th><th>Dividendes versés</th></tr>';
  const cash = (key, name, e) => {
    const month = Object.values(((e.ledger || {}).month) || {}).reduce((t, v) => t + v, 0);
    return `<td class="${e.cash < 0 ? 'warn' : ''}">${fmt(e.cash)}</td><td class="${month < 0 ? 'warn' : ''}">${fmtSigned(month)}</td>`
      + `<td class="${e.advance > 0 ? 'warn' : ''}">${fmt(e.advance || 0)}</td><td>${fmt(e.dividends || 0)}</td>`;
  };
  const link = (key, name) => `<a href="#" data-action="open-enterprise" data-type="${key}"><b>${name}</b></a>`;
  const snd = state.snd;
  html += `<tr><td>${link('snd', DISTRIBUTION.name)}<br><small>importe, stocke, revend</small></td><td>—</td><td>—</td><td>${fmt(snd.week.sales * m)}</td><td class="${snd.week.sales < snd.week.cogs ? 'warn' : ''}">${fmtSigned((snd.week.sales - snd.week.cogs) * m)}</td><td>—</td>${cash('snd', DISTRIBUTION.name, snd)}</tr>`;
  if (state.snt) { const T = state.snt, L = T.lastWeek || { revenue: 0, wages: 0 };
    html += `<tr><td>${link('snt', NATIONAL_TRANSPORT.name)}<br><small>${fmt(totalCarts())} charrettes</small></td><td>—</td><td>—</td><td>${fmt(L.revenue * m)}</td><td class="${L.revenue < L.wages ? 'warn' : ''}">${fmtSigned((L.revenue - L.wages) * m)}</td><td>—</td>${cash('snt', NATIONAL_TRANSPORT.name, T)}</tr>`; }
  for (const t of Object.keys(ENTERPRISES).filter(k => state.enterprises[k])) {
    const e = enterpriseAccounts(t), w = e.week, mg = margin(w);
    if (!e.sites.length && !e.ent.cash && !e.ent.dividends) continue;
    html += `<tr><td>${link(t, ENTERPRISES[t].name)}</td><td>${fmt(e.sites.length)} · ${fmtP(e.workers.N)} N${e.workers.Q ? ' ' + fmtP(e.workers.Q) + ' Q' : ''}</td>`
      + `<td>${cargo(FACILITIES[t].output, w.output * m)}</td><td>${fmt(w.sales * m)}</td>`
      + `<td class="${mg < 0 ? 'warn' : ''}">${fmtSigned(mg * m)}<br><small>cumul ${fmtSigned(margin(e.cum))}</small></td>`
      + `<td>${cargo(FACILITIES[t].output, e.unsold)}<br><small>${fmt(e.unsoldValue)}</small></td>${cash(t, ENTERPRISES[t].name, e.ent)}</tr>`;
  }
  // Les autorités portuaires (une entreprise publique par port) : droits encaissés, dockers remboursés, résultat du dernier mois complet
  for (const P of allPorts()) {
    const d = depotById(P.depotId), a = centralState().accts['port:' + P.depotId] || { cash: 0, advance: 0 }, last = portPlLast(a);
    const res = (last.dues || 0) + (last.holdFees || 0) + (last.liquidations || 0) - (last.dockers || 0);
    html += `<tr><td>${link('port:' + P.depotId, 'Autorité portuaire de ' + d.name)}<br><small>quais, droits de port</small></td><td>${fmt(portQuays(P))} quai${portQuays(P) > 1 ? 's' : ''}</td>`
      + `<td>${fmt((P.lastUnloadedT || 0) * m)} t déchargées</td><td>${fmt((last.dues || 0) + (last.holdFees || 0) + (last.liquidations || 0))}</td><td class="${res < 0 ? 'warn' : ''}">${fmtSigned(res)}</td><td>—</td>`
      + `<td class="${a.cash < 0 ? 'warn' : ''}">${fmt(a.cash)}</td><td>—</td><td class="${a.advance > 0 ? 'warn' : ''}">${fmt(a.advance || 0)}</td><td>${fmt(portPlSum(a, 'reversed'))} <small>reversés</small></td></tr>`;
  }
  html += '</table>';
  return html + note('Montants par mois, d’après la semaine écoulée. Seules les ventes encaissées sont un revenu (à l’État quand ses chantiers prennent le stock, aux commerçants, à l’export) ; le stock invendu reste à l’entreprise. « Caisse ce mois » : la variation de sa trésorerie depuis le début du mois. Cliquez une entreprise pour sa fiche : comptes détaillés (salaires, intrants, transport, usure), journal de caisse et leviers (effectifs, agrandissement, modernisation). Le dividende et la réserve se règlent à la page « Politique du capital ».');
}
const LEDGER_LABELS = {
  between: 'Décisions du joueur (recapitalisation, licences…)', logistics: 'Importations et approvisionnement des dépôts', merchantsWeek: 'Ventes aux commerçants (et rachats de stocks)',
  households: 'Ventes aux ménages', housingWeek: 'Bois du logement et abris du quai', workSites: 'Ventes aux chantiers de l’État et camps',
  produce: 'Production : salaires, intrants, charroi, outils', transportGoods: 'Charroi facturé', transportWeek: 'Charretiers, charrettes achetées',
  unloadPort: 'Droits de quai', bourseWeek: 'Bourse de district (avances aux entreprises publiques et aux centrales)', centralesWeek: 'Centrales de la bourse (livraisons, remboursements)', treasuryAdvances: 'Avances du Trésor (reçues ou remboursées)', payDividends: 'Dividendes au Trésor (acomptes trimestriels, solde en décembre)',
  payAndCollect: 'Paiements du Trésor', settleStateUse: 'Rapprochement des stocks', researchWeek: 'Modernisation (recherche)',
};
// Les deux robinets du Trésor pour une entreprise : branché ou débranché, d'un clic (8 décembre 2026)
const entLinkButtons = t => ['opex', 'capex'].map(k => button('ent-link', `${k === 'opex' ? 'Exploitation' : 'Agrandissements'} : ${entLinked(t, k) ? 'branché' : 'débranché'}`,
  `data-type="${t}" data-kind="${k}" class="small" title="${k === 'opex' ? 'Subventions de perte et avances de paie du Trésor' : 'Apports du Trésor quand sa caisse ne suffit pas pour s’agrandir'}"`)).join(' ');
// Compte de résultat (7 décembre 2026) : produits (+) et charges (−) par nature, mois par mois ; « = » : sous-total
const PL_LINES = {
  ent: [['sales', 'Ventes encaissées', 1], ['stockVar', 'Variation du stock invendu (au coût)', 1], ['=', 'Production de la période'], ['wages', 'Salaires du travail', -1],
    ['idle', 'Salaires sans travail', -1], ['inputs', 'Intrants', -1], ['transport', 'Charroi', -1], ['wear', 'Usure des outils', -1], ['=', 'Excédent brut d’exploitation'],
    ['amort', 'Amortissement des sites', -1], ['=', 'Résultat']],
  snd: [['sales', 'Ventes', 1], ['cogs', 'Coût des marchandises vendues', -1], ['=', 'Marge commerciale'], ['quay', 'Déchargement', -1], ['demurrage', 'Surestaries', -1],
    ['transport', 'Charroi', -1], ['cabotage', 'Cabotage', -1], ['lost', 'Stock sorti sans paiement', -1], ['=', 'Résultat']],
  snt: [['sales', 'Charroi facturé', 1], ['wages', 'Charretiers', -1], ['feed', 'Ration des bœufs', -1], ['=', 'Résultat']],
  port: [['dues', 'Droits de déchargement', 1], ['holdFees', 'Droits d’attente', 1], ['liquidations', 'Marchandises saisies et vendues', 1], ['dockers', 'Dockers (remboursés au Trésor)', -1], ['=', 'Résultat']],
};
const PL_BELOW = [['recap', 'Recapitalisation par le Trésor', 1], ['capex', 'Investissements (chantiers sur sa caisse)'], ['dividends', 'Dividendes versés au Trésor'], ['reversed', 'Excédent reversé au Trésor']];
function plHtml(e, kind) {
  const P = e.pl || { month: {}, hist: [] };
  const now = { label: 'Mois en cours', ...P.month, cash: e.cash };
  if (kind === 'ent') { const sv = plStockValue(e); now.stockVar = sv - (P.stockStart ?? sv); }
  const cols = [now, ...(P.hist || []).slice(0, 3)];
  const cell = (v, strong) => `<td class="${v < -0.5 ? 'warn' : ''}">${strong ? '<b>' : ''}${Math.abs(v) < 0.5 ? '—' : fmtSigned(v)}${strong ? '</b>' : ''}</td>`;
  let html = '<h3>Compte de résultat</h3><table class="grid"><tr><th></th>' + cols.map(c => `<th>${c.label}</th>`).join('') + '</tr>';
  const run = cols.map(() => 0);
  for (const [k, name, sign] of PL_LINES[kind]) {
    if (k === '=') { html += `<tr><td><b>${name}</b></td>` + run.map(v => cell(v, true)).join('') + '</tr>'; continue; }
    const vals = cols.map(c => (c[k] || 0) * sign);
    vals.forEach((v, i) => { run[i] += v; });
    if (vals.some(v => Math.abs(v) >= 0.5)) html += `<tr><td>${name}</td>` + vals.map(v => cell(v)).join('') + '</tr>';
  }
  const below = PL_BELOW.filter(([k]) => cols.some(c => Math.abs(c[k] || 0) >= 0.5));
  for (const [k, name, sign = -1] of below) html += `<tr><td><small>${name}</small></td>` + cols.map(c => cell(sign * (c[k] || 0))).join('') + '</tr>';
  html += '<tr><td>Caisse en fin de mois</td>' + cols.map((c, i) => `<td>${fmt(c.cash || 0)}${i === 0 ? ' <small>(aujourd’hui)</small>' : ''}</td>`).join('') + '</tr></table>';
  if (!(P.hist || []).length && !Object.keys(P.month).length) html += note('Le compte se remplit semaine après semaine.');
  return html;
}
// Coût de revient d'une unité, poste par poste, sur les 8 dernières semaines de tous les sites de l'entreprise
function entUnitCostHtml(type) {
  const g = FACILITIES[type].output, S = publicSites(type).filter(f => !f.ruin).map(siteCostSummary).filter(Boolean);
  const out = S.reduce((t, s) => t + s.out, 0);
  let html = `<h3>Coût de revient ${ofGood(g)}</h3>`;
  if (out < 1e-6) return html + note('Pas encore de production relevée.');
  const parts = [['wages', 'Salaires du travail'], ['idle', 'Salaires sans travail'], ['inputs', 'Intrants'], ['transport', 'Charroi'], ['wear', 'Usure des outils'], ['amort', 'Amortissement']]
    .map(([k, n]) => [n, S.reduce((t, s) => t + (s.cost[k] || 0), 0) / out]);
  const unit = parts.reduce((t, [, v]) => t + v, 0), p = marketPrice(g);
  html += `<table class="grid"><tr><th>Poste</th><th>Par ${GOODS[g].unit === 't' ? 'tonne' : GOODS[g].unit.replace(/s$/, '')}</th><th>Part</th></tr>`;
  for (const [n, v] of parts) if (v >= 0.005) html += `<tr><td>${n}</td><td>${fmt(v)}</td><td>${fmt(unit > 0 ? v / unit * 100 : 0)} %</td></tr>`;
  html += `<tr><td><b>Coût complet</b></td><td><b>${fmt(unit)}</b></td><td>100 %</td></tr>`;
  html += `<tr><td>Prix du marché</td><td>${fmt(p)}</td><td></td></tr><tr><td><b>Marge par unité</b></td><td class="${p < unit ? 'warn' : ''}"><b>${fmtSigned(p - unit)}</b></td><td></td></tr></table>`;
  return html + note(`${fmt(S.length)} site${S.length > 1 ? 's' : ''}, ${cargo(g, out)} produits sur les dernières semaines relevées.`);
}
// Le journal de caisse, replié : le détail technique, étape par étape
const ledgerFold = e => `<details><summary>Journal de caisse (détail par étape de la semaine)</summary>${ledgerHtml(e)}</details>`;
function ledgerHtml(e) {
  const L = e.ledger || { month: {}, hist: [] };
  const cols = [{ label: 'Mois en cours', flows: L.month, detail: L.detail || {} }, ...(L.hist || []).slice(0, 3)];
  const steps = [...new Set(cols.flatMap(c => Object.keys(c.flows)))];
  if (!steps.length) return '<h3>Journal de caisse</h3>' + note('Rien encore : le journal se remplit semaine après semaine.');
  let html = '<h3>Journal de caisse</h3><table class="grid"><tr><th>Où va l’argent</th>' + cols.map(c => `<th>${c.label}</th>`).join('') + '</tr>';
  for (const s of steps.sort((a, b) => (cols[1] ? (cols[1].flows[a] || 0) : (cols[0].flows[a] || 0)) - (cols[1] ? (cols[1].flows[b] || 0) : (cols[0].flows[b] || 0))))
    html += `<tr><td>${LEDGER_LABELS[s] || AUDIT_STEPS[s] || s}</td>` + cols.map(c => { const v = c.flows[s] || 0; return `<td class="${v < -0.5 ? 'warn' : ''}">${Math.abs(v) < 0.5 ? '—' : fmtSigned(v)}</td>`; }).join('') + '</tr>';
  html += '<tr><td><b>Variation de la caisse</b></td>' + cols.map(c => `<td><b>${fmtSigned(Object.values(c.flows).reduce((t, v) => t + v, 0))}</b></td>`).join('') + '</tr>';
  html += '<tr><td>Caisse en fin de mois</td><td>' + fmt(e.cash) + ' <small>(aujourd’hui)</small></td>' + cols.slice(1).map(c => `<td>${fmt(c.cash)}</td>`).join('') + '</tr>';
  const details = [...new Set(cols.flatMap(c => Object.keys(c.detail || {})))].filter(k => !/^Importations prévues/.test(k));
  if (details.length) {
    html += `<tr><td colspan="${cols.length + 1}"><b>Détail des opérations</b></td></tr>`;
    for (const k of details) html += `<tr><td>${k}</td>` + cols.map(c => { const v = (c.detail || {})[k] || 0; return `<td class="${/sans paiement/.test(k) && v < -0.5 ? 'warn' : ''}">${Math.abs(v) < 0.5 ? '—' : fmtSigned(v)}</td>`; }).join('') + '</tr>';
  }
  return html + '</table>' + note('Chaque ligne est l’écart de la caisse pendant une étape de la semaine : rien ne peut s’y glisser sans être compté. Une caisse qui baisse n’est pas forcément une perte : l’argent peut être devenu du stock ou une cargaison en mer.');
}
// Fiche de la Société nationale de distribution : avoir (caisse, stock, mer), prévision de la demande, journal de caisse
function sndSheetHtml() {
  const snd = state.snd, sea = state.ships.filter(s => s.owner === 'snd' && s.status !== 'done').reduce((t, s) => t + s.qty * (s.unitCost || marketPrice(s.good)), 0), stock = sndStockValue();
  let html = `<div class="bureau-head">${button('open-bureau', '← Veille économique', 'data-id="holdings"')}<h2>${DISTRIBUTION.name}</h2><span class="sub">Entreprise publique · importe ce que le pays demande, détient les stocks et les revend</span>${button('close', '✕', 'class="close" title="Fermer"')}</div><div class="bureau-body">`;
  html += kpis([
    ['Caisse', fmt(snd.cash), snd.cash < 1000 ? 'neg' : ''], ['Stock (au coût)', fmt(stock)], ['En mer', fmt(sea)], ['Avoir total', fmt(snd.cash + stock + sea)],
    ['Capital apporté', fmt(snd.capital + (snd.recapitalized || 0) * 0)], ['Avance du Trésor', fmt(snd.advance || 0), snd.advance > 0 ? 'neg' : ''], ['Dividendes versés', fmt(snd.dividends)],
  ]);
  { const N = sndCapitalNeed(); html += `<p>Chef : ${leaderText(snd.leader)}. ${N ? recapitalizeButton(N.amount) + ' ' : ''}${button('recapitalize', `Recapitaliser (+${fmt(DISTRIBUTION.recapital)} du Trésor)`)}</p>`; }
  html += note(`Avoir = caisse + stock + cargaisons en mer. S’il monte, la Société gagne de l’argent même quand sa caisse baisse : elle a acheté du stock. Elle revend au coût rendu plus ${fmt(DISTRIBUTION.margin * 100)} % et verse au Trésor le dividende sur sa marge.`);
  const rules = Object.entries(snd.rules || {}).filter(([, R]) => R.rule).sort((x, y) => (y[1].rule === 'flux') - (x[1].rule === 'flux') || (((state.spread || {})[y[0]] || {}).demandMonth || 0) - (((state.spread || {})[x[0]] || {}).demandMonth || 0));
  html += '<h3>Pourquoi elle importe, ou non</h3>';
  html += rules.length ? '<table class="grid"><tr><th>Bien</th><th>Cas</th><th>Ce que dit la bourse</th><th>En stock</th><th>En mer</th><th>Visé</th><th>Cette semaine</th></tr>'
    + rules.map(([g, R]) => {
      const sp = R.rule === 'spread'
        ? `spread ${R.spread === null || R.spread === undefined ? '—' : fmtSigned(R.spread * 100) || '0'} % (seuil ${fmt(R.thr * 100)} %), au-dessus depuis ${fmt(R.weeks)} sem.${reserveState().goods[g] && reserveState().goods[g].qty > 0.5 ? ` <small>réserve : ${qtyLabel(g, reserveState().goods[g].qty)}</small>` : ''}`
        : `demande moyenne de 3 mois : ${qtyLabel(g, R.monthly || 0)} par mois`;
      const aim = R.target ? (R.rule === 'spread' ? `${qtyLabel(g, R.target)} <small>(manque d’un mois et trajet de ${fmt(R.lead)} sem.)</small>` : `${qtyLabel(g, R.target)} <small>(délai ${R.measured ? 'mesuré' : 'prévu'} de ${fmt(R.delay)} sem. et un mois)</small>`) : '—';
      const act = R.ordered ? `commande ${qtyLabel(g, R.ordered)}` : R.blocked ? `<span class="warn">${R.blocked}</span>` : `<small>${R.why || '—'}</small>`;
      return `<tr><td>${GOODS[g].name}</td><td>${R.rule === 'spread' ? 'produit dans le pays' : 'personne ne le produit'}</td><td>${sp}</td><td>${qtyLabel(g, R.stock || 0)}</td><td>${qtyLabel(g, R.sea || 0)}</td><td>${aim}</td><td>${act}</td></tr>`;
    }).join('') + '</table>'
    : note('Rien à la bourse pour l’instant : elle n’a aucune raison d’importer.');
  html += note(`Elle n’importe plus sur ses ventes. Un bien produit dans le pays : elle n’importe que le manque de la bourse (volume demandé moins volume offert, ramené au volume demandé : le spread), quand il dépasse ${fmt(SPREAD.threshold * 100)} % (${fmt(SPREAD.foodThreshold * 100)} % pour les vivres) depuis ${fmt(SPREAD.importAfterWeeks)} semaines de suite et que la réserve de ce bien est vide ou n’existe pas ; elle commande alors le manque d’un mois et la durée du trajet. Un bien que personne ne produit (les outils) : un flux régulier, le quart de l’écart chaque semaine entre son stock visé (la demande moyenne de la bourse sur 3 mois, pour le délai de ses dernières livraisons plus un mois) et ce qu’elle a, stock et en mer ; la première fois, elle attend un mois pour voir les offres de la bourse. La demande de la bourse compte celle des commerçants.`);
  const rows = Object.entries(snd.stock).filter(([, q]) => q > 0.01).map(([g, q]) => [g, q, q * (snd.avg[g] || marketPrice(g)), weeklyUse(g)]).sort((a, b) => b[2] - a[2]);
  html += '<h3>Stocks</h3>' + (rows.length ? '<table class="grid"><tr><th>Bien</th><th>Quantité</th><th>Valeur (au coût)</th><th>Couverture</th></tr>' + rows.map(([g, q, v, u]) => `<tr><td>${GOODS[g].name}</td><td>${qtyLabel(g, q)}</td><td>${fmt(v)}</td><td>${u > 0 ? fmt(q / u) + ' sem.' : '<span class="warn">rien ne se vend</span>'}${(snd.clearance || {})[g] ? ` <span class="stamp amber">Soldé −${fmt(snd.clearance[g] * 100)} %</span>` : ''}</td></tr>`).join('') + '</table>' + note(`Un stock qui dort (plus de ${fmt(DISTRIBUTION.clearanceWeeks)} semaines de ventes) est soldé : vendu ${fmt(DISTRIBUTION.clearanceDiscount * 100)} % moins cher, pour libérer la caisse.`) : note('Aucun stock.'));
  html += plHtml(snd, 'snd') + ledgerFold(snd);
  return html + '</div>';
}
// Autorité portuaire : le dernier mois complet de son compte de résultat (sinon le mois en cours), et un cumul sur l'historique gardé
const portPlLast = a => (a.pl && a.pl.hist && a.pl.hist[0]) || (a.pl && a.pl.month) || {};
const portPlSum = (a, k) => a.pl ? [a.pl.month, ...(a.pl.hist || [])].reduce((t, x) => t + (x[k] || 0), 0) : 0;
// Fiche d'une autorité portuaire : une entreprise publique par port (personne morale, caisse, compte de résultat, croissance de ses quais)
function portAuthSheetHtml(depotId) {
  const P = allPorts().find(x => x.depotId === depotId), d = depotById(depotId);
  if (!P || !d) return `<div class="bureau-head">${button('open-bureau', '← Veille économique', 'data-id="holdings"')}<h2>Port disparu</h2>${button('close', '✕', 'class="close" title="Fermer"')}</div>`;
  const a = centralState().accts['port:' + depotId] || { cash: 0, advance: 0 }, cost = portQuayCost(PORT_EXPAND.kind), use = P.quayUse || 0;
  let html = `<div class="bureau-head">${button('open-bureau', '← Veille économique', 'data-id="holdings"')}<h2>Autorité portuaire de ${d.name}</h2><span class="sub">Entreprise publique · ${fmt(portQuays(P))} quai${portQuays(P) > 1 ? 's' : ''} · ${cellName(d)}</span>${button('close', '✕', 'class="close" title="Fermer"')}</div><div class="bureau-body">`;
  html += kpis([
    ['Caisse', fmt(a.cash), a.cash < 0 ? 'neg' : ''], ['Avance du Trésor', fmt(a.advance || 0), a.advance > 0 ? 'neg' : ''],
    ['Quai utilisé', fmt(use * 100) + ' %', use >= PORT_EXPAND.growFill ? 'neg' : ''], ['Débit', fmt(quayCapacity(P)) + ' t / sem.'],
    ['Dockers', fmt(quayStaffWeek(P) * WEEKS_PER_MONTH) + ' / mois'], ['Droit de déchargement', fmt(quayFeePerT(P)) + ' / t'],
  ]);
  const lim = quayLimit(P), building = state.projects.some(p => ['port', 'jetty', 'wildQuay'].includes(p.type) && p.x === d.x && p.y === d.y && ['active', 'queued', 'planned'].includes(p.status));
  const grow = portQuays(P) >= lim ? 'la côte ne permet plus de quai'
    : building ? 'un quai est en chantier'
    : use >= PORT_EXPAND.growFill ? `quai saturé depuis ${fmt(P.fillWeeks || 0)} semaine${(P.fillWeeks || 0) > 1 ? 's' : ''} sur ${fmt(PORT_EXPAND.growWeeks)} ; ${a.cash >= cost ? 'la caisse couvre un quai' : `il manque ${fmt(cost - a.cash)} à la caisse`}`
    : `rien à bâtir : le quai tourne sous ${fmt(PORT_EXPAND.growFill * 100)} %`;
  html += `<p>Croissance : ${grow}. Un quai en bois coûte environ ${fmt(cost)}. ${button('open-sec', 'Le port aux Transports', 'data-id="transport" data-sec="Ports et navires"')}</p>`;
  html += plHtml(a, 'port');
  return html + '</div>';
}
// Fiche de la Société nationale de transport
function sntSheetHtml() {
  const T = state.snt;
  let html = `<div class="bureau-head">${button('open-bureau', '← Veille économique', 'data-id="holdings"')}<h2>${NATIONAL_TRANSPORT.name}</h2><span class="sub">Entreprise publique · charrettes, charretiers, charroi facturé</span>${button('close', '✕', 'class="close" title="Fermer"')}</div><div class="bureau-body">`;
  html += `<p>${button('recapitalize-ent', `Recapitaliser (+${fmt(ENT_RECAP)} du Trésor)`, 'data-type="snt"')} <small>caisse ${fmt(T.cash)}</small></p>`;
  html += typeof transportHtml === 'function' ? transportHtml() : '';
  html += plHtml(T, 'snt') + ledgerFold(T);
  return html + '</div>';
}
function holdingsFrichesHtml() {
  const list = friches();
  let html = '<h3>Friches à reprendre</h3>';
  if (!list.length) return html + note('Aucune friche : aucune société privée n’a fait faillite, ou les friches ont été reprises.');
  html += '<table class="grid"><tr><th>Friche</th><th>Case</th><th>Ruine dans</th><th></th><th></th></tr>';
  for (const f of list) html += `<tr><td>${FACILITIES[f.type].name} de ${f.ruin.firmName}</td><td>${cellName(f)}</td><td>${fmt(Math.max(0, FRICHE.decayMonths - (state.day - f.ruin.since) / 30.44))} mois</td>`
    + `<td>${button('friche-takeover', `Reprendre en régie (${fmt(takeoverPrice(f))})`, `data-id="${f.id}"`)}</td><td>${button('friche-demolish', `Démolir (${fmt(FRICHE.demolishCost)})`, `data-id="${f.id}"`)}</td></tr>`;
  return html + '</table>';
}
// Commerce : marchandises, réserves, importations et exportations automatiques, contrats, entrepôts
const stockGoods = () => Object.keys(GOODS).filter(g => !GOODS[g].fleet && !GOODS[g].migrants && !GOODS[g].well);
const nationalStock = g => warehouses().reduce((s, w) => s + (w.stock[g] || 0), 0);

// Niveau d'un entrepôt et bouton d'agrandissement (le port garde sa grande capacité)
function warehouseExpandCell(w) {
  const busy = state.projects.find(p => p.type === 'expand' && p.warehouseId === w.id && p.status === 'active');
  const g = warehouseGrowth(w), ext = g.kind === 'extension', cost = fmt(specCost(g.spec));
  const tip = `title="${ext ? `Le bâtiment est plein (${fmt(whBuildingSize(w))} niveaux) : une extension en ajoute ${fmt(BUILDING.extensionPlaces)}, pour la moitié du prix d’un entrepôt ; chaque niveau se paie ensuite à son prix.` : 'Un niveau à prix fixe, surtout en planches et en briques.'}"`;
  if (isPortDepot(w)) return busy ? `<small><a href="#" data-action="open-project" data-id="${busy.id}">docks : ${busy.extension ? 'extension' : 'agrandissement'} ${fmt(busy.progress * 100)} %</a></small>`
    : button('expand-warehouse', ext ? `Extension des docks, ${cost}` : `Agrandir les docks (+${fmt(WAREHOUSE.capacityT)} t), ${cost}`, `data-id="${w.id}" ${tip}`);
  const lvl = w.level || 1;
  if (busy) return `<small>niveau ${fmt(lvl)} · <a href="#" data-action="open-project" data-id="${busy.id}">${busy.extension ? 'extension' : 'agrandissement'} ${fmt(busy.progress * 100)} %</a></small>`;
  return `<small>niveau ${fmt(lvl)} sur ${fmt(whBuildingSize(w))}</small> ${button('expand-warehouse', ext ? `Extension (niveaux ${fmt(whBuildingSize(w) + 1)} à ${fmt(whBuildingSize(w) + BUILDING.extensionPlaces)}), ${cost}` : `Agrandir (${fmt((w.capacity || WAREHOUSE.capacityT) * (1 + WAREHOUSE_EXPAND.perLevel * lvl))} t), ${cost}`, `data-id="${w.id}" ${tip}`)}${demolishWarehouseBtn(w)}`;
}
// Démolir : un entrepôt (pas celui d'un port, qui se démolit avec son port), un quai ou un port tant qu'il en reste un autre
const demolishWarehouseBtn = w => isPortDepot(w) ? '' : ' ' + button('demolish-warehouse', `Démolir (${fmt(DEMOLITION.cost)})`, `data-id="${w.id}"`);
const demolishPortBtn = P => allPorts().length <= 1 ? '' : ' ' + button('demolish-port', `Démolir (${fmt(DEMOLITION.cost)})`, `data-id="${P.depotId}"`);
// Politique commerciale (Commerce) : une ligne par famille de produits qui s'importe, ses réglages, et pour chacun de ses biens
// de quoi décider (consommation, production, stock)
function tradePolicyHtml() {
  // Une liste fixe de familles (lignes groupées par famille) : jamais paginée
  const seen = hqBuilt('economy');
  let html = `<h3>Politique commerciale</h3><table class="grid fold"><tr><th>Famille</th><th>Régime</th><th>Plafond par mois (valeur)</th><th>Douane</th><th>Stock de sécurité (semaines)</th><th>Bien</th>${seen ? '<th>Couverture</th>' : ''}<th>État</th></tr>`;
  for (const f of Object.keys(TRADE_FAMILIES)) {
    const goods = famImports(f);
    if (!goods.length) continue; // huile et savon : rien ne s'importe
    const P = famPolicy(f), reg = P.regime || 'licence', span = goods.length > 1 ? ` rowspan="${goods.length}"` : '';
    const sel = `<select data-policy-regime="${f}">${Object.entries(TRADE_POLICY.regimes).map(([k, n]) => `<option value="${k}" ${k === reg ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
    const cap = reg === 'capped' ? `<input type="number" min="0" step="100" value="${Math.round(P.cap || 0)}" data-policy-cap="${f}" class="small"><br><small>importé ${fmt(famUsed(f))}, reste ${fmt(Math.max(0, (P.cap || 0) - famUsed(f)))}</small>`
      : `—${famUsed(f) ? `<br><small>importé ce mois : ${fmt(famUsed(f))}</small>` : ''}`;
    const duty = `<input type="number" min="0" max="${Math.round(customsMax() * 100)}" step="1" value="${P.duty == null ? '' : Math.round(P.duty * 100)}" placeholder="${Math.round(customsRate() * 100)}" data-policy-duty="${f}" class="small"> %`;
    const weeks = `<input type="number" min="0" max="${TRADE_POLICY.maxSafetyWeeks}" step="1" value="${P.safetyWeeks || 0}" data-policy-weeks="${f}" class="small">`;
    goods.forEach((g, i) => {
      const blocked = state.importBlocked && state.importBlocked[g];
      const safety = P.safetyWeeks ? `<br><small>sécurité : ${qtyLabel(g, P.safetyWeeks * weeklyUse(g))} au port</small>` : '';
      html += '<tr>' + (i ? '' : `<td${span}>${TRADE_FAMILIES[f].name}</td><td${span}>${sel}</td><td${span}>${cap}</td><td${span}>${duty}</td><td${span}>${weeks}</td>`)
        + `<td>${GOODS[g].name}</td>${seen ? `<td class="${stockCover(g) !== null && stockCover(g) < 2 ? 'warn' : ''}">${stockCoverText(g)}${safety}</td>` : ''}<td>${blocked ? `<small class="warn">${blocked}</small>` : ''}${seen ? '' : safety}</td></tr>`;
    });
  }
  return html + '</table>' + note(`Les réglages valent pour toute la famille. Sous licence : l’État importe pour ses chantiers, camps et réserves ; les entreprises et les commerçants demandent une licence, décidée selon la règle des licences. Libre : leurs licences sont accordées d’office. Plafonné : toutes les importations automatiques de la famille, État compris, tiennent dans une valeur par mois (au prix mondial). Fermé : plus aucune importation automatique, chantiers de l’État compris, qui attendent la production du pays. Les contrats d’achat signés et les commandes spéciales passent toujours. Douane vide : le taux général (${fmt(customsRate() * 100)} %), au plus ${fmt(customsMax() * 100)} % ; une douane plus haute relève aussi le plafond du prix intérieur. Le stock de sécurité garde au port d’arrivée tant de semaines de consommation du pays pour chaque bien de la famille, en plus des réserves des entrepôts. Couverture : le stock du pays en semaines de consommation (Économie, Bilan par bien ; il faut le siège de l’Économie).`);
}
// Ce que fait chaque vocation (vérifié dans whAccepts, takesOutput, outputDestination, merchantWarehouses et les sources des transports) :
// la vocation décide de ce qui ENTRE dans l'entrepôt, pas de qui peut y PRENDRE
const WAREHOUSE_VOCATION_HELP = {
  mixed: 'Garde le stock de la Société de distribution et les réserves que vous fixez. Les commerçants y achètent.',
  distrib: 'Garde les réserves que vous fixez, remplies par charrettes depuis le stock du pays. Les commerçants y achètent.',
  goods: 'Garde le stock et les réserves des seuls biens choisis, aucun autre. Les commerçants y achètent ces biens.',
};
const warehousePathNote = () => ('<p class="sub">' + 'Chaque entrepôt a un propriétaire, et lui seul y met et y prend : les entrepôts que vous bâtissez sont à la Société de distribution, sauf le premier de la capitale, qui est celui de la centrale d’achat public ; le port et le poste frontière ne sont que des zones de transit. La production d’un site reste sur le site (son stockage), jusqu’à ce qu’un contrat de la bourse l’emporte. '
  + 'La vocation décide de ce qui entre dans un entrepôt de la Société : chantiers, camps et ateliers (une scierie, un ranch) se servent par charrettes dans ses entrepôts, et les commerçants y achètent dans les polyvalents, de distribution et dédiés. '
  + 'Ce que les chantiers, camps et ateliers bâtis sur la case même de l’entrepôt attendent passe toujours. Un port reçoit tout ce qui arrive par mer, et ce qu’un contrat ou un accord fera partir.</p>');
// Les catégories du volet « Biens et réserves » : les familles de biens (politique commerciale), plus « Autres biens » pour les stockables qui n'en ont pas
function whCategories() {
  const sg = stockGoods(), used = new Set();
  const cats = Object.entries(TRADE_FAMILIES).map(([k, F]) => { const goods = F.goods.filter(g => sg.includes(g)); goods.forEach(g => used.add(g)); return { id: k, name: F.name, goods }; });
  const rest = sg.filter(g => !used.has(g));
  if (rest.length) cats.push({ id: 'other', name: 'Autres biens', goods: rest });
  return cats.filter(c => c.goods.length);
}
// Résumé d'un entrepôt : ses biens (dédié) et ses réserves, par exemple « dédié : calcaire, briques · réserves : calcaire 40 t »
function warehouseSummary(w) {
  const v = whVocationOf(w), parts = [whOwnerText(w)], short = (list, n = 4) => list.slice(0, n).join(', ') + (list.length > n ? ` et ${fmt(list.length - n)} autres` : '');
  if (!portAt(w) && v === 'goods') parts.push('dédié : ' + ((w.goods || []).length ? short(w.goods.map(g => GOODS[g].name.toLowerCase())) : 'aucun bien choisi'));
  {
    const res = Object.entries(w.reserve || {}).filter(([g, q]) => q > 0 && GOODS[g] && whAccepts(w, g, 'reserve')).map(([g, q]) => `${GOODS[g].name.toLowerCase()} ${fmt(q)} ${GOODS[g].unit}`);
    parts.push(res.length ? 'réserves : ' + short(res) : 'aucune réserve');
  }
  const tb = (state.transitBlocked || {})[w.id];
  if (tb) parts.push(`<span class="warn">${fmt(Object.keys(tb).length)} bien${Object.keys(tb).length > 1 ? 's' : ''} sans place : les entrepôts de la Société de distribution sont pleins (${Object.keys(tb).map(g => GOODS[g].name.toLowerCase()).slice(0, 3).join(', ')})</span>`);
  return `<small>${parts.join(' · ')}</small>`;
}
// Vocation d'un entrepôt : polyvalent, collecte, distribution, dédié ; un port n'en a pas
function warehouseVocationCell(w) {
  const P = portAt(w);
  if (P) return '<small>port</small>';
  if (whPrivate(w)) return `<small>${whOwnerText(w)}</small>`;
  const v = whVocationOf(w);
  return `<select data-wh-vocation="${w.id}">${Object.entries(WAREHOUSE_VOCATIONS).map(([k, n]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${n}</option>`).join('')}</select><br><small>${WAREHOUSE_VOCATION_HELP[v]}</small>`;
}
// Le volet « Biens et réserves » d'un entrepôt (ou du port d'arrivée, pour ses réserves) : une catégorie, puis ses biens
function warehouseCardHtml(id) {
  const w = depotById(id);
  if (!w || !w.warehouse) return '';
  const P = portAt(w), arrival = w.id === portDepot().id, v = whVocationOf(w);
  const pick = !P && v === 'goods', reserves = !whPrivate(w) && (arrival || !P);
  if (!pick && !reserves) return '';
  const cats = whCategories(), cat = cats.find(c => c.id === ui.whCat) || cats[0];
  const chosen = g => !pick || (w.goods || []).includes(g);
  const count = c => c.goods.filter(g => pick ? (w.goods || []).includes(g) : ((w.reserve || {})[g] || 0) > 0).length;
  let html = `<div class="card wide wh-card">${button('card-close', '✕', 'class="close" title="Fermer (Échap)"')}<div class="card-head"><b>Biens et réserves : ${w.name}</b> <small>(${cellName(w)}${P ? ', entrepôt du port d’arrivée' : ' · ' + WAREHOUSE_VOCATIONS[v].toLowerCase()})</small></div>`;
  html += `<p><small>${P ? 'La Société de distribution garde en réserve les quantités fixées ici, dans son entrepôt (au port tant qu’elle n’en a aucun) ; le port n’est qu’une zone de transit.' : WAREHOUSE_VOCATION_HELP[v]} ${pick ? 'Cochez les biens que l’entrepôt reçoit et garde' : ''}${pick && reserves ? ' ; puis' : ''}${reserves ? `${pick ? '' : ' Fixez'} la réserve minimale de chaque bien (la Société nationale la remplit)` : ''}.</small></p>`;
  html += `<div class="wh-cats">${cats.map(c => button('wh-cat', `${c.name}${count(c) ? ` (${fmt(count(c))})` : ''}`, `data-cat="${c.id}" class="${c === cat ? 'active' : ''}"`)).join(' ')}</div>`;
  html += `<table class="grid"><tr><th>Bien</th>${pick ? '<th>Reçu et gardé</th>' : ''}${reserves ? '<th>Réserve</th>' : ''}<th>En stock</th></tr>`;
  for (const g of cat.goods) {
    const on = chosen(g), q = Math.round((w.reserve || {})[g] || 0);
    html += `<tr><td>${GOODS[g].name}</td>`
      + (pick ? `<td><input type="checkbox" data-wh-good="${w.id}" data-good="${g}" ${on ? 'checked' : ''}></td>` : '')
      + (reserves ? `<td>${on ? `<input type="number" min="0" step="5" value="${q}" data-reserve="${w.id}" data-good="${g}" class="small"> <small>${GOODS[g].unit}</small>` : '<small>—</small>'}</td>` : '')
      + `<td>${fmt(Math.max(0, w.stock[g] || 0))} <small>${GOODS[g].unit}</small></td></tr>`;
  }
  return html + '</table></div>';
}
// Rôle d'un port sur sa carte : tout port importe et exporte ; seul le port d'arrivée a un rôle à part
const vocationCell = P => P === state.port ? '<small>port d’arrivée</small>' : '';
// Suivi d'un contrat : départ, stock au départ, en route, acheminé ce mois et d'où, reste à livrer, cause du manque
// Phase d'un contrat : préavis, montée à 50 %, plein volume (avec les dates)
function contractPhase(c) {
  const s = contractStart(c), ramp = s + Math.round(DIPLOMACY.rampMonths * 30.44);
  if (state.day < s) return `préavis jusqu’au ${shortDate(s)} (rien n’est exigé), puis montée à ${fmt(DIPLOMACY.rampShare * 100)} % jusqu’au ${shortDate(ramp)}`;
  if (state.day < ramp) return `montée à ${fmt(DIPLOMACY.rampShare * 100)} % du volume (${cargo(c.good, c.monthly * DIPLOMACY.rampShare)} par mois) jusqu’au ${shortDate(ramp)}, plein volume ensuite`;
  return `plein volume (${cargo(c.good, c.monthly)} par mois) depuis le ${shortDate(ramp)}, jusqu’au ${shortDate(c.endDay)}`;
}
// Entrepôts, bien par bien : stock, propriétaire, semaines de couverture, tendance sur 4 semaines, capacité utilisée
function warehouseGoodsHtml() {
  let html = '<h3>Stocks par entrepôt</h3>';
  for (const w of warehouses()) {
    const goods = stockGoods().filter(g => (w.stock[g] || 0) >= 0.01 || ((w.hist || [])[4] || {})[g] >= 0.01);
    const cap = capacityOf(w) || 1;
    html += `<p><b>${w.name}</b> <small>(${cellName(w)})</small> · ${bar(Math.min(1, stockTons(w) / cap), `${fmt(stockTons(w))} / ${fmt(cap)} t`)}</p>`;
    if (!goods.length) { html += note('Vide.'); continue; }
    html += '<table class="grid"><tr><th>Bien</th><th>Stock</th><th>Propriétaire</th><th>Couverture</th><th>Tendance (4 sem.)</th><th>Capacité utilisée</th><th></th></tr>';
    for (const g of goods) {
      const q = Math.max(0, w.stock[g] || 0), use = weeklyUse(g), weeks = use > 1e-6 ? physicalStock(g) / use : Infinity;
      const was = ((w.hist || [])[4] || (w.hist || [])[w.hist ? w.hist.length - 1 : 0] || {})[g] || 0, trend = q - was;
      const own = stockOwners(g), owner = own.prod + own.snd < 0.01 ? '—' : own.prodShare >= 0.99 ? 'producteurs' : own.prodShare <= 0.01 ? 'Société nationale' : `producteurs ${fmt(own.prodShare * 100)} %, Société nationale ${fmt((1 - own.prodShare) * 100)} %`;
      const pile = use > 0 && q > use * ALERTS.pileWeeks, short = use > 0 && weeks < ALERTS.shortageWeeks;
      html += `<tr class="${pile ? 'pile' : short ? 'short' : ''}"><td>${GOODS[g].name}</td><td>${cargo(g, q)}</td><td><small>${owner}</small></td><td>${weeks === Infinity ? '<small>pas de consommation</small>' : fmt(weeks) + ' sem.'}</td>`
        + `<td>${Math.abs(trend) < 0.01 ? 'stable' : (trend > 0 ? '↗ ' : '↘ ') + fmtSigned(trend)}</td><td>${fmt(q * GOODS[g].tons / cap * 100)} %</td><td>${pile ? '<span class="stamp amber">Accumulation</span>' : short ? '<span class="stamp">Pénurie</span>' : ''}</td></tr>`;
    }
    html += '</table>';
  }
  return html + note(`Couverture : stock du pays divisé par la consommation de la semaine (moyenne des 4 dernières). Accumulation : plus de ${fmt(ALERTS.pileWeeks)} semaines de consommation dans l’entrepôt ; pénurie : moins de ${fmt(ALERTS.shortageWeeks)} semaines dans le pays. Seul le stock des producteurs s’exporte.`);
}
