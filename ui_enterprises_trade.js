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
  const m = WEEKS_PER_MONTH, sites = publicSites(t), many = isGroup(t), refusal = siteGrowthRefusal(), mixte = fxS('entDoctrine') === 'mixte';
  if (!sites.length) return note('Aucun site pour l’instant.');
  const groups = new Map();
  for (const f of sites) {
    const key = (many ? f.type + '|' : '') + (view === 'niveau' ? f.level || 1 : `${f.x},${f.y}`); // une société de plusieurs métiers : jamais deux métiers sur une ligne, on additionnerait des planches et du charbon
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(f);
  }
  const rows = [...groups.values()].sort((a, b) => (many ? a[0].type.localeCompare(b[0].type) : 0) || (view === 'niveau' ? (a[0].level || 1) - (b[0].level || 1) : cellName(a[0]).localeCompare(cellName(b[0]))));
  const line = (label, list, total) => {
    const def = FACILITIES[list[0].type];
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
    + rows.map((list, i) => line((many ? `${FACILITIES[list[0].type].name}, ` : '') + (view === 'niveau' ? `${many ? 'niveau' : 'Niveau'} ${fmt(list[0].level || 1)}` : esc(cityName(cellAt(list[0].x, list[0].y)))), list, false)
      + (many && (!rows[i + 1] || rows[i + 1][0].type !== list[0].type) && rows.filter(l => l[0].type === list[0].type).length > 1 ? line(`Tout le métier : ${FACILITIES[list[0].type].name.toLowerCase()}`, sites.filter(f => f.type === list[0].type), true) : '')).join('')
    + (many ? '' : line('Total de l’entreprise', sites, true)) + '</table>'
    + note('Les actions d’une ligne s’appliquent à chacun de ses sites. Un agrandissement commandé ici est un chantier de l’entreprise : hors de la file et du plafond des Travaux publics, ouvriers embauchés et payés par elle, sur sa caisse ; ce qui lui manque au-delà de sa réserve de sécurité, le Trésor l’apporte en capital (dans la limite du budget voté pour les agrandissements), sinon le site attend et la raison est écrite. Pour régler un site à part (effectif, ajustement, démolition), lisez « site par site ».');
}
function enterpriseSheetHtml(only) {
  const e = enterpriseAccounts(only), m = WEEKS_PER_MONTH, w = e.week;
  let html = `
    <div class="bureau-head">
      ${button('open-bureau', '← Veille économique', 'data-id="holdings"')}
      <h2>${ENTERPRISES[only].name}</h2><span class="sub">${isGroup(only) ? 'Société de district' : 'Entreprise publique'} · ${fmt(e.sites.length)} site${e.sites.length > 1 ? 's' : ''} · ${[...new Set(e.sites.map(f => FACILITIES[f.type].name.toLowerCase()))].join(', ') || FACILITIES[only].name.toLowerCase()}</span>
      ${button('close', '✕', 'class="close" title="Fermer"')}
    </div>
    <div class="bureau-body">`;
  html += entFinanceHtml(only);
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
      const adj = (fxS('entDoctrine') === 'mixte' ? 'automatique <small>(doctrine mixte)</small>' : `<select data-staff-mode="${f.id}">${fxS('entDoctrine') === 'etat' ? `<option value="up" ${staffMode(f) === 'up' ? 'selected' : ''} title="Il embauche quand la demande monte, et ne renvoie personne de lui-même">monte avec la demande</option>` : ''}<option value="auto" ${staffMode(f) === 'auto' ? 'selected' : ''}>automatique</option><option value="fixed" ${staffMode(f) === 'fixed' ? 'selected' : ''}>fixe</option></select>`)
        + `<br><small>plancher</small> <input type="text" inputmode="numeric" value="${staffMin(f)}" data-staff-min="${f.id}" class="small" title="Plancher de l’État : effectif (personnes) que l’ajustement automatique ne franchit jamais, sauf budget des Finances dépensé ; au plus ${fmt(STAFFING.floorMaxShare * 100)} % de l’effectif maximal du site"> <small>≤ ${fmtP(staffFloorMax(f))}</small>`
        + `<br><small>couverture ${coverText(f.cover ?? goodOutlook(def.output, entOf(f)).cover)}</small>`;
      html += `<tr><td><b>${facilityName(f)}</b></td><td>${wanted}</td><td>${adj}</td><td>${present}</td><td>${cargo(def.output, f.lastOutput)}</td><td>${stock}</td><td>${outputDestination(f).name}</td><td>${expandCell(f)}</td><td>${f.blockers.length ? `<span class="warn">${f.blockers.join(' ; ')}</span>` : '—'}</td></tr>`;
    }
    html += '</table>';
  }
    html += cashBookHtml(e.ent);
    html += note(`Effectif voulu, chaque mois : la production que le marché attend du site (sa part de la demande attendue du bien, famine comprise, plus la correction du stock des producteurs sur ${fmt(STAFFING.stockDrainMonths)} mois pour viser ${fmt(STAFFING.stockTargetWeeks)} semaines de ventes), divisée par ce que produit un ouvrier, au plus le maximum du site. L’effectif comble ${fmt(STAFFING.targetGap * 100)} % de l’écart chaque mois, à la hausse comme à la baisse ; un ouvrier de plus n’est embauché que s’il rapporte plus que son salaire (sa production au prix du marché, moins intrants, charroi et outils), sauf famine, s’il y a des actifs libres. Quand le prix ne couvre plus ce que coûte une tonne de plus, le site produit au minimum (son plancher) et ses ouvriers sont au chômage technique : non payés, postes gardés. De même quand la caisse de l’entreprise ne paie pas toute la paie. En mode fixe, l’effectif voulu ne bouge pas. Le plancher de l’État n’est jamais franchi (par défaut, aucun : c’est vous qui le fixez, au plus ${fmt(STAFFING.floorMaxShare * 100)} % de l’effectif maximal du site). ${fxS('entDoctrine') === 'etat' ? 'État entrepreneur : chaque site est fixe tant que vous ne le passez pas en automatique.' : fxS('entDoctrine') === 'mixte' ? 'Doctrine mixte : l’entreprise décide de l’effectif et des niveaux de ses sites ; vous réglez le plancher.' : ''}`)
      + note(`Effectif voulu : réglez-le selon ce qui se vend ; un stock invendu coûte des salaires sans rapporter. Agrandir un site ajoute ${fmt(EXPAND.perLevel * 100)} % de postes par niveau (sans plafond : la terre libre de la case limite ; un gisement, selon sa taille), sur la même case : un chantier comme les autres, porté par le ministère du site.`);
  return html + '</div>';
}

// Un pays est « connu » quand une mission, une étude, un contrat ou une offre l'a révélé : ses volumes et ses prix sont alors affichés
const countryKnown = c => !!((state.marketFiles || {})[c] || (state.reports || []).some(r => r.country === c) || (state.contracts || []).some(x => x.partner === c)
  || ((state.suppliers || {})[c] && Object.keys(state.suppliers[c]).length) || (state.agreements || []).some(a => a.country === c) || (state.offers || []).some(o => o.country === c)
  || (state.loans || []).some(l => l.lender === c));
// Transit vers Irin
function transitHtml() {
  const t = activeTransit();
  let html = '<h3>Transit vers Irin</h3>';
  html += t ? `<table>${row('Pays de passage', MARKETS[t.via].name)}${row('Droit de transit', fmt(t.fee * 100) + ' % de la valeur, payé au pays de passage')}${row('Jusqu’au', shortDate(t.endDay))}${row('Plafond mensuel', t.cap ? fmt(t.cap) + ' t' : 'aucun')}${row('Route', `${fmt(ROUTES.irin.weeks)} semaines, fret ${fmt(ROUTES.irin.freightPerTon)} par tonne (deux tronçons)${routeOpen('irin') ? '' : ' — <span class="warn">fermée (guerre d’Aarin)</span>'}`)}</table>`
    : note('Aucun accord : Irin n’est joignable que par la terre, à travers le col. Il faut un poste frontière ouvert (avant-poste nord), puis une mission « accord de transit » vers Agba, Miji ou Aarin.');
  html += '<table class="grid"><tr><th>Par</th><th>Semaines jusqu’à Irin</th><th>Stabilité</th></tr>' + TRANSIT.via.map(v => `<tr><td>${MARKETS[v].name}</td><td>${fmt(ROUTES[v].weeks + TRANSIT.colWeeks)}</td><td>${v === 'aarin' ? `plus court, mais la guerre ferme la route certains mois${aarinOpen() ? '' : ' (fermée en ce moment)'}` : 'plus long, mais stable'}</td></tr>`).join('') + '</table>';
  return html + note(`Termes : droit de ${fmt(TRANSIT.feeRange[0] * 100)} à ${fmt(TRANSIT.feeRange[1] * 100)} % de la valeur, ${fmt(TRANSIT.years[0])} à ${fmt(TRANSIT.years[1])} ans, plafond de tonnage facultatif. La route sert dans les deux sens : exportations vers Irin, importations de fer et d’outils.`);
}
// ---------- Marché intérieur (24 décembre 2026) : la vue par district ----------
// Le tableau : une ligne par district, les plus mal servis d'abord ; au clic, la page du district (ce qui manque et pourquoi, ses prix, ses vendeurs, ses échanges).
// Un district sans marché achète au marché le plus proche (marketOf) : sa demande est la part de ses habitants dans celle de ce marché
const NO_DISTRICT = 0;
const districtShort = d => d ? d.name.replace(/^District (de la |de l’|du |des |de |d’)/, (m, p) => p === 'de la ' ? 'La ' : p === 'de l’' ? 'L’' : '').replace(/^La capitale$/, 'Capitale') : 'Hors district';
const placeOfMarket = m => marketName(m).replace(/^marché (de la |de l’|du |des |de |d’)/, '').replace(/^./, c => c.toUpperCase());
let tradeCache = null;
function districtTrade() {
  if (tradeCache && tradeCache.day === state.day && tradeCache.st === state) return tradeCache.R;
  const pops = marketPops(), D = {}, per = {}, all = state.cells.reduce((t, c) => t + (c.pop || 0), 0) || 1;
  for (const c of state.cells) if (c.pop > 0) {
    const d = districtOf(c), id = d ? d.id : NO_DISTRICT, x = D[id] = D[id] || { id, d, pop: 0, km: 0, by: {} }, m = marketOf(c);
    x.pop += c.pop; if (!m) continue; x.by[m.key] = (x.by[m.key] || 0) + c.pop; x.km += c.pop * Math.hypot(c.x - m.x, c.y - m.y) * MAP.cellKm;
  }
  for (const d of state.districts || []) if (!D[d.id]) D[d.id] = { id: d.id, d, pop: 0, km: 0, by: {} };
  const goods = tradeGoods(), ms = Object.values(state.markets || {});
  for (const g of goods) per[g] = ms.reduce((t, m) => t + marketPeriod(m, g, 'demand'), 0) * WEEKS_PER_MONTH / 4 / all; // ce que demande un habitant par mois, en moyenne dans le pays
  const R = Object.values(D).map(x => {
    const L = Object.entries(x.by).map(([k, n]) => ({ m: state.markets[k], part: n / Math.max(1e-9, pops[k]), w: n / Math.max(1e-9, x.pop) })).sort((a, b) => b.w - a.w);
    const G = goods.map(g => { const S = f => L.reduce((t, l) => t + marketPeriod(l.m, g, f) * l.part, 0) * WEEKS_PER_MONTH / 4, dem = S('demand'), sold = S('sold'), price = L.length ? shopPriceAt(L[0].m, g) : null; return { g, dem, sold, miss: Math.max(0, dem - sold), price, v: Math.max(0, dem - sold) * (price || marketPrice(g)) }; });
    const val = f => G.reduce((t, y) => t + y[f] * marketPrice(y.g), 0), own = districtMarketsOf(x.d), worst = G.filter(y => y.dem > 1e-6).sort((a, b) => b.v - a.v)[0];
    return { ...x, km: x.pop ? x.km / x.pop : 0, L, G, own, served: val('dem') > 0 ? val('sold') / val('dem') : null, worst: worst && worst.miss > 0.02 * worst.dem ? worst : null,
      basket: L.length ? goods.reduce((t, g) => t + per[g] * (shopPriceAt(L[0].m, g) || importParity(g) || marketPrice(g)), 0) : null };
  }).filter(x => x.pop >= 1 || x.d).sort((a, b) => (a.served ?? 2) - (b.served ?? 2) || b.pop - a.pop);
  tradeCache = { day: state.day, st: state, R }; return R;
}
const districtMarketsOf = d => d ? districtMarkets(d) : Object.values(state.markets || {}).filter(m => !districtOf(marketCell(m)));
// Les biens que les gens et les sociétés achètent aux marchés : ceux des commerçants, plus ceux demandés ce mois-ci
const tradeGoods = () => [...new Set([...Object.values(MERCHANTS.specialties).flat(), ...Object.values(state.markets || {}).flatMap(m => Object.keys(m.tradeWeek || {}))])].filter(g => GOODS[g]);
// Le prix au détail d'un marché : ce que les acheteurs ont vraiment payé sur quatre semaines, sinon le prix affiché le plus bas
function shopPriceAt(m, g) {
  const q = marketPeriod(m, g, 'sold'); if (q > 1e-6) return marketPeriod(m, g, 'revenue') / q;
  const P = merchantsAt(m).filter(x => x.price[g] && (x.stock[g] || 0) > 1e-6).map(x => x.price[g]); return P.length ? Math.min(...P) : null;
}
const pr = v => fmt(v >= 50 ? Math.round(v) : v); // un prix : entier dès 50
// Le prix en gros d'une bourse : la moyenne de ses contrats du mois, pondérée par les quantités
function wholesalePrice(B, g) { let v = 0, q = 0; for (const c of B ? [...B.contracts, ...B.closed] : []) if (c.good === g && c.scope !== 'inner' && c.status !== 'failed' && c.endDay >= state.day - 31) { v += c.unitPrice * c.flowMonthly; q += c.flowMonthly; } return q > 0.01 ? v / q : null; }
// Pourquoi un bien manque à un marché, en peu de mots
function missingWhy(g, L) {
  const ms = L.map(l => l.m), M = ms.flatMap(merchantsAt).filter(x => MERCHANTS.specialties[x.specialty].includes(g)), stock = M.reduce((t, x) => t + Math.max(0, x.stock[g] || 0), 0);
  if (!M.length) return 'aucun commerçant n’en vend';
  const asked = ms.reduce((t, m) => t + marketSupplyPeriod(m, g, 'requested'), 0), got = ms.reduce((t, m) => t + marketSupplyPeriod(m, g, 'delivered'), 0);
  const owned = sellersOf(g).reduce((t, e) => t + Math.max(0, (e.unsold || {})[g] || 0), 0);
  if (asked > 1e-6 && got < 0.02 * asked) return owned > 0.5 && producerOffer(g) <= 0.01 ? 'les invendus dorment dans des entrepôts qui ne vendent pas' : (state.importBlocked || {})[g] && !/^en attente/.test(state.importBlocked[g]) ? state.importBlocked[g].toLowerCase() : !servableGood(g) ? 'pas produit ici, et ne s’importe pas' : 'commandé, rien n’arrive';
  if (M.every(x => x.cash < 100)) return 'les caisses des commerçants sont vides';
  if (asked > 1e-6 && got < 0.9 * asked) return `la centrale n’en livre que ${fmtP(got / asked * 100)} %`;
  return stock > 1e-6 ? 'trop cher pour les acheteurs' : 'commandes trop petites';
}
function districtsTradeHtml() {
  const R = districtTrade(); if (!Object.keys(state.markets || {}).length) return '<p>Aucun marché dans le pays.</p>';
  const cur = ui.tradeDistrict !== undefined && ui.tradeDistrict !== null && ui.tradeDistrict !== '' ? R.find(x => String(x.id) === String(ui.tradeDistrict)) : null; if (cur) return districtTradePage(cur);
  const A = marketAccess(), seen = R.filter(x => x.pop >= 1), dem = seen.reduce((t, x) => t + x.G.reduce((s, y) => s + y.dem * marketPrice(y.g), 0), 0), sold = seen.reduce((t, x) => t + x.G.reduce((s, y) => s + y.sold * marketPrice(y.g), 0), 0);
  const shops = Object.values(state.markets).reduce((t, m) => t + placesTotal(m), 0), used = Object.values(state.markets).reduce((t, m) => t + placesUsed(m), 0);
  const rows = R.map(x => `<tr class="click" data-action="eco-set" data-k="tradeDistrict" data-v="${x.id}"><td><a href="#" class="lk" data-action="eco-set" data-k="tradeDistrict" data-v="${x.id}">${districtShort(x.d)}</a></td><td>${fmtP(x.pop)}</td><td class="${x.own.reduce((t, m) => t + placesTotal(m), 0) ? '' : 'warn'}">${x.own.reduce((t, m) => t + placesTotal(m), 0) ? fmtP(x.own.reduce((t, m) => t + placesTotal(m), 0)) : 'aucune'}</td>`
    + `<td>${x.L.length ? `${placeOfMarket(x.L[0].m)}` : '—'}</td><td class="${x.km > ACCESS.farKm ? 'warn' : ''}">${x.L.length ? `${fmtP(x.km)} km` : '—'}</td><td>${x.basket ? fmt(Math.round(x.basket)) : '—'}</td><td class="${x.served !== null && x.served < 0.6 ? 'warn' : ''}"><b>${x.served === null ? '—' : `${fmtP(x.served * 100)} %`}</b></td><td>${x.worst ? `${GOODS[x.worst.g].name.toLowerCase()} <small>(${fmtP(x.worst.sold / x.worst.dem * 100)} % servi)</small>` : '—'}</td></tr>`).join('');
  return finTile([['Demande servie dans le pays', dem > 0 ? `${fmtP(sold / dem * 100)} %` : '—', dem > 0 && sold / dem < 0.6 ? 'neg' : ''], ['Accès au marché', `${eN(A.index)} sur 100`, A.index < 50 ? 'neg' : ''], ['Places de marché', `${fmtP(used)} prises sur ${fmtP(shops)}`, used >= shops ? 'neg' : ''], ['Commerçants', fmtP((state.merchants || []).length)]])
    + `<table class="grid even dtrade"><tr><th>District</th><th>Habitants</th><th title="Boutiques et dépôts bâtis dans le district.">Places de marché</th><th>Lieu d’achat</th><th title="La distance moyenne d’un habitant à ce marché.">Distance</th><th title="Ce qu’un habitant du pays demande en un mois, aux prix de leur marché.">Panier d’un mois</th><th title="Sur quatre semaines, en valeur.">Demande servie</th><th>Ce qui manque le plus</th></tr>${rows}</table><p class="sub">Les plus mal servis d’abord. Un clic ouvre le district.</p>${((state.archive || {}).merchants || []).length ? `<details><summary>Commerçants sortis (${fmtP(state.archive.merchants.length)})</summary><table class="grid even"><tr><th>Commerçant</th><th>Il vendait</th><th>Installé le</th><th>Sorti le</th><th>Raison</th></tr>${state.archive.merchants.slice(0, 12).map(x => `<tr><td>${x.name}</td><td>${MERCHANTS.specialtyNames[x.specialty]}</td><td>${shortDate(x.since)}</td><td>${shortDate(x.archivedDay)}</td><td>${x.outcome}</td></tr>`).join('')}</table></details>` : ''}`;
}
function districtTradePage(x) {
  const R = districtTrade(), B = x.d ? x.d.bourse : state.bourseHD, others = R.filter(y => y !== x && y.d && y.d.bourse), back = `<p class="trail"><a href="#" class="lk" data-action="eco-set" data-k="tradeDistrict" data-v="">Tous les districts</a> › <b>${districtShort(x.d)}</b></p>`;
  const rows = x.G.filter(y => y.dem > 0.05 || y.sold > 0.05).sort((a, b) => b.v - a.v || b.dem - a.dem).slice(0, 12).map(y => { const here = wholesalePrice(B, y.g), low = others.map(o => ({ o, p: wholesalePrice(o.d.bourse, y.g) })).filter(o => o.p !== null).sort((a, b) => a.p - b.p)[0], imp = GOODS[y.g].localOnly || GOODS[y.g].exportOnly ? null : importParity(y.g), s = y.dem > 0 ? y.sold / y.dem : 1;
    return `<tr><td>${GOODS[y.g].name} <small>(${GOODS[y.g].unit.replace(/s$/, '')})</small></td><td>${eQ(y.dem)}</td><td class="${s < 0.6 ? 'warn' : ''}">${fmtP(Math.min(1, s) * 100)} %</td><td>${y.price === null ? '—' : pr(y.price)}</td><td>${here === null ? '—' : pr(here)}</td><td>${low && (here === null || low.p < here * 0.98) ? `${pr(low.p)} <small>${districtShort(low.o.d)}</small>` : here !== null && others.length ? '<small>ici</small>' : '—'}</td><td>${imp ? pr(imp) : '—'}</td><td>${s < 0.98 ? missingWhy(y.g, x.L) : ''}</td></tr>`; }).join('');
  const M = x.L.flatMap(l => merchantsAt(l.m)).sort((a, b) => (b.lastSalesWeek || 0) - (a.lastSalesWeek || 0)), tot = M.reduce((t, m) => t + (m.lastSalesWeek || 0), 0), where = x.L[0];
  const sellers = M.slice(0, 5).map(m => `<tr><td><a href="#" class="lk" data-action="card-open" data-card="merchant:${m.id}">${m.name}</a></td><td>${MERCHANTS.specialtyNames[m.specialty]}</td><td>${fmtP(placesOf(m))}</td><td>${tot > 0 ? `${fmtP((m.lastSalesWeek || 0) / tot * 100)} %` : '—'}</td></tr>`).join('');
  const T = districtExchanges(x), ex = T.slice(0, 5).map(t => `<tr><td>${districtShort(t.d)}</td><td>${t.in > 0.5 ? `${fmt(Math.round(t.in))} <small>${affList(t.inG.slice(0, 2).map(g => GOODS[g].name.toLowerCase()))}</small>` : '—'}</td><td>${t.out > 0.5 ? `${fmt(Math.round(t.out))} <small>${affList(t.outG.slice(0, 2).map(g => GOODS[g].name.toLowerCase()))}</small>` : '—'}</td></tr>`).join('');
  return back + finTile([['Habitants', fmtP(x.pop)], ['Demande servie', x.served === null ? '—' : `${fmtP(x.served * 100)} %`, x.served !== null && x.served < 0.6 ? 'neg' : ''], ['Panier d’un mois', x.basket ? fmt(Math.round(x.basket)) : '—'], ['Lieu d’achat', where ? `${placeOfMarket(where.m)}${x.km >= 1 ? `, à ${fmtP(x.km)} km` : ''}` : 'nulle part', x.km > ACCESS.farKm ? 'neg' : ''], ['Places de marché ici', x.own.length ? `${fmtP(x.own.reduce((t, m) => t + placesUsed(m), 0))} prises sur ${fmtP(x.own.reduce((t, m) => t + placesTotal(m), 0))}` : 'aucun marché']])
    + (rows ? `<table class="grid even dtrade"><tr><th>Bien</th><th>Demande par mois</th><th>Servie</th><th title="Ce que les acheteurs paient aux commerçants.">Prix en boutique</th><th title="Le prix des contrats de la bourse du district.">Prix en gros</th><th>Le gros le moins cher</th><th title="Au port, douane payée.">Importé</th><th>Cause du manque</th></tr>${rows}</table>` : '<p>Personne n’a rien demandé ce mois-ci.</p>')
    + `<div class="fin2 half"><div><h3>Ses vendeurs${x.own.length ? '' : ' (au marché où ils vont)'}</h3>${sellers ? `<table class="grid even sell"><tr><th>Commerçant</th><th>Il vend</th><th>Places</th><th>Part des ventes</th></tr>${sellers}</table>${M.length > 5 ? `<p class="sub">Et ${fmtP(M.length - 5)} autres.</p>` : ''}` : '<p>Aucun commerçant.</p>'}</div>`
    + `<div><h3>Ses échanges avec les autres districts, par mois</h3>${ex ? `<table class="grid even"><tr><th>District</th><th>Il en reçoit</th><th>Il lui envoie</th></tr>${ex}</table>` : '<p>Aucun contrat avec un autre district.</p>'}</div></div>`;
}
// Les contrats de la bourse entre ce district et les autres, en valeur par mois
function districtExchanges(x) {
  const at = id => { const f = siteById(id), c = f && (f.x !== undefined ? cellOf(f) : depotById(f.depotId) && cellOf(depotById(f.depotId))), d = c && districtOf(c); return c ? { id: d ? d.id : NO_DISTRICT, d } : null; }, T = {};
  for (const c of activeContracts()) { const a = at(c.siteFrom), b = at(c.siteTo); if (!a || !b || a.id === b.id || (a.id !== x.id && b.id !== x.id)) continue;
    const o = a.id === x.id ? b : a, t = T[o.id] = T[o.id] || { d: o.d, in: 0, out: 0, I: {}, O: {} }, v = c.unitPrice * c.flowMonthly; if (b.id === x.id) { t.in += v; t.I[c.good] = (t.I[c.good] || 0) + v; } else { t.out += v; t.O[c.good] = (t.O[c.good] || 0) + v; } }
  const top = o => Object.keys(o).sort((a, b) => o[b] - o[a]); return Object.values(T).map(t => ({ ...t, inG: top(t.I), outG: top(t.O) })).sort((a, b) => b.in + b.out - a.in - a.out);
}
// La fiche d'un commerçant, au clic
function merchantCardHtml(id) {
  const x = (state.merchants || []).find(m => m.id === id); if (!x) return '';
  const unit = g => GOODS[g].unit.replace(/s$/, ''), P = Object.entries(x.price).filter(([g]) => MERCHANTS.specialties[x.specialty].includes(g));
  return `<div class="card wide pcard-full">${button('card-close', '✕', 'class="close" title="Fermer (Échap)"')}<div class="pc-head"><h4>${x.name}</h4></div><div class="pc-por">${MERCHANTS.specialtyNames[x.specialty].replace(/^./, c => c.toUpperCase())}, ${marketName(state.markets[x.market])}, depuis le ${shortDate(x.since)}</div><div class="pc-cols"><div>`
    + cardSection('Son affaire', [['Places', [x.shops ? `${fmtP(x.shops)} boutique${x.shops > 1 ? 's' : ''}` : '', x.homes ? `${fmtP(x.homes)} boutique${x.homes > 1 ? 's' : ''} de la maison` : '', x.depots ? `${fmtP(x.depots)} dépôt${x.depots > 1 ? 's' : ''}` : ''].filter(Boolean).join(', ') || 'aucune'], ['Ventes par semaine', fmt(Math.round(x.lastSalesWeek || 0))], ['Marge', `${fmtP(x.margin * 100)} %`], ['Mois de pertes d’affilée', `<span class="${(x.lossMonths || 0) >= 3 ? 'warn' : ''}">${fmtP(x.lossMonths || 0)}</span> <small>il ferme à ${fmtP(MERCHANTS.lossMonths)}</small>`], ...(x.unpaid ? [['Places impayées', `<span class="warn">${fmtP(x.unpaid)} semaines</span>`]] : [])])
    + cardSection('Son argent', [['Caisse', fmt(Math.round(x.cash))], ['Épargne', fmt(Math.round(x.savings || 0))], ['Stock', `${fmt(Math.round(merchantStockValue(x)))} <small>${eQ(merchantStockT(x))} t sur ${eQ(merchantCapT(x))}</small>`]])
    + `</div><div class="pc-sec"><h5>Ses rayons</h5><table class="grid"><tr><th>Bien</th><th>En stock</th><th>Son prix</th><th>Lui coûte</th></tr>${P.map(([g, p]) => `<tr><td>${GOODS[g].name}</td><td class="${(x.stock[g] || 0) < 0.05 ? 'warn' : ''}">${(x.stock[g] || 0) < 0.05 ? 'vide' : `${eQ(x.stock[g])} ${GOODS[g].unit}`}</td><td>${fmt(p)}</td><td>${x.cost && x.cost[g] ? fmt(x.cost[g]) : '—'}</td></tr>`).join('')}</table></div></div></div>`;
}
// Prix du pays : une ligne par bien ; la courbe du bien choisi est à droite
function countryPricesHtml() {
  const L = stockGoods().filter(g => !GOODS[g].noTrade && (state.prices && state.prices[g] || bestRoute(g))), H = (state.priceHist || []).slice(-DOMESTIC_PRICE.histMonths - 1), up = g => { const r = priceYearAgo(g); return r ? marketPrice(g) / r.p[g] - 1 : null; };
  const home = L.filter(g => state.prices && state.prices[g]), cur = L.includes(ui.priceGood) ? ui.priceGood : home[0] || L[0], rowOf = g => { const b = GOODS[g].exportOnly ? null : bestRoute(g), I = (state.priceInfo || {})[g] || {}, c = avgUnitCost(g), p = marketPrice(g), u = up(g), here = home.includes(g);
    return `<tr class="${g === cur ? 'on' : ''}"><td><a href="#" class="lk" data-action="eco-set" data-k="priceGood" data-v="${g}">${GOODS[g].name}</a> <small>(${GOODS[g].unit.replace(/s$/, '')})</small></td><td>${b ? pr(b.cost) : '—'}</td><td><b>${here ? pr(p) : '—'}</b></td><td>${c === null || !here ? '—' : `<span class="${c > p ? 'warn' : ''}">${pr(c)}</span>`}</td><td>${here && I.cover !== undefined ? I.cover === Infinity ? 'sans demande' : I.cover > 52 ? 'plus d’un an' : `${fmtP(I.cover)} sem.` : '—'}</td><td>${u === null ? '—' : `${fmtSigned(Math.round(u * 100))} %`}</td></tr>`; };
  const list = [...home, ...L.filter(g => !home.includes(g))], h = H.filter(r => r.p[cur]);
  const b = !GOODS[cur].exportOnly && bestRoute(cur), port = b ? cardRows([['Prix chez le vendeur', fmt(GOODS[cur].importPrice * sellsAt(b.route, cur))], ['Fret', fmt(ROUTES[b.route].freightPerTon * GOODS[cur].tons)], ['Douane', fmt(cifAt(b.route, cur) * customsFor(b.route, cur))], ['Rendu ici', `<b>${fmt(b.cost)}</b> <small>par ${ROUTES[b.route].name}</small>`]]) : '<p>Ce bien ne s’importe pas.</p>';
  return finTile([['Indice des prix (100 au départ)', fmtP(priceIndex() * 100)], ['Biens faits au pays', fmtP(home.length)], ['Vendus sous leur coût', fmtP(home.filter(g => avgUnitCost(g) !== null && avgUnitCost(g) > marketPrice(g)).length), home.some(g => avgUnitCost(g) !== null && avgUnitCost(g) > marketPrice(g)) ? 'neg' : '']])
    + `<div class="fin2 wide"><div><table class="grid even"><tr><th>Bien</th><th title="Au port, fret et douane payés.">Importé</th><th title="Le prix du bien quand le pays en fait.">Fait au pays</th><th>Il nous coûte</th><th title="Le stock des producteurs, en semaines de demande.">Stock</th><th>En un an</th></tr>${list.map(rowOf).join('')}</table></div><div><h3>${GOODS[cur].name}</h3>${h.length > 1 ? seriesChart(h, [['Prix du pays', r => r.p[cur]], ['Importé', r => r.ceil[cur]], ...(h.some(r => r.c[cur]) ? [['Coût', r => r.c[cur] || 0]] : [])]) : '<p>Pas de courbe : le pays n’en produit pas.</p>'}<h3>Composition de son prix au port</h3>${port}</div></div>`;
}
// Veille économique : toutes les entreprises publiques sur une page ; les leviers sur la ligne de chaque site
// Résumé de la Veille économique : le portefeuille de l'État en un coup d'œil
const LEDGER_LABELS = {
  between: 'Décisions du joueur (recapitalisation…)', logistics: 'Importations et approvisionnement des dépôts', merchantsWeek: 'Ventes aux commerçants (et rachats de stocks)',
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
    ['amort', 'Amortissement des sites', -1], ['tax', 'Impôt sur les bénéfices', -1], ['=', 'Résultat']],
  snd: [['sales', 'Ventes', 1], ['cogs', 'Coût des marchandises vendues', -1], ['=', 'Marge commerciale'], ['quay', 'Déchargement', -1], ['demurrage', 'Surestaries', -1],
    ['transport', 'Charroi', -1], ['cabotage', 'Cabotage', -1], ['rent', 'Loyers d’entrepôts', -1], ['lost', 'Stock sorti sans paiement', -1], ['=', 'Résultat']],
  snt: [['sales', 'Charroi facturé', 1], ['wages', 'Charretiers', -1], ['feed', 'Ration des bœufs', -1], ['=', 'Résultat']],
  port: [['dues', 'Droits de déchargement', 1], ['holdFees', 'Droits d’attente', 1], ['liquidations', 'Marchandises saisies et vendues', 1], ['dockers', 'Dockers (remboursés au Trésor)', -1], ['tolls', 'Péage du canal', -1], ['interest', 'Intérêts de sa dette', -1], ['=', 'Résultat']],
};
const PL_BELOW = [['subs', 'Dividendes de ses filiales', 1], ['recap', 'Recapitalisation par le Trésor', 1], ['issue', 'Actions vendues', 1], ['capex', 'Investissements (chantiers sur sa caisse)'], ['dividends', 'Dividendes versés au Trésor'], ['repaid', 'Dette rendue'], ['reversed', 'Excédent reversé au Trésor']];
function plHtml(e, kind) {
  const P = e.pl || { month: {}, hist: [] };
  const now = { label: 'Mois en cours', ...P.month, cash: e.cash };
  if (kind === 'ent') { const sv = plStockValue(e); now.stockVar = sv - (P.stockStart ?? sv); }
  const cols = [now, ...(P.hist || []).slice(0, 3)];
  const cell = (v, strong) => `<td class="${v < -0.5 ? 'warn' : ''}">${strong ? '<b>' : ''}${Math.abs(v) < 0.5 ? '—' : fmtSigned(Math.round(v))}${strong ? '</b>' : ''}</td>`;
  let html = '<h3>Compte de résultat</h3><table class="grid even free pl"><tr><th></th>' + cols.map(c => `<th>${c.label}</th>`).join('') + '</tr>';
  const run = cols.map(() => 0);
  for (const [k, name, sign] of PL_LINES[kind]) {
    if (k === '=') { html += `<tr><td><b>${name}</b></td>` + run.map(v => cell(v, true)).join('') + '</tr>'; continue; }
    const vals = cols.map(c => (c[k] || 0) * sign);
    vals.forEach((v, i) => { run[i] += v; });
    if (vals.some(v => Math.abs(v) >= 0.5)) html += `<tr><td>${name}</td>` + vals.map(v => cell(v)).join('') + '</tr>';
  }
  const below = PL_BELOW.filter(([k]) => cols.some(c => Math.abs(c[k] || 0) >= 0.5));
  for (const [k, name, sign = -1] of below) html += `<tr><td><small>${name}</small></td>` + cols.map(c => cell(sign * (c[k] || 0))).join('') + '</tr>';
  html += '<tr><td>Caisse en fin de mois</td>' + cols.map((c, i) => `<td>${fmt(Math.round(c.cash || 0))}</td>`).join('') + '</tr></table>';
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
  html += `<table class="grid even free"><tr><th>Poste</th><th>Par ${GOODS[g].unit === 't' ? 'tonne' : GOODS[g].unit.replace(/s$/, '')}</th><th>Part</th></tr>`;
  for (const [n, v] of parts) if (v >= 0.005) html += `<tr><td>${n}</td><td>${fmt(v)}</td><td>${fmtP(unit > 0 ? v / unit * 100 : 0)} %</td></tr>`;
  html += `<tr><td><b>Coût complet</b></td><td><b>${fmt(unit)}</b></td><td>100 %</td></tr>`;
  html += `<tr><td>Prix du marché</td><td>${fmt(p)}</td><td></td></tr><tr><td><b>Marge par unité</b></td><td class="${p < unit ? 'warn' : ''}"><b>${fmtSigned(p - unit)}</b></td><td></td></tr></table>`;
  return html + note(`${fmt(S.length)} site${S.length > 1 ? 's' : ''}, ${cargo(g, out)} produits sur les dernières semaines relevées.`);
}
// ---------- Les comptes d'une entreprise (24 décembre 2026) : ce qui entre et ce qui sort, mois par mois ; au clic, le détail, puis chaque opération ----------
const BOOK_KINDS = { sale: 'Ventes', wages: 'Salaires', inputs: 'Intrants', wear: 'Outils et usure', transport: 'Transport', capex: 'Chantiers et équipement', import: 'Importations', buy: 'Achats aux producteurs', quay: 'Droits de quai', dues: 'Droits de quai reçus',
  tolls: 'Péage du canal', demurrage: 'Attente des navires', cabotage: 'Transport par mer', tax: 'Impôts', div: 'Dividendes', subs: 'Dividendes de ses filiales', interest: 'Intérêts', loan: 'Emprunts reçus', repay: 'Emprunts remboursés', royalty: 'Redevance sur le sous-sol', care: 'Soins des ouvriers', recap: 'Capital apporté', advance: 'Avances du Trésor', advback: 'Avances rendues au Trésor',
  penalties: 'Pénalités payées', penaltiesIn: 'Pénalités reçues', sister: 'Entre sociétés du groupe', put: 'Placé dans d’autres sociétés', back: 'Parts rachetées à un propriétaire', land: 'Indemnité des occupants des terres', site: 'Chantiers de ses clients', rentIn: 'Intérêts des maisons qu’elle a bâties', shared: 'Avec ses associés de consortium', boss: 'Paie du patron', rights: 'Droits de la concession', hq: 'Paie du siège', rent: 'Loyer d’un entrepôt', idle: 'Salaires sans travail', fund: 'Versé par le Trésor', fundback: 'Rendu au Trésor', families: 'Payé par les familles', staffed: 'Personnel de ses bâtiments', lent: 'Prêté aux entreprises', lentback: 'Prêts rendus', mates: 'Argent des associés' };
const BOOK_STEPS = { between: 'Décisions du Gouverneur', treasuryAdvances: 'Avances du Trésor, reçues ou rendues', transportWeek: 'Charrettes et parcs', payDividends: 'Dividendes', advanceShips: 'Navires et déchargement', unloadPort: 'Navires et déchargement', centralesWeek: 'Agrandissements', bourseWeek: 'Bourse', firmsWeek: 'Vie de la société' };
const bookLabel = k => k.startsWith('step:') ? BOOK_STEPS[k.slice(5)] || LEDGER_LABELS[k.slice(5)] || AUDIT_STEPS[k.slice(5)] || 'Autres mouvements' : BOOK_KINDS[k] || 'Autres mouvements';
// La pyramide des flux (27 décembre 2026, demande de l'auteur) : une ligne par mois ; à gauche ce qui sort, à droite ce qui entre, une couleur par nature. Un clic donne le détail.
const FLOW_NAT = [['Ventes et recettes', '#1f6496', ['sale', 'dues', 'families', 'penaltiesIn', 'shared']], ['Achats et outils', '#d9822b', ['inputs', 'import', 'buy', 'site', 'wear', 'step:unloadPort', 'step:advanceShips']], ['Salaires', '#2f8f6b', ['wages', 'boss', 'hq', 'idle', 'care', 'staffed']],
  ['Transport et quai', '#b5372b', ['transport', 'cabotage', 'quay', 'tolls', 'demurrage', 'rent', 'penalties', 'step:transportWeek']], ['État et propriétaires', '#8a55b5', ['advance', 'advback', 'recap', 'fund', 'fundback', 'mates', 'div', 'back', 'subs', 'put', 'rentIn', 'sister', 'tax', 'royalty', 'rights', 'land', 'step:treasuryAdvances', 'step:payDividends']],
  ['Chantiers et prêts', '#8f7a1a', ['capex', 'loan', 'repay', 'interest', 'lent', 'lentback', 'step:centralesWeek']], ['Autres', '#8b8778', []]];
const flowNat = k => { const i = FLOW_NAT.findIndex(n => n[2].includes(k)); return i < 0 ? FLOW_NAT.length - 1 : i; };
function cashBookHtml(e) {
  const B = bookOf(e), now = {}; for (const x of B.L) { const t = now[x[1]] = now[x[1]] || [0, 0]; t[x[2] > 0 ? 0 : 1] += x[2]; }
  const all = [{ label: 'Mois en cours', T: now, cash: e.cash, L: B.L }, ...B.hist], long = ui.bookLong === '1', M = all.slice(0, long ? all.length : 12), at = clamp(Number(ui.bookMonth) || 0, 0, all.length - 1), cur = all[at], n = v => v >= 0.5 ? fmt(Math.round(v)) : '—', cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const G = M.map(m => { const a = FLOW_NAT.map(() => 0), b = FLOW_NAT.map(() => 0); for (const k in m.T) { const i = flowNat(k); a[i] += m.T[k][0]; b[i] -= m.T[k][1]; } return { a, b, A: a.reduce((t, v) => t + v, 0), S: b.reduce((t, v) => t + v, 0) }; }), top = Math.max(1, ...G.map(g => Math.max(g.A, g.S)));
  const natSel = String(ui.bookKind || '').startsWith('n:') ? Number(ui.bookKind.slice(2)) : -1;
  const bar = (V, tot, i, side) => `<div class="pyb ${side}">${V.map((v, j) => v / top < 0.002 ? '' : `<a href="#" data-action="book-pick" data-m="${i}" data-k="n:${j}" style="width:${(v / top * 100).toFixed(2)}%;background:${FLOW_NAT[j][1]}" class="${i === at && natSel === j ? 'on' : ''}" title="${esc(`${cap(M[i].label)}, ${side === 'out' ? 'sorties' : 'entrées'} · ${FLOW_NAT[j][0]} : ${fmt(Math.round(v))}`)}" aria-label="${esc(FLOW_NAT[j][0])}"></a>`).join('')}</div>`;
  const pyr = `<div class="pyr"><div class="pyh"><span></span><b>Sorties</b><span></span><b>Entrées</b><span></span><span>En caisse</span></div>${M.map((m, i) => `<div class="pyl ${i === at ? 'on' : ''}"><span>${n(G[i].S)}</span>${bar(G[i].b, G[i].S, i, 'out')}<a href="#" class="lk pym" data-action="book-pick" data-m="${i}" data-k="">${cap(m.label)}</a>${bar(G[i].a, G[i].A, i, 'in')}<span>${n(G[i].A)}</span><span>${fmt(Math.round(m.cash))}</span></div>`).join('')}</div>
    <p class="pyk">${FLOW_NAT.map(([l, c], j) => G.some(g => g.a[j] + g.b[j] >= 0.5) ? `<span><i style="background:${c}"></i>${l}</span>` : '').join('')}${all.length > 12 ? `<a href="#" class="lk" data-action="eco-set" data-k="bookLong" data-v="${long ? '' : '1'}">${long ? '12 mois' : `${fmtP(all.length)} mois`}</a>` : ''}</p>`;
  const K = {}; for (const k in cur.T) { if (natSel >= 0 && flowNat(k) !== natSel) continue; const l = bookLabel(k), t = K[l] = K[l] || { l, a: 0, b: 0 }; t.a += cur.T[k][0]; t.b -= cur.T[k][1]; }
  const side = (f, title) => { const L = Object.values(K).filter(x => x[f] >= 0.5).sort((x, y) => y[f] - x[f]), tot = L.reduce((t, x) => t + x[f], 0); return `<h4>${title} : ${fmt(Math.round(tot))}</h4>${L.length ? `<table class="grid even kinds">${L.map(x => `<tr class="${ui.bookKind === x.l ? 'on' : ''}"><td><a href="#" class="lk" data-action="eco-set" data-k="bookKind" data-v="${ui.bookKind === x.l ? '' : esc(x.l)}">${x.l}</a></td><td>${n(x[f])}</td><td>${x[f] / tot < 0.005 ? '—' : `${fmtP(x[f] / tot * 100)} %`}</td></tr>`).join('')}</table>` : '<p>Rien.</p>'}`; };
  const pick = natSel >= 0 ? FLOW_NAT[natSel][0] : K[ui.bookKind] ? ui.bookKind : '', L = (cur.L || []).filter(x => Math.abs(x[2]) >= 0.5).filter(x => !pick || (natSel >= 0 ? flowNat(x[1]) === natSel : bookLabel(x[1]) === pick)).slice().sort((a, b) => b[0] - a[0] || Math.abs(b[2]) - Math.abs(a[2]));
  const ops = !cur.L ? `<p class="sub">Le détail d’un mois se garde ${fmtP(BOOK.detail)} mois.</p>` : L.length ? `<table class="grid even ops" data-limit="9"><tr><th>Date</th><th>Opération</th><th>Avec</th><th>Quantité</th><th>Montant</th></tr>${L.map(x => `<tr><td style="white-space:nowrap">${dateOf(x[0]).toLocaleDateString('fr-FR', { timeZone: 'UTC', day: 'numeric', month: 'short' })}</td><td>${bookLabel(x[1])}${x[3] ? ` <small>${GOODS[x[3]].name.toLowerCase()}</small>` : ''}</td><td>${x[5] ? esc(x[5]) : '—'}</td><td>${x[3] && x[4] ? `${eQ(x[4])} ${GOODS[x[3]].unit}` : '—'}</td><td>${Math.abs(x[2]) < 0.5 ? fmtSigned(Math.round(x[2] * 100) / 100) : hNeg(x[2])}</td></tr>`).join('')}</table>` : '<p>Aucune opération.</p>';
  return `<h3>Comptes</h3>${pyr}<div class="fin2 acc"><div><h4 class="acc-t">${cap(cur.label)}${pick ? ` : ${pick.toLowerCase()}` : ''}</h4>${side('b', 'Sorties')}${side('a', 'Entrées')}</div><div><h4 class="acc-t">Opérations${pick ? ` <a href="#" class="lk" data-action="eco-set" data-k="bookKind" data-v="">tout voir</a>` : ''}</h4>${ops}</div></div>`;
}
// Les états financiers d'une société privée : l'exercice en cours, puis les exercices clos
function firmStatesHtml(x) {
  const now = firmStatement(x), y0 = gameDate().getUTCFullYear(), C = [{ year: y0, now: true, ...now }, ...(x.years || [])], jan = yearDay(y0) >= now.from - 7 && yearDay(y0) <= now.from + 7;
  const head = `<tr><th></th>${C.map(c => `<th>${c.now ? jan ? `${c.year}, à ce jour` : `depuis le ${shortDate(c.from)}` : c.year}</th>`).join('')}</tr>`, cell = (v, b) => `<td class="${b && v < -0.5 ? 'neg' : ''}">${b ? '<b>' : ''}${Math.abs(v || 0) < 0.5 ? '—' : v < 0 ? fmtSigned(Math.round(v)) : fmt(Math.round(v))}${b ? '</b>' : ''}</td>`;
  const line = (l, f, b, keep) => { const V = C.map(c => f(c) || 0); return !keep && V.every(v => Math.abs(v) < 0.5) ? '' : `<tr class="${b ? 'tot' : ''}"><td>${b ? `<b>${l}</b>` : l}</td>${V.map(v => cell(v, b)).join('')}</tr>`; };
  const pl = `<h3>Compte de résultat</h3><table class="grid even free pl" data-limit="30">${head}${now.lines.map(([l]) => line(l, c => (c.lines.find(z => z[0] === l) || [0, 0])[1])).join('')}${line('Excédent d’exploitation', c => c.ebe, true, true)}${line('Amortissement du site', c => -c.amort)}${line('Intérêts', c => c.interest)}${line('Impôt sur les bénéfices', c => c.tax)}${line('Dividendes et loyers reçus', c => c.subs)}${line('Autres produits et charges', c => c.other)}${line('Résultat', c => c.result, true, true)}${line('Versé à ses propriétaires', c => -c.paid)}</table>`;
  const bs = `<h3>Bilan</h3><table class="grid even free pl" data-limit="30"><tr><th>Ce qu’elle a</th>${C.map(c => `<th>${c.now ? 'aujourd’hui' : `31 déc. ${c.year}`}</th>`).join('')}</tr>${line('Site, usure déduite', c => c.net)}${line('Stock invendu', c => c.stock)}${line('Parts d’autres sociétés', c => c.parts)}${line('Caisse', c => c.cash)}${line('Total', c => c.total, true, true)}<tr><th>D’où ça vient</th>${C.map(() => '<th></th>').join('')}</tr>${line('Fonds propres au début', c => c.open)}${line('Apports de l’année', c => c.capIn + c.dotIn)}${line('Résultat, moins ce qui est versé', c => c.result - c.paid)}${line('Fonds propres', c => c.equity, true, true)}${line('Prêts', c => c.loan)}${line('Obligations', c => c.notes)}${line('Découvert', c => c.over)}${line('Total', c => c.equity + c.loan + c.notes + c.over, true, true)}</table>`;
  const sales = now.lines[0][1], debt = now.loan + now.notes + now.over;
  return finTile([['Vendu', fmt(Math.round(sales))], ['Résultat', fmtSigned(Math.round(now.result)), now.result < 0 ? 'neg' : 'pos'], ['Marge', sales > 1 ? `${fmtP(now.result / sales * 100)} %` : '—'], ['Fonds propres', fmt(Math.round(now.equity)), now.equity < 0 ? 'neg' : ''], ['Dettes', fmt(Math.round(debt))], ['Caisse', fmt(Math.round(x.cash))]]) + `<div class="fin2 half"><div>${pl}</div><div>${bs}</div></div>`;
}
const firmTabs = () => `<p class="gdp-tabs">${[['', 'États financiers'], ['cash', 'Caisse']].map(([k, l]) => `<button data-action="eco-set" data-k="firmTab" data-v="${k}" class="${(ui.firmTab || '') === k ? 'active' : ''}">${l}</button>`).join(' ')}</p>`;
// Les comptes d'une société privée, au clic sur son nom
function firmCardHtml(id) {
  const x = firmById(id); if (!x) return '';
  return `<div class="card wide pcard-full bookcard">${button('card-close', '✕', 'class="close" title="Fermer (Échap)"')}<div class="pc-head"><h4>${esc(x.name)}</h4></div><div class="pc-por">${FACILITIES[x.type] ? FACILITIES[x.type].name : ''} · ${ownersText(x)}</div>${firmTabs()}${ui.firmTab === 'cash' ? cashBookHtml(x) : firmStatesHtml(x)}</div>`;
}
const firmLink = x => `<a href="#" class="lk" data-action="card-open" data-card="firm:${x.id}">${esc(x.name)}</a>`;
// La concession, en une ligne de chiffres : qui, jusqu'à quand, ce qu'il a mis et retiré, ce que l'État a touché
function concBoxHtml(C) {
  const need = concNeed(), n = v => fmt(Math.round(v)), low = C.fail ? '<span class="neg">il ne suit plus</span>' : C.low ? `<span class="warn">sous un mois d’achats, il a jusqu’au ${shortDate(C.low + CONC.cureDays)}</span>` : 'tient plus d’un mois d’achats';
  return `<h3>La concession</h3>` + kpis([['Jusqu’au', shortDate(C.end)], ['Il y a mis', n(C.who.put)], ['Il en a retiré', n(C.who.home)], ['Impôt et part de l’État', n(C.sums.tax + C.sums.fee)], ['Un mois d’achats', n(need)], ['Doit à l’Épargne', n(epOwes(state.snd))]])
    + `<p>${cap1(concName(C.who))} garde le bénéfice, moins l’impôt et ${fmt(C.fee * 100)} % pour l’État.${C.mates.length ? ` Associé${C.mates.length > 1 ? 's' : ''} : ${C.mates.map(m => `${concName(m)} (${n(m.put)})`).join(', ')}.` : ''} Caisse : ${low}. Vivres du cahier des charges : ${C.foodLow ? `<span class="warn">manquent depuis ${fmt(C.foodLow)} semaines</span>` : 'en stock ou en mer'}.</p>`;
}
// Fiche de la Société nationale de distribution : avoir (caisse, stock, mer), prévision de la demande, journal de caisse
function sndSheetHtml() {
  const snd = state.snd, sea = state.ships.filter(s => s.owner === 'snd' && s.status !== 'done').reduce((t, s) => t + s.qty * (s.unitCost || marketPrice(s.good)), 0), stock = sndStockValue();
  let html = `<div class="bureau-head">${button('open-bureau', '← Veille économique', 'data-id="holdings"')}<h2>${DISTRIBUTION.name}</h2><span class="sub">${concOf() ? `En concession à ${concName(concOf().who)}` : 'Entreprise publique'} · importe ce que le pays demande, détient les stocks et les revend</span>${button('close', '✕', 'class="close" title="Fermer"')}</div><div class="bureau-body">`;
  html += kpis([
    ['Caisse', fmt(snd.cash), snd.cash < 1000 ? 'neg' : ''], ['Stock (au coût)', fmt(stock)], ['En mer', fmt(sea)], ['Avoir total', fmt(snd.cash + stock + sea)],
    ['Capital apporté', fmt(snd.capital + (snd.recapitalized || 0) * 0)], ['Avance du Trésor', fmt(snd.advance || 0), snd.advance > 0 ? 'neg' : ''], ['Dividendes versés', fmt(snd.dividends)],
  ]);
  { const N = sndCapitalNeed(), C = concOf(), S = state.conc || {}; html += `<p>Chef : ${leaderText(snd.leader)}. ${C ? '' : (N ? recapitalizeButton(N.amount) + ' ' : '') + button('recapitalize', `Recapitaliser (+${fmt(DISTRIBUTION.recapital)} du Trésor)`) + ' ' + (S.asked && !S.offers ? `Appel ouvert : réponses le ${shortDate(S.asked + CONC.askDays)}.` : S.offers ? `Des offres attendent au ${goBtn('parapheur', 'governor')}.` : !founded('commerce') ? '' : monopoleLaw() === 'concession' ? button('conc-call', 'Chercher un concessionnaire') : `La loi la garde à l’État. ${lawsLink('Loi sur les importations')}`)}</p>`; if (C) html += concBoxHtml(C); }
  html += note(`Avoir = caisse + stock + cargaisons en mer. S’il monte, la Société gagne de l’argent même quand sa caisse baisse : elle a acheté du stock. Elle revend au coût rendu, charrette comprise jusqu’à son entrepôt, plus ${fmt(sndMargin() * 100)} %${concOf() ? '' : ', et verse au Trésor le dividende sur sa marge'}.`);
  const rules = Object.entries(snd.rules || {}).filter(([, R]) => R.rule).sort((x, y) => (y[1].rule === 'flux') - (x[1].rule === 'flux') || (((state.spread || {})[y[0]] || {}).demandMonth || 0) - (((state.spread || {})[x[0]] || {}).demandMonth || 0));
  html += '<h3>Raisons d’importer, ou non</h3>';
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
  html += note(`Elle n’importe plus sur ses ventes. Un bien produit dans le pays : elle n’importe que le manque de la bourse (volume demandé moins volume offert, ramené au volume demandé : le spread), quand il dépasse ${fmt(SPREAD.threshold * 100)} % (${fmt(SPREAD.foodThreshold * 100)} % pour les vivres) depuis ${fmt(SPREAD.importAfterWeeks)} semaines de suite et que la réserve de ce bien est vide ou n’existe pas ; elle commande alors le manque d’un mois et la durée du trajet. Un bien que personne ne produit (les outils) : un flux régulier, le quart de l’écart chaque semaine entre son stock visé (la demande moyenne de la bourse sur 3 mois, pour le délai de ses dernières livraisons plus un mois) et ce qu’elle a, stock et en mer ; la première fois, elle attend un mois pour voir les offres de la bourse. La demande de la bourse compte celle des commerçants. Un bien promis à un pays étranger ne compte que pour ce que le pays en produit. Les vivres et les outils passent d’abord ; toute autre commande prend au plus le tiers de la caisse. Quand les familles ne mangent pas à leur faim, elle importe les vivres sans attendre.`);
  const rows = Object.entries(snd.stock).filter(([, q]) => q > 0.01).map(([g, q]) => [g, q, q * (snd.avg[g] || marketPrice(g)), weeklyUse(g)]).sort((a, b) => b[2] - a[2]);
  html += '<h3>Stocks</h3>' + (rows.length ? '<table class="grid"><tr><th>Bien</th><th>Quantité</th><th>Valeur (au coût)</th><th>Couverture</th></tr>' + rows.map(([g, q, v, u]) => `<tr><td>${GOODS[g].name}</td><td>${qtyLabel(g, q)}</td><td>${fmt(v)}</td><td>${u > 0 ? fmt(q / u) + ' sem.' : '<span class="warn">rien ne se vend</span>'}${(snd.clearance || {})[g] ? ` <span class="stamp amber">Soldé −${fmt(snd.clearance[g] * 100)} %</span>` : ''}</td></tr>`).join('') + '</table>' + note(`Un stock qui dort (plus de ${fmt(DISTRIBUTION.clearanceWeeks)} semaines de ventes) est soldé : vendu ${fmt(DISTRIBUTION.clearanceDiscount * 100)} % moins cher, pour libérer la caisse.`) : note('Aucun stock.'));
  html += '<h3>Ses entrepôts</h3>' + warehouseTableHtml(warehouses().filter(w => ['snd', 'cap', 'border'].includes(whOwner(w)) && !(portAt(w) && whOwner(w) === 'port')));
  html += plHtml(snd, 'snd') + cashBookHtml(snd);
  return html + '</div>';
}
// Les entrepôts d'un propriétaire, sur sa fiche : ce qu'ils reçoivent, leurs réserves, et l'agrandissement
function warehouseTableHtml(L) {
  if (!L.length) return note('Aucun entrepôt : elle garde ses stocks au port.');
  return `<table class="grid even free lt"><tr><th>Entrepôt</th><th>Rempli</th><th>Vocation</th><th>Biens et réserves</th><th>Bâtiment</th></tr>${L.map(w => `<tr><td>${esc(w.name)}${codeBeside(w)}</td><td class="${stockTons(w) > capacityOf(w) * 0.9 ? 'neg' : ''}">${eN(stockTons(w))} / ${eN(capacityOf(w))} t</td><td>${warehouseVocationCell(w)}</td><td>${warehouseSummary(w)}${whPrivate(w) ? '' : `<br>${button('card-open', 'Biens et réserves', `data-card="wh:${w.id}"`)}`}</td><td>${warehouseExpandCell(w)}</td></tr>`).join('')}</table>`;
}
// Autorité portuaire : le dernier mois complet de son compte de résultat (sinon le mois en cours), et un cumul sur l'historique gardé
const portPlLast = a => (a.pl && a.pl.hist && a.pl.hist[0]) || (a.pl && a.pl.month) || {};
// Fiche d'une autorité portuaire : une entreprise publique par port (personne morale, caisse, compte de résultat, croissance de ses quais)
function portAuthSheetHtml(depotId) {
  const P = allPorts().find(x => x.depotId === depotId), d = depotById(depotId);
  if (!P || !d) return `<div class="bureau-head">${button('open-bureau', '← Veille économique', 'data-id="holdings"')}<h2>Port disparu</h2>${button('close', '✕', 'class="close" title="Fermer"')}</div>`;
  const a = centralState().accts['port:' + depotId] || { cash: 0, advance: 0 }, cost = portQuayCost(PORT_EXPAND.kind), use = P.quayUse || 0, F = portFig(P), l = portPlLast(a);
  const html = `<div class="bureau-head">${goBtn('← Les ports', 'transport', 'Ports')}<h2>${esc(d.name)}</h2><span class="sub">Société de gestion du port, ${bodyOpen('infra') ? 'à la Société des infrastructures logistiques' : 'à l’État'} · ${fmt(portQuays(P))} quai${portQuays(P) > 1 ? 's' : ''} · ${cityName(d)}</span>${button('close', '✕', 'class="close" title="Fermer"')}</div><div class="bureau-body"><h3>Aperçu</h3>`;
  const lim = quayLimit(P), building = state.projects.some(p => ['port', 'jetty', 'wildQuay'].includes(p.type) && p.x === d.x && p.y === d.y && ['active', 'queued', 'planned'].includes(p.status));
  const grow = portQuays(P) >= lim ? 'la côte ne permet plus de quai' : building ? 'un quai est en chantier' : use >= PORT_EXPAND.growFill ? `saturé depuis ${fmt(P.fillWeeks || 0)} semaine${(P.fillWeeks || 0) > 1 ? 's' : ''} sur ${fmt(PORT_EXPAND.growWeeks)} ; ${a.cash >= cost ? 'la caisse couvre un quai' : `il manque ${fmt(Math.round(cost - a.cash))} à la caisse`}` : `rien à bâtir, sous ${fmtP(PORT_EXPAND.growFill * 100)} %`;
  const head = finTile([['Caisse', fmt(Math.round(a.cash)), a.cash < 0 ? 'neg' : ''], ['Résultat du mois', fmtSigned(Math.round(F.inc - F.pay)) || '0', F.inc < F.pay ? 'neg' : ''], ['Débit par semaine', `${eN(F.cap)} t`], ['Quais utilisés', `${fmtP(use * 100)} %`, use >= PORT_EXPAND.growFill ? 'neg' : ''], ['Navires en attente', F.wait.length ? fmt(F.wait.length) : 'aucun', F.wait.length ? 'neg' : ''], ['Docks remplis', `${fmtP(stockTons(d) / (capacityOf(d) || 1) * 100)} %`, P.full ? 'neg' : '']]);
  const one = `<h4>Ce qu’il gagne, le mois dernier</h4><table>${row('Droits de quai', eN(l.dues || 0))}${row('Droits de stationnement', eN(l.holdFees || 0))}${row('Marchandises saisies, vendues', eN(l.liquidations || 0))}${row('Paie des dockers', eN(-(l.dockers || 0)))}${debtOn('mgmt:' + depotId) >= 1 ? row('Intérêts et dette rendue', eN(-((l.interest || 0) + (l.repaid || 0)))) + row('Dette de ses quais', eN(debtOn('mgmt:' + depotId))) : ''}${row('Rendu au Trésor', eN(l.reversed || 0))}${(a.advance || 0) >= 1 ? row('Avance du Trésor, à rendre', `<span class="warn">${eN(a.advance)}</span>`) : ''}</table>`;
  const two = `<h4>Son activité</h4><table>${row('Dockers', fmtP(portDockers(P)))}${row('Droit de déchargement', `${fmt(quayFeePerT(P))} par tonne`)}${row('Un quai de plus', grow)}</table>${allPorts().length > 1 ? `<p>${demolishPortBtn(P)}</p>` : ''}`;
  return html + head + finSplit(one, two, 'half') + `<h3>Quais</h3>${portQuaysHtml(P)}<h3>Docks</h3>${finTile([['En stock', `${eN(stockTons(d))} t`], ['Place', `${eN(capacityOf(d))} t`]])}<p>${warehouseExpandCell(d)}</p>${d.id === portDepot().id ? `<p>${warehouseSummary(d)} ${button('card-open', 'Biens et réserves', `data-card="wh:${d.id}"`)}</p>` : ''}` + plHtml(a, 'port') + cashBookHtml(a) + '</div>';
}
// Fiche de la Société nationale de transport
function sntSheetHtml() {
  const T = state.snt;
  let html = `<div class="bureau-head">${button('open-bureau', '← Veille économique', 'data-id="holdings"')}<h2>${NATIONAL_TRANSPORT.name}</h2><span class="sub">Entreprise publique · charrettes, charretiers, charroi facturé</span>${button('close', '✕', 'class="close" title="Fermer"')}</div><div class="bureau-body">`;
  const L = T.lastWeek || { revenue: 0, wages: 0 }, m = WEEKS_PER_MONTH, F = state.transports, blk = F.filter(o => o.blocked), run = cartsInService();
  html += finTile([['Charrettes', fmt(totalCarts())], ['En route', `${fmtP(run > 0 ? (T.busyCarts || 0) / run * 100 : 0)} %`], ['Charroi facturé par mois', eN(L.revenue * m)], ['Marge par mois', fmtSigned(Math.round((L.revenue - L.wages) * m)) || '0', L.revenue < L.wages ? 'neg' : 'pos'], ['Caisse', eN(T.cash), T.cash < 0 ? 'neg' : ''], ['Livraisons bloquées', blk.length ? fmt(blk.length) : 'aucune', blk.length ? 'neg' : '']]);
  html += `<p>${button('recapitalize-ent', `Recapitaliser (+${fmt(ENT_RECAP)} du Trésor)`, 'data-type="snt"')}</p>`;
  const W = warehouses().filter(w => (w.carts || 0) >= 1 || w.blockedWeeks).sort((a, b) => (b.blockedWeeks || 0) - (a.blockedWeeks || 0) || (b.carts || 0) - (a.carts || 0));
  const parc = `<h4>Emplacement de ses charrettes</h4><table class="grid even free" data-limit="12"><tr><th>Entrepôt</th><th>Charrettes</th><th>Occupées</th><th>Tonnes par semaine</th><th></th></tr>${W.map(w => `<tr><td>${esc(w.name)}</td><td>${fmt(w.carts || 0)}</td><td>${fmtP((w.cartsUsed || 0) / Math.max(1, cartsInService(w)) * 100)} %</td><td>${eN(cartCapacityWeek(w))}</td><td>${w.blockedWeeks ? `<span class="warn">saturé depuis ${fmt(w.blockedWeeks)} sem.</span>` : ''}</td></tr>`).join('')}</table><p class="sub">Une charrette libre part de l’entrepôt le plus proche. Quand il n’en a plus, une autre vient d’un entrepôt à moins de ${fmt(NATIONAL_TRANSPORT.reachDays)} jours de route.</p>`;
  // Un bien vers un même entrepôt : une ligne, quel que soit le nombre d'ordres
  const by = {}; for (const o of F) { const k = o.good + ':' + o.to, x = by[k] = by[k] || { g: o.good, to: o.to, q: 0, road: 0, why: '' }; x.q += o.qty; x.road += sumQty(state.inTransit, t => t.order === o.id); if (o.blocked) x.why = o.blocked; }
  const G = Object.values(by).sort((a, b) => !!b.why - !!a.why || (b.q + b.road) * GOODS[b.g].tons - (a.q + a.road) * GOODS[a.g].tons);
  const flows = `<h4>Ce qu’elle transporte</h4>${G.length ? `<table class="grid even free" data-limit="9"><tr><th>Bien</th><th>Vers</th><th>À prendre</th><th>En route</th><th></th></tr>${G.map(x => `<tr><td>${GOODS[x.g].name}</td><td>${esc(depotById(x.to).name)}</td><td>${x.q >= 0.05 ? `${eQ(x.q)} <small>${GOODS[x.g].unit}</small>` : '—'}</td><td>${x.road >= 0.05 ? `${eQ(x.road)} <small>${GOODS[x.g].unit}</small>` : '—'}</td><td>${x.why ? `<span class="warn" title="${esc(x.why)}">${/stock vide|ni dans/.test(x.why) ? 'rien à charger' : /route est pleine/.test(x.why) ? 'route pleine' : /charrette/.test(x.why) ? 'manque de charrettes' : 'attend'}</span>` : ''}</td></tr>`).join('')}</table>` : '<p>Aucun transport en cours.</p>'}`;
  html += finSplit(parc, flows, 'half') + transportHtml();
  html += plHtml(T, 'snt') + cashBookHtml(T);
  return html + '</div>';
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
  // Une ligne par famille, ses réglages ; les biens de la famille choisie sont à droite (24 décembre 2026 : les lignes groupées se décalaient)
  const seen = surveyed(), F = Object.keys(TRADE_FAMILIES).filter(f => famImports(f).length), cur = F.includes(ui.polFam) ? ui.polFam : F[0];
  const real = g => { const b = (state.importBlocked || {})[g]; return b && !/^en attente/.test(b) ? b : ''; };
  const rows = F.map(f => { const P = famPolicy(f), reg = P.regime || 'open', bad = famImports(f).filter(real).length;
    return `<tr class="${f === cur ? 'on' : ''}"><td><a href="#" class="lk" data-action="eco-set" data-k="polFam" data-v="${f}">${TRADE_FAMILIES[f].name}</a></td><td><select data-policy-regime="${f}">${Object.entries(TRADE_POLICY.regimes).map(([k, n]) => `<option value="${k}" ${k === reg ? 'selected' : ''}>${n}</option>`).join('')}</select></td>`
      + `<td>${reg === 'capped' ? `<input type="number" min="0" step="100" value="${Math.round(P.cap || 0)}" data-policy-cap="${f}" class="small wide">` : '—'}</td><td>${famUsed(f) ? fmt(Math.round(famUsed(f))) : '—'}</td><td>${fmt((P.duty == null ? customsRate() : P.duty) * 100)} %</td>`
      + `<td><input type="number" min="0" max="${TRADE_POLICY.maxSafetyWeeks}" step="1" value="${P.safetyWeeks || 0}" data-policy-weeks="${f}" class="small" title="semaines de consommation gardées au port"></td><td>${bad ? `<span class="warn">${fmtP(bad)} bloqué${bad > 1 ? 's' : ''}</span>` : '—'}</td></tr>`; }).join('');
  const P = famPolicy(cur), goods = famImports(cur).map(g => `<tr><td>${GOODS[g].name}</td><td>${eQ(goodNeed(g).imp)} <small>${GOODS[g].unit}</small></td>${seen ? `<td class="${stockCover(g) !== null && stockCover(g) < 2 ? 'warn' : ''}">${stockCoverText(g)}</td>` : ''}<td>${P.safetyWeeks ? qtyLabel(g, P.safetyWeeks * weeklyUse(g)) : '—'}</td></tr>${real(g) ? `<tr class="sub-row"><td colspan="${seen ? 4 : 3}"><span class="warn">${real(g).replace(/^./, c => c.toUpperCase())}</span></td></tr>` : ''}`).join('');
  return `<div class="fin2 wide"><div><table class="grid even"><tr><th>Famille</th><th title="${esc(TRADE_REGIME_TIP)}">Régime</th><th title="Valeur importée au plus par mois, au prix mondial.">Plafond</th><th>Importé ce mois</th><th>${goBtn('Douane', 'finance', 'Fiscalité et douanes')}</th><th title="Semaines de consommation du pays gardées au port.">Stock gardé</th><th>État</th></tr>${rows}</table></div>`
    + `<div><h3>${TRADE_FAMILIES[cur].name}</h3><table class="grid even"><tr><th>Bien</th><th>Importé par mois</th>${seen ? '<th>Le stock tient</th>' : ''}<th>Gardé au port</th></tr>${goods}</table></div></div>`;
}
const TRADE_REGIME_TIP = 'Ouvert : on importe ce qui manque.\nPlafonné : une valeur au plus par mois, dérogations comprises.\nFermé : plus rien n’entre, sauf les contrats signés et ce que l’État commande.';
// Ce que fait chaque vocation (vérifié dans whAccepts, takesOutput, outputDestination, merchantWarehouses et les sources des transports) :
// la vocation décide de ce qui ENTRE dans l'entrepôt, pas de qui peut y PRENDRE
const WAREHOUSE_VOCATION_HELP = {
  mixed: 'Garde le stock de la Société de distribution et les réserves que vous fixez. Les commerçants y achètent.',
  distrib: 'Garde les réserves que vous fixez, remplies par charrettes depuis le stock du pays. Les commerçants y achètent.',
  goods: 'Garde le stock et les réserves des seuls biens choisis, aucun autre. Les commerçants y achètent ces biens.',
};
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
  let html = `<div class="card wide wh-card">${button('card-close', '✕', 'class="close" title="Fermer (Échap)"')}<div class="card-head"><b>Biens et réserves : ${w.name}</b> <small>(${w.name.includes(cellName(w)) ? 'entrepôt' : cellName(w)}${P ? ', entrepôt du port d’arrivée' : ' · ' + WAREHOUSE_VOCATIONS[v].toLowerCase()})</small></div>`;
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
