'use strict';
// Rasi – interface : le parapheur du Gouverneur (refait le 22 décembre 2026). Une page dans le cadre du jeu : les sujets en onglets, la lettre à gauche,
// ce qu'on peut faire et les totaux à droite ; les archives des décisions.

const PARA_UI = { mapSpan: 4 };
const PARA_STANCE = { pour: ['Pour', 'st-pour'], contre: ['Contre', 'st-contre'], 'réservé': ['Réservé', 'st-reserve'] };
// ---------- La carte des environs d'une case ----------
function paraMapSvg(x, y) {
  const S = PARA_UI.mapSpan, n = 2 * S + 1, k = 22;
  let s = `<svg viewBox="0 0 ${n * k} ${n * k}" class="para-map" role="img" aria-label="Environs de la case ${esc(cellName({ x, y }))}">`;
  for (let j = -S; j <= S; j++) for (let i = -S; i <= S; i++) {
    const c = cellAt(x + i, y + j), px = (i + S) * k, py = (j + S) * k;
    s += `<rect x="${px}" y="${py}" width="${k}" height="${k}" fill="${c ? rgb(TERRAINS[c.bank].color, 1.05) : '#d8d2c0'}" stroke="rgba(30,36,48,0.12)"/>`;
  }
  const px = S * k, py = S * k;
  return s + `<rect x="${px}" y="${py}" width="${k}" height="${k}" fill="none" stroke="#9c2a1f" stroke-width="3"/></svg>`;
}
// ---------- Les sortes de pièces : un nom, une couleur (la légende de la page) ----------
const PF_SORTS = {
  urgent: { band: 'Dépêche urgente', leg: 'urgence', color: '#b23a2e' }, mensuel: { band: 'Rapport mensuel', leg: 'mensuel', color: '#2f5a7a' }, fonct: { band: 'Rapport de fonctionnement', leg: 'ministères', color: '#3e5a34' },
  budget: { band: 'Budget de l’État', leg: 'budget', color: '#2b2b2b' },
  pros: { band: 'Note de prospective', leg: 'prospective', color: '#8f671f' }, diplo: { band: 'Offre d’un pays', leg: 'diplomatie', color: '#5b3d68' }, courant: { band: 'Affaire courante', leg: 'courant', color: '#4a5260' },
  conseil: { band: 'Conseil local', leg: 'conseil', color: '#7a4a2e' }, tutelle: { band: 'Mandat de la tutelle', leg: 'tutelle', color: '#2f7a74' }, justice: { band: 'Affaire de justice', leg: 'justice', color: '#5b3d68' },
};
const PF_CODES = { finance: 'Fi', works: 'TP', economy: 'Éc', holdings: 'VÉ', council: 'CL', tutelle: 'CT', industry: 'In', agriculture: 'Ag', research: 'Re', commerce: 'Co', transport: 'Tr', interior: 'It', health: 'Sa', defense: 'Dé', foreign: 'RE', justice: 'Ju', school: 'IP', governor: 'Ca' };
const pfSortOf = p => p.sort || { works: 'mensuel', brief: 'mensuel', notes: 'fonct', report: 'fonct', correctif: 'fonct', council: 'conseil', offer: 'diplo' }[p.kind] || (['country', 'renewal'].includes(p.genre) ? 'diplo' : p.genre === 'defense' ? 'urgent' : 'courant');
const pfButton = (action, label, attrs = '', main = false) => button(action, label, `${attrs} class="${main ? 'pf-main' : 'pf-btn'}"`);
const pfSec = (title, html) => html ? `<section><h5>${title}</h5>${html}</section>` : '';
const pfRows = rows => rows.length ? `<dl>${rows.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${b}</dd>`).join('')}</dl>` : '';
// Un choix en carte : ce qu'il fait, quand, ce qu'il coûte ; `act` : son bouton
const pfChoice = (label, sub, text, act, on = false) => `<div class="pf-choice${on ? ' on' : ''}"><div class="pf-ch"><b>${esc(label)}</b>${act}</div>${sub ? `<small>${esc(sub)}</small>` : ''}${text ? `<p>${esc(text)}</p>` : ''}</div>`;
const pfMoney = o => [o.when, o.cost >= 1 ? `coût ${fmt(Math.round(o.cost))}` : '', o.month >= 1 ? `${fmt(Math.round(o.month))} par mois${o.monthBy ? ', payés par ' + o.monthBy : ''}` : o.month <= -1 ? `rapporte ${fmt(Math.round(-o.month))} par mois` : ''].filter(Boolean).join(' · ');

// ---------- Les choix retenus : ceux que le ministre conseille au départ, puis ceux du joueur ----------
function pfPicked(key, options) {
  const S = ui.paraSel = ui.paraSel || {};
  if (!S[key]) S[key] = options.filter(o => o.on && !o.why).map(o => o.id);
  return S[key].filter(id => options.some(o => o.id === id && !o.why));
}
function pfToggle(key, id) {
  const p = parapheurQueue().find(x => x.key === key), B = p && paraBuild(p), O = B && (B.aff ? B.aff.options : affWorksOptions()), o = O && O.find(x => x.id === id);
  if (!o || o.why) return;
  const L = pfPicked(key, O);
  ui.paraSel[key] = L.includes(id) ? L.filter(x => x !== id) : [...L.filter(x => { const y = O.find(z => z.id === x); return !o.x || y.x !== o.x; }), id]; // un seul choix par groupe exclusif
}
function pfOptionsHtml(key, options) {
  const L = pfPicked(key, options);
  return options.map(o => pfChoice(o.label, pfMoney(o), o.why ? `${o.text} ${o.why}` : o.text, `<button data-action="para-choose" data-key="${esc(key)}" data-o="${esc(o.id)}" class="pf-tick${L.includes(o.id) ? ' on' : ''}" ${o.why ? 'disabled' : ''} aria-pressed="${L.includes(o.id)}"><i></i>${L.includes(o.id) ? 'Retenu' : o.why ? 'Impossible' : 'Retenir'}</button>`, L.includes(o.id))).join('');
}
function pfTotals(key, options) {
  const L = options.filter(o => pfPicked(key, options).includes(o.id)), sum = (f, k) => L.filter(f).reduce((t, o) => t + (o[k] || 0), 0);
  const now = sum(o => !o.build, 'cost'), build = sum(o => o.build, 'cost'), month = sum(o => !o.monthBy, 'month'), rows = [['Retenu', L.length ? `${fmt(L.length)} choix` : 'aucun choix']];
  rows.push(['Tout de suite', now >= 1 ? fmt(Math.round(now)) : 'rien à payer']);
  if (build >= 1) rows.push(['En chantiers', `${fmt(Math.round(build))}, payés au fil des travaux`]);
  if (Math.abs(month) >= 1) rows.push(['Chaque mois', month > 0 ? fmt(Math.round(month)) : `${fmt(Math.round(-month))} de mieux`]);
  rows.push(['En caisse', fmt(Math.round(Math.max(0, state.treasury)))]);
  return { n: L.length, rows };
}

// ---------- Les pièces d'un seul geste : dossiers, offres, conseil. Chaque décision a sa carte et son bouton ----------
function pfDecisions(p) {
  const id = `data-id="${p.id}"`;
  if (p.kind === 'dossier') {
    const d = p.d, loss = d.type === 'entLoss' && d.effect.split(/ (?=Réduire : |Fermer )/); // l'entreprise en perte : un texte par choix
    return pfChoice(d.acceptLabel || 'Accepter', loss ? 'le Trésor verse' : d.type === 'visit' ? 'la délégation attend votre réponse' : [d.delay, d.cost ? `coût ${fmt(Math.round(d.cost))}` : 'sans coût'].filter(Boolean).join(' · '), loss ? paraUp(loss[0].replace(/^Subventionner : /, '')) : paraUp(d.effect), pfButton('dossier-accept', d.acceptLabel || 'Accepter', id, true))
      + pfChoice(d.refuseLabel || 'Refuser', d.noPenalty ? '' : 'le ministre perdra confiance', loss && loss[1] ? paraUp(loss[1].replace(/^Réduire : /, '')) : d.refusal, pfButton('dossier-refuse', d.refuseLabel || 'Refuser', id))
      + pfChoice('Reporter', `${fmt(DOSSIER.postponeWeeks)} semaines`, loss ? 'La perte continue d’ici là.' : 'Le dossier reviendra tel quel, si la situation n’a pas changé.', pfButton('dossier-postpone', 'Reporter', id));
  }
  if (p.kind === 'council') {
    const act = (label, what, main) => pfButton('council-paper', label, `${id} data-do="${what}"`, main), t = p.src.type, S = p.src.seat && COUNCIL_SEATS[p.src.seat];
    if (t === 'lettre') return pfChoice('Lui répondre', 'sans coût', `Le siège ${S.of} saura que vous l’avez lu.`, act('Répondre', 'reponse', true)) + pfChoice('Aller plus loin', 'une démarche sur trois', 'Une audience, un point cédé ou une promesse, à la page Session.', goBtn('Ouvrir', 'council', undefined, undefined, 'Session'));
    if (t === 'voeu') return pfChoice('Y faire droit', 'tout de suite, par ordonnance', 'La loi change et s’inscrit au registre.', act('Accorder', 'oui', true)) + pfChoice('Refuser', '', `Le siège ${S.of} s’en souviendra.`, act('Refuser', 'non'));
    if (t === 'avis') return pfChoice(p.src.ok ? 'Signer la loi' : 'Signer malgré l’avis', 'tout de suite', p.src.ok ? 'Vous suivez le conseil.' : 'Ceux qui ont voté contre s’en souviendront.', act('Signer', 'oui', p.src.ok)) + pfChoice('Renoncer', '', p.src.ok ? 'La loi ne change pas, et le siège qui la portait le prend mal.' : 'Vous suivez le conseil : la loi ne change pas.', act('Renoncer', 'non', !p.src.ok));
  }
  if (p.kind === 'conc') return p.rows.map(r => pfChoice(paraUp(r.title), bureauName(r.ministry), '', `<span>${button('conc-decide', 'Accorder', `data-id="${r.id}" data-choice="accept" class="pf-btn"`)} ${button('conc-decide', 'Refuser', `data-id="${r.id}" data-choice="refuse" class="pf-btn"`)}</span>`)).join('');
  return '';
}
// Où le ministère traite la pièce, s'il y a une page
function paraLinkHtml(p) {
  if (p.kind === 'dossier' && SECRETARIATS[p.ministry]) { const sec = DOSSIER_SEC[p.d.type] || 'Secrétariat général'; return button('open-sec', `Voir : ${bureauName(p.ministry)}`, `data-id="${p.ministry}" data-sec="${esc(sec)}" class="pf-btn"`); }
  if (p.kind === 'council') return p.law ? button('goto', 'Lire la loi', `data-id="council" data-page="Lois" data-law="${p.src.law}" class="pf-btn"`) : goBtn('Voir les lois', 'council', undefined, undefined, 'Lois');
  if (p.kind === 'offer') return goBtn('Voir les offres', 'foreign', 'Offres');
  if (p.kind === 'works') return goBtn('Voir les chantiers', 'construction', undefined, undefined, 'Projets');
  if (p.kind === 'aff') return goBtn('Voir ' + (p.ministry === 'governor' ? 'le Cabinet' : 'le ministère'), p.ministry);
  return '';
}
const PF_STANCE = { pour: 'pour', contre: 'contre', 'réservé': 'réservé' };
const pfAvis = p => pfRows((p.stakes || []).filter(s => s.who !== bureauName(p.ministry)).slice(0, 5).map(s => [s.who, `<b class="${(PARA_STANCE[s.stance] || ['', ''])[1]}">${PF_STANCE[s.stance] || ''}</b> : ${esc(s.line.charAt(0).toLowerCase() + s.line.slice(1))}`]));
const pfSign = (m, bye = '') => { const L = ministerOf(m) || ministerOf(deskOf(m)); return L ? `<footer>${bye ? `« ${esc(bye)} »<br>` : ''}${esc(L.name)}, ${m === 'governor' ? 'chef de cabinet' : 'ministre ' + duMinistere(ministerOf(m) ? m : deskOf(m))}</footer>` : ''; };
const pfWho = (p, w) => `${p.ministry === 'governor' ? (p.kind === 'council' ? 'Conseil local' : 'Cabinet') : bureauName(p.ministry)}${w ? `, avec ${bureauName(w)}` : ''} · ${shortDate(p.day)}`;
// ---------- L'offre d'un pays : leurs conditions, les nôtres, dans la pièce (le moteur de négociation des Relations extérieures) ----------
// o : l'offre (rapportée par une mission, ou portée par une délégation : dos est alors son dossier)
function pfOffer(p) {
  const dos = p.kind === 'dossier' ? p.d : null, o = dos ? dos.data.offer : p.src, t = offerTerms(o), name = MARKETS[o.country].name, G = o.good && GOODS[o.good], K = o.known || {};
  const inp = (k, v, step = 1, u = '') => `<input type="number" step="${step}" value="${v}" data-cf="${k}">${u ? ` <small>${u}</small>` : ''}`, r1 = v => Math.round(v * 10) / 10;
  const rows = o.kind === 'buyer' ? [['Prix', fmt(Math.round(t.price)), inp('price', Math.round(t.price))], ['Volume', cargo(o.good, Math.round(t.monthly)), inp('monthly', Math.round(t.monthly), 1, G.unit + ' par mois')], ['Durée', `${fmt(t.months)} mois`, inp('months', t.months, 6, 'mois')], ['Préavis', `${fmt(t.notice)} mois`, inp('notice', t.notice, 1, 'mois')]]
    : o.kind === 'supplier' ? [['Prix', fmt(t.factor * G.importPrice), inp('factor', Math.round(t.factor * 100), 1, `% du prix de référence, ${fmt(G.importPrice)}`)], ['Volume', cargo(o.good, Math.round(t.monthly || 1)), inp('monthly', Math.round(t.monthly || 1), 1, G.unit + ' par mois')], ['Durée', `${fmt(t.months)} mois`, inp('months', t.months, 6, 'mois')]]
    : o.kind === 'loan' ? [['Montant', fmt(t.amount), inp('amount', t.amount, 500)], ['Taux', `${fmt(r1(t.rate * 100))} %`, inp('rate', r1(t.rate * 100), 0.1, '% par an')], ['Durée', `${fmt(t.years)} ans`, inp('years', t.years, 1, 'ans')], ['Garantie', esc(guaranteeText(o.guarantee)), `<select data-cf="guarantee">${[['customs', 'part de la douane'], ['export', 'exportation à prix réduit'], ['inKind', 'remboursement en nature']].filter(([k]) => k === 'customs' || Object.keys(MARKETS[o.country].buys).length).map(([k, l]) => `<option value="${k}" ${k === t.guarantee ? 'selected' : ''}>${l}</option>`).join('')}</select>${Object.keys(MARKETS[o.country].buys).length ? ` <select data-cf="good" title="Le bien de la garantie">${Object.keys(MARKETS[o.country].buys).map(g => `<option value="${g}" ${g === t.good ? 'selected' : ''}>${GOODS[g].name.toLowerCase()}</option>`).join('')}</select>` : ''}`]]
    : o.kind === 'transit' ? [['Droit', `${fmt(r1(t.fee * 100))} %`, inp('fee', r1(t.fee * 100), 0.5, '%')], ['Durée', `${fmt(t.years)} ans`, inp('years', t.years, 1, 'ans')], ['Plafond', t.cap ? `${fmt(t.cap)} t par mois` : 'aucun', inp('cap', t.cap || 0, 10, 't par mois, 0 : sans')]]
    : [['Durée', `${fmt(t.years)} ans`, inp('years', t.years, 1, 'ans')]];
  const open = !o.locked && !o.pending, round = (o.round || 0) + 1;
  // Ce que l'offre pèse, et ce que nous en pensons
  const weigh = [], think = [];
  if (o.kind === 'buyer') {
    const n = contractNeeds(o.good, t.monthly), usual = exportPrice(o.good, o.country), tons = t.monthly * G.tons, quay = nominalQuay() * WEEKS_PER_MONTH;
    const gm = goodMonth(o.good), due = state.contracts.filter(k => k.good === o.good && k.endDay > state.day && k.id !== o.renewOf).reduce((s, k) => s + k.monthly, 0), left = Math.max(0, n.prod - gm.use - due); // ce qui reste à vendre, une fois le pays servi et les autres contrats tenus
    weigh.push(['Production', n.prod >= 0.5 && (gm.use >= 0.5 || due >= 0.5) ? `nous en sortons ${affQ(o.good, n.prod)} par mois ; le pays en prend ${affQ(o.good, gm.use)}${due >= 0.5 ? `, ${affQ(o.good, due)} sont déjà promis` : ''} : ${left >= t.monthly ? 'le contrat est couvert' : left < 0.5 ? 'il ne reste rien à vendre' : `il ne reste que ${affQ(o.good, left)}`}` : n.cover >= 1 ? `nous en sortons ${affQ(o.good, n.prod)} par mois : le contrat est couvert` : n.prod < 0.5 ? 'nous n’en produisons presque rien aujourd’hui' : `nous n’en sortons que ${affQ(o.good, n.prod)} par mois`]);
    if (n.cover < 1 && n.workers) weigh.push(['Travail', `environ ${fmtP(n.workers)} ouvriers pour le servir`]);
    weigh.push(['Port', quay > 0 ? `${fmt(Math.round(tons))} t par mois, ${fmt(Math.round(tons / quay * 100))} % de nos quais` : 'aucun quai pour charger']);
    think.push(t.price < usual * 0.95 ? `Le prix est bas : ce pays paie d’ordinaire ce bien autour de ${fmt(Math.round(usual))}.` : t.price > usual * 1.05 ? `Le prix est bon : d’ordinaire, ce pays paie autour de ${fmt(Math.round(usual))}.` : 'Le prix est celui que ce pays paie d’ordinaire.');
    if (left < t.monthly * 0.8) think.push(`Un mois mal livré coûte une pénalité : demandez moins de volume, ou un préavis plus long, jusqu’à ${fmt(NEGOTIATION.noticeMonths[1])} mois.`);
  } else if (o.kind === 'supplier') {
    const land = (G.importPrice * t.factor + ROUTES[o.country].freightPerTon * G.tons) * (1 + customsGood(o.good)), mk = marketPrice(o.good), b = goodMonth(o.good);
    weigh.push(['Rendu à Rasi', `${fmt(Math.round(land))} l’unité, contre ${fmt(Math.round(mk))} sur notre marché`]); weigh.push(['Besoin', `le pays en consomme ${affQ(o.good, Math.max(b.use, b.imp))} par mois`]);
    think.push(land < mk * 0.98 ? 'C’est moins cher que ce que nous payons aujourd’hui.' : 'Ce n’est pas moins cher que notre marché : l’intérêt serait la régularité.');
  } else if (o.kind === 'loan') {
    const y = gdpYear(); weigh.push(['Mensualité', `${fmt(Math.round(loanMonthly(t.amount, t.rate, t.years)))} pendant ${fmt(t.years * 12)} mois`]); weigh.push(['À la fin', `${fmt(Math.round(loanMonthly(t.amount, t.rate, t.years) * t.years * 12))} rendus en tout`]);
    if (y > 0) weigh.push(['Dette', `${fmt(Math.round(publicDebt() / y * 100))} % du PIB aujourd’hui, ${fmt(Math.round((publicDebt() + t.amount) / y * 100))} % après`]);
    think.push(monthlyBalance() < 0 ? 'Nos comptes sont déjà en déficit : cet argent achète du temps, pas une solution.' : 'Nos comptes peuvent porter cette mensualité.');
  } else weigh.push(['Durée', `${fmt(t.years)} ans`]);
  const learnt = [K.maxPrice && `ne paiera pas plus de ${fmt(Math.round(K.maxPrice))}`, K.minFactor && `ne descendra pas sous ${fmt(K.minFactor * G.importPrice)}`, K.maxVol && `s’arrête à ${affQ(o.good, K.maxVol)} par mois`, K.minRate && `ne prêtera pas sous ${fmt(r1(K.minRate * 100))} %`, K.maxAmount && `ne prêtera pas plus de ${fmt(Math.round(K.maxAmount))}`, K.minFee && `veut au moins ${fmt(r1(K.minFee * 100))} %`].filter(Boolean);
  if (learnt.length) think.push(`Nous savons maintenant que ${name} ${learnt.join(', et ')}.`);
  else if (open) think.push((state.relations[o.country] ?? 50) >= 60 ? 'La relation est bonne : il y a de la marge pour demander mieux.' : (state.relations[o.country] ?? 50) < 40 ? 'La relation est froide : demandez peu, il refusera vite.' : 'Demandez un peu mieux, sans excès : au-delà d’un cinquième d’écart, il refuse.');
  const log = (o.log || []).filter(x => x.answer).map(x => [`Tour ${fmt(x.round)}`, `nous : ${esc(x.ask)}<br>${esc(name)} : ${x.verdict === 'refuse' ? '<b class="st-contre">refuse</b>' : esc(x.answer)}`]);
  const total = o.kind === 'buyer' ? [['Recette par mois', `<span data-nego="month">${fmt(Math.round(t.price * t.monthly))}</span>`], ['Sur la durée', `<span data-nego="all">${fmt(Math.round(t.price * t.monthly * t.months))}</span>`]] : o.kind === 'loan' ? [['Mensualité', `<span data-nego="loan">${fmt(Math.round(loanMonthly(t.amount, t.rate, t.years)))}</span>`]] : [];
  const a = `data-id="${o.id}"${dos ? ` data-dos="${dos.id}"` : ''}`, acc = dos ? pfButton('dossier-accept', 'Accepter', `data-id="${dos.id}"`, o.locked) : pfButton('accept-offer', 'Accepter', `data-id="${o.id}"`), rej = dos ? pfButton('dossier-refuse', 'Écarter', `data-id="${dos.id}"`) : pfButton('reject-offer', 'Écarter', `data-id="${o.id}"`);
  return { band: o.round ? `Réponse de ${name}` : o.renewal ? 'Renouvellement' : 'Offre d’un pays', title: { buyer: `${name} veut acheter : ${G ? G.name.toLowerCase() : ''}`, supplier: `${name} veut vendre : ${G ? G.name.toLowerCase() : ''}`, loan: `${name} propose un prêt`, agreement: `${name} propose un accord`, transit: `${name} ouvre ses routes` }[o.kind], date: o.expiresDay >= state.day ? `valable jusqu’au ${shortDate(o.expiresDay)}` : `attend depuis le ${shortDate(p.day)}`,
    secs: pfSec('L’offre', `<p>${esc(`Monsieur le Gouverneur, ${dos ? `une délégation de ${name} attend à la résidence` : `notre envoyé rapporte une proposition de ${name}`} : ${offerText(o)}.`)}</p>`) + pfSec('Ce qu’elle pèse', pfRows(weigh.map(([x, y]) => [x, esc(y)]))) + (log.length ? pfSec('Le fil de la négociation', pfRows(log)) : '') + pfSec('Notre avis', think.map(x => `<p>${esc(x)}</p>`).join('')),
    head: open ? 'Nos conditions' : 'Leurs conditions', choices: `<table class="pf-nego"><tr><th></th><th>Leur offre</th>${open ? '<th>Notre demande</th>' : ''}</tr>${rows.map(([l, x, y]) => `<tr><td>${l}</td><td>${x}</td>${open ? `<td>${y}</td>` : ''}</tr>`).join('')}</table>${o.locked ? `<p class="pf-none">${esc(name)} ne discute plus : c’est à prendre ou à laisser.</p>` : ''}`,
    rows: [...total, ['Relation', `${fmt(Math.round(state.relations[o.country] ?? DIPLOMACY.relationStart))} sur 100`], ...(open ? [['Tour', `${fmt(round)} sur ${fmt(NEGOTIATION.rounds)}, réponse sous une à deux semaines`]] : [])],
    foot: `<span></span>${rej}${acc}${open ? button('para-counter', 'Envoyer nos conditions', `${a} class="pf-main"`) : ''}` };
}
// ---------- Le rapport de fonctionnement et son correctif ----------
const PF_ST = { tenu: ['tenu', 'st-pour'], 'en voie': ['en bonne voie', 'st-pour'], 'menacé': ['en recul', 'st-reserve'], 'manqué': ['manqué', 'st-contre'] };
function pfReport(p) {
  const r = p.r, T = affReportText(r), G = r.goals.slice().sort((a, b) => Object.keys(PF_ST).indexOf(b.st) - Object.keys(PF_ST).indexOf(a.st)).slice(0, AFF_REP.rows + (r.money.length < 2 ? 1 : 0)), n = k => r.goals.filter(g => k.includes(g.st)).length;
  const row3 = (l, a, b, c, st) => `<tr><td>${esc(l)}</td><td>${esc(a)}</td><td>${esc(b)}</td><td>${st ? `<b class="${PF_ST[st][1]}">${esc(c)}</b>` : esc(c)}</td></tr>`;
  return { title: `${r.desk === 'governor' ? 'Le Cabinet' : `Le ministère ${duMinistere(r.desk)}`} rend compte`, date: `janvier – ${dateOf(r.day).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' })}`, sign: pfSign(r.desk),
    secs: pfSec('Ce que nous avons fait', `<p>Monsieur le Gouverneur, ${esc(T.open)}</p><p>${esc(T.did)}${T.rest ? ' ' + esc(T.rest) : ''}</p>`) + pfSec('Ce qui nous a freinés', `<p>${esc(T.brake)}</p>`) + pfSec('Si rien ne change', `<p>${esc(T.end)}</p>`) + pfSec(`Ce que nous demandons pour ${r.year + 1}`, sessionAskHtml(r)),
    head: 'Prévu, fait, et au 31 décembre', choices: `<table class="pf-nego pf-rep"><tr><th></th><th>Prévu</th><th>À ce jour</th><th>Si rien ne change</th></tr>${r.money.map(x => row3(x.l, x.a, x.b, x.c)).join('')}${G.map(g => row3(g.l, g.a, g.b, g.c, g.st)).join('')}</table>`,
    sumTitle: 'L’année en bref', big: '', rows: null, nums: r.goals.length ? [[n(['tenu']), 'tenus'], [n(['en voie']), 'en bonne voie'], [n(['menacé', 'manqué']), 'en danger ou manqués']] : [[r.prog, 'chantiers prévus'], [r.done.length, 'finis'], [r.wait, 'en file']],
    foot: `${goBtn(r.desk === 'governor' ? 'Voir le Cabinet' : 'Voir le ministère', r.desk)}<span></span>${pfButton('para-read', 'Lu', `data-key="${esc(p.key)}"`, true)}` };
}
function pfCorrectifHtml(p) {
  const C = p.cor, said = C.rows.reduce((t, x) => t + x.said, 0), real = C.rows.reduce((t, x) => t + x.real, 0), n = C.rows.reduce((t, x) => t + x.n, 0), low = s => s.charAt(0).toLowerCase() + s.slice(1), eng = k => k ? `${fmt(k)} engagement${k > 1 ? 's' : ''} tenu${k > 1 ? 's' : ''}` : 'aucun engagement tenu';
  const verdict = real < said ? `En septembre, les ministères annonçaient ${eng(said)} sur ${fmt(n)}. L’année s’est finie sur ${fmt(real)}.` : real > said ? `L’année a fini mieux qu’annoncé : ${eng(real)} sur ${fmt(n)}, contre ${fmt(said)} attendus en septembre.` : `Les ministères avaient vu juste : ${eng(real)} sur ${fmt(n)}, comme annoncé en septembre.`;
  return `<div class="pf wide" style="--c:${PF_SORTS.fonct.color}"><article class="pf-letter"><header><span>Correctif</span><b>année ${C.year}</b></header><div class="pf-in pf-scroll"><div class="pf-title"><span class="pf-stamp">Ca</span><div><h3>Ce que les rapports de septembre annonçaient, et ce qui est arrivé</h3><small>Cabinet · ${shortDate(p.day)}</small></div></div><section><p>Monsieur le Gouverneur, ${esc(low(verdict))}</p></section>`
    + `<table class="pf-nego pf-cor"><tr><th>Ministère</th><th>Annoncé en septembre</th><th>Au 31 décembre</th><th>Ce qui a changé</th></tr>${C.rows.map(x => `<tr><td>${x.desk === 'governor' ? 'Cabinet' : esc(bureauName(x.desk))}</td><td>${fmt(x.said)} sur ${fmt(x.n)}</td><td><b class="${x.real < x.said ? 'st-contre' : 'st-pour'}">${fmt(x.real)} sur ${fmt(x.n)}</b></td><td>${[x.lost.length ? `manqué : ${esc(x.lost.slice(0, 2).map(low).join(', '))}` : '', x.won.length ? `rattrapé : ${esc(x.won.slice(0, 2).map(low).join(', '))}` : ''].filter(Boolean).join(' ; ') || 'rien'}</td></tr>`).join('')}</table>${pfSign('governor')}</div><div class="pf-foot"><span></span>${pfButton('para-read', 'Lu', 'data-key="aff:correctif"', true)}</div></article></div>`;
}
// Cabinet : les rapports de fonctionnement gardés, à relire
function functioningReportsHtml() {
  const R = (affState().reports || []).slice().reverse();
  return '<h3>Rapports de fonctionnement</h3>' + (R.length ? `<table class="grid"><tr><th>Année</th><th>Ministère</th><th>Remis le</th><th>Engagements tenus, si rien ne change</th><th></th></tr>${R.slice(0, 16).map(r => `<tr><td>${r.year}</td><td>${r.desk === 'governor' ? 'Cabinet' : esc(bureauName(r.desk))}</td><td>${shortDate(r.day)}</td><td>${r.goals.length ? `${fmt(r.ok)} sur ${fmt(r.goals.length)}` : '—'}</td><td>${button('para-reread', 'Relire', `data-key="rep:${r.year}:${r.desk}" class="small"`)}</td></tr>`).join('')}</table>` : note('Chaque ministère rend son rapport en septembre, avant le budget : ce qui était prévu, ce qui est fait, et où finira l’année si rien ne change.'));
}
// La page d'une pièce : la lettre à gauche ; à droite ce qu'on peut faire, puis les totaux et les boutons
function pfPageHtml(p) {
  const sort = pfSortOf(p), S = PF_SORTS[sort], page = (o) => `<div class="pf pf-${sort}" style="--c:${S.color}"><article class="pf-letter"><header><span>${o.band || S.band}</span><b>${esc(o.date || '')}</b></header><div class="pf-in pf-scroll"><div class="pf-title"><span class="pf-stamp">${PF_CODES[p.kind === 'council' ? 'council' : o.by && sort === 'tutelle' ? 'tutelle' : p.ministry] || '—'}</span><div><h3>${esc(o.title || p.subject)}</h3><small>${esc(o.by || pfWho(p, o.with))}</small></div></div>${o.big || ''}${o.secs}${o.sign || ''}</div></article>`
    + `<div class="pf-side"><section class="pf-do"><h4>${o.head}</h4><div class="pf-scroll">${o.choices}</div></section><section class="pf-sum"><h4>${o.sumTitle || 'Totaux'}</h4>${o.rows && o.rows.length ? `<dl class="pf-tot">${o.rows.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${b}</dd></div>`).join('')}</dl>` : ''}${o.nums ? `<div class="pf-big pf-nums">${o.nums.map(([v, l]) => `<div><b>${fmt(v)}</b><small>${l}</small></div>`).join('')}</div>` : ''}<div class="pf-foot">${o.foot}</div></section></div></div>`;
  if (p.kind === 'offer' || (p.kind === 'dossier' && p.d.type === 'visit' && p.d.data.offer)) return page({ ...pfOffer(p), sign: pfSign('foreign') });
  if (p.kind === 'report') return page(pfReport(p));
  if (p.kind === 'correctif') return pfCorrectifHtml(p);
  if (p.kind === 'aff') {
    const A = p.aff, T = pfTotals(p.key, A.options), k = `data-key="${esc(p.id)}"`, urgent = sort === 'urgent';
    return page({ title: A.title, with: A.with, date: !urgent ? shortDate(p.day) : p.day + AFF.answerDays >= state.day ? `à traiter avant le ${shortDate(p.day + AFF.answerDays)}` : `attendue depuis le ${shortDate(p.day + AFF.answerDays)}`, sign: A.sign ? `<footer>« ${esc(A.bye)} »<br>${esc(A.sign)}</footer>` : pfSign(p.ministry, A.bye), band: A.band || undefined, by: A.by ? `${A.by} · ${shortDate(p.day)}` : undefined,
      secs: pfSec(urgent ? 'Ce qui se passe' : 'Le constat', [...A.text, A.cause].filter(Boolean).map(t => `<p>${esc(t)}</p>`).join('')) + pfSec(A.afterTitle || 'Si on ne fait rien', pfRows(A.after.map(([a, b]) => [a, esc(b)]))),
      head: A.head || (urgent ? 'Ce qu’on peut faire' : 'Les voies possibles'), choices: A.options.length ? pfOptionsHtml(p.key, A.options) : A.table ? pfRows(A.table) : `<p class="pf-none">${A.none || A.empty || 'Aucun levier n’est à portée aujourd’hui. Le ministère écrira de nouveau si la situation dure.'}</p>`, sumTitle: A.sum ? A.sum.title : undefined, rows: A.sum ? A.sum.rows : A.none ? T.rows.slice(-1) : T.rows,
      foot: A.foot === 'budv' ? `<span></span>${button('goto', 'Ouvrir l’examen', 'data-id="council" data-page="Budget" class="pf-main"')}${pfButton('para-order', 'Accepter les amendements cochés', `data-key="${esc(p.key)}"`)}` : A.foot === 'bilans' ? `<span></span>${pfButton('bilans-open', 'Ouvrir les bilans', '', true)}` : A.foot === 'props' ? `<span></span>${pfButton('props-open', 'Ouvrir les propositions', '', true)}` : A.foot === 'session' ? `<span></span>${pfButton('session-follow', 'Suivre les Finances et arrêter')}${pfButton('session-open', 'Ouvrir l’arbitrage', '', true)}` : `${paraLinkHtml(p)}<span></span>${A.none ? pfButton('para-file', 'Lu', k, true) : pfButton('para-later', 'Reporter', k) + pfButton('para-file', 'Classer', k)}${A.options.length ? button('para-order', `${A.act ? A.act : urgent ? 'Donner l’ordre' : sort === 'justice' ? 'Décider' : 'Engager'}${T.n ? ` (${fmt(T.n)})` : ''}`, `${k} class="pf-main" ${T.n ? '' : 'disabled'}`) : ''}` });
  }
  if (p.kind === 'works') {
    const w = p.w, X = affWorksText(w), O = affWorksOptions(), T = pfTotals(p.key, O);
    return page({ date: w.month, title: `Point des chantiers`, sign: pfSign('works'), big: `<div class="pf-big">${[[w.done, w.done > 1 ? 'finis' : 'fini'], [w.queue, `en file${w.dq ? ` (${fmtSigned(w.dq)})` : ''}`], [w.stopped, w.stopped > 1 ? 'à l’arrêt' : 'à l’arrêt']].map(([n, l]) => `<div><b>${fmt(n)}</b><small>${l}</small></div>`).join('')}</div>`,
      secs: pfSec('Ce qui freine', `<p>Monsieur le Gouverneur, ${esc(X.brake.charAt(0).toLowerCase() + X.brake.slice(1))}</p>${X.cap ? `<p>${esc(X.cap)}</p>` : ''}${X.more ? `<p>${esc(X.more)}</p>` : ''}`) + (w.by ? pfSec('Qui bâtit', worksSplitHtml(w.by)) : '') + pfSec('Suites', `<p>${esc(X.lead)}</p>`),
      head: 'Les leviers proposés', choices: O.length ? pfOptionsHtml(p.key, O) : '<p class="pf-none">Rien à régler ce mois-ci : les chantiers suivent leur cours.</p>', rows: T.rows,
      foot: `${paraLinkHtml(p)}<span></span>${T.n ? pfButton('para-file', 'Lu, rien à faire', 'data-key="works"') : ''}${button('para-order', T.n ? `Lu, appliquer ${fmt(T.n)} levier${T.n > 1 ? 's' : ''}` : 'Lu', 'data-key="works" class="pf-main"')}` });
  }
  if (p.kind === 'brief') return `<div class="pf wide" style="--c:${S.color}"><article class="pf-letter"><header><span>Ce qu’il faut savoir</span><b>${esc(p.brief.month)}</b></header><div class="pf-in pf-scroll"><div class="pf-title"><span class="pf-stamp">Ca</span><div><h3>Le mois en quelques lignes</h3><small>Cabinet · ${shortDate(p.day)}</small></div></div><ul class="pf-list">${p.brief.list.map(x => `<li class="l${x.l}"><p>${x.t}</p>${alertLink({ text: 'Voir', go: x.go })}</li>`).join('')}</ul></div><div class="pf-foot"><span></span>${button('para-file', 'Lu', 'data-key="brief" class="pf-main"')}</div></article></div>`;
  if (p.kind === 'notes') return `<div class="pf wide" style="--c:${S.color}"><article class="pf-letter"><header><span>${S.band}</span><b>${esc(p.subject.replace('Notes du ', ''))}</b></header><div class="pf-in pf-scroll"><div class="pf-title"><span class="pf-stamp">Ca</span><div><h3>${esc(p.subject)}</h3><small>Cabinet · ${shortDate(p.day)}</small></div></div><div class="para-notes">${p.sections.map(s => { const lines = [...s.goals, ...s.watch.map(w => 'À surveiller : ' + w)]; return `<section class="note-card"><h5>${esc(s.title)}</h5><table class="grid">${s.figs.filter((r, i) => i > 2 || !/\(0/.test(r[1])).map(r => row(esc(r[0]), esc(r[1]))).join('')}</table>${lines.length ? `<ul class="list">${lines.slice(0, 2).map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}</section>`; }).join('')}</div></div><div class="pf-foot"><span></span>${pfButton('para-read', 'Lu', `data-key="${esc(p.key)}"`, true)}</div></article></div>`;
  // Les autres pièces : la lettre du ministère, ses chiffres, les avis ; une carte par décision
  const facts = p.facts.filter(f => !['Coût', 'Délai', 'Si refus', 'Autre choix'].includes(f[0])).slice(0, 5), read = p.read, conc = p.kind === 'conc';
  const table = p.kind === 'council' && p.rows ? pfRows(p.rows.map(r => [r.from, `<b>${esc(r.name)}</b> : ${esc(r.status)}${r.count ? ` (${esc(r.count)})` : ''}`])) : '';
  const law = p.law ? `<table class="grid even free lt pf-law"><tr><th>Article</th><th>Aujourd’hui</th><th>Ce qui est demandé</th></tr>${p.law.rows.map(r => `<tr><td>${esc(r.n)}</td>${[r.now, r.want].map(o => `<td><b>${esc(o.name)}</b><br><small>${esc(o.text || '').replace(/ %/g, '\u00a0%')}</small></td>`).join('')}</tr>`).join('')}</table>` : '';
  const act = read ? table || `<p class="pf-none">${esc(p.proposal)}</p>` : pfDecisions(p), map = p.viz && p.viz.kind === 'map' && !read ? paraMapSvg(p.viz.x, p.viz.y) : '';
  return page({ band: sort === 'courant' ? p.genreName : sort === 'urgent' ? S.band : p.genre === 'renewal' ? 'Renouvellement d’un accord' : S.band, date: p.stamp || (p.kind === 'offer' ? `valable jusqu’au ${shortDate(p.src.expiresDay)}` : shortDate(p.day)), by: p.byline ? `${p.byline} · ${shortDate(p.day)}` : undefined,
    secs: (law ? pfSec(esc(p.law.name), law) : '') + pfSec(p.kind === 'council' ? 'La lettre' : 'Ce qui se passe', `<p>${esc(p.text)}</p>`) + (read ? '' : pfSec('Les textes', table)) + (map ? `<section class="pf-map">${map}<small>${esc(placeLabel(cellAt(p.viz.x, p.viz.y)))} et ses environs</small></section>` : '') + pfSec('Les avis', pfAvis(p)), sign: p.kind === 'council' ? (p.byline ? `<footer>${esc(p.byline)}</footer>` : '') : pfSign(p.ministry),
    head: read ? table ? 'Les textes' : 'À savoir' : 'Ce qu’on peut faire', choices: act, sumTitle: 'En bref', rows: [...facts.map(([a, b]) => [a, esc(String(b))]), ...(facts.length < 3 ? [['Reçue le', shortDate(p.day)], ['Pièce', `n° ${fmt(p.no)}`]] : []), ...(p.cost > 0 ? [['En caisse', fmt(Math.round(Math.max(0, state.treasury)))]] : [])],
    foot: `${paraLinkHtml(p)}<span></span>${read ? pfButton('para-read', 'Lu', `data-key="${esc(p.key)}"`, true) : ''}${conc && p.rows.length > 1 ? `${button('conc-decide', 'Tout refuser', 'data-id="all" data-choice="refuse" class="pf-btn"')}${button('conc-decide', 'Tout accorder', 'data-id="all" data-choice="accept" class="pf-main"')}` : ''}` });
}

// ---------- La page : la légende, les sujets en onglets, la pièce ----------
// Le parapheur arrête le temps ; à la fermeture, la vitesse d'avant revient
function paraPause() { if (ui.paraSpeed == null) ui.paraSpeed = typeof speed === 'undefined' ? 0 : speed; if (speed > 0) setSpeed(0); }
// Un événement important arrête l'horloge et ouvre le parapheur sur sa pièce (seulement si la partie tourne : rien à arrêter sinon)
function paraStopOn(key, msg) {
  if (typeof speed === 'undefined' || speed <= 0) return;
  paraPause();
  ui.paraKey = key; ui.paraTab = 'all'; ui.paraOpen = true; ui.paraHtml = '';
  toast(msg);
  render();
}
const paraTabQueue = Q => ui.paraTab && ui.paraTab !== 'all' ? Q.filter(p => paraSubject(p) === ui.paraTab) : Q;
function paraHeadHtml(Q, q, i) {
  const by = {}; for (const p of Q) { const k = paraSubject(p), x = by[k] || (by[k] = { n: 0, u: 0 }); x.n++; if (p.urgent) x.u++; }
  const tab = (k, label, n, u) => `<button data-action="para-tab" data-tab="${k}" class="${(ui.paraTab || 'all') === k ? 'active' : ''}">${label} · <b${u ? ' class="neg"' : ''}>${fmt(n)}</b></button>`;
  const sorts = [...new Set(Q.map(pfSortOf))];
  return `<div class="pf-top"><h2>Parapheur du Gouverneur</h2><p class="pf-leg">${Object.keys(PF_SORTS).filter(k => sorts.includes(k)).map(k => `<span><i style="background:${PF_SORTS[k].color}"></i>${PF_SORTS[k].leg}</span>`).join('')}</p>`
    + `<span class="pf-nav">${q.length ? `${fmt(i + 1)} sur ${fmt(q.length)}` : ''}${button('para-nav', '◀', `data-dir="-1" title="Pièce précédente (←)" aria-label="Pièce précédente" ${i > 0 ? '' : 'disabled'}`)}${button('para-nav', 'Pièce suivante ▶', `data-dir="1" title="Pièce suivante (→)" class="pf-next" ${i < q.length - 1 ? '' : 'disabled'}`)}${button('para-close', '✕', 'title="Fermer (Échap)" aria-label="Fermer"')}</span></div>`
    + (Q.length ? `<div class="pf-tabs">${tab('all', 'Toutes', Q.length, 0)}${Object.keys(PARA_SUBJECTS).filter(k => by[k]).map(k => tab(k, PARA_SUBJECTS[k], by[k].n, by[k].u)).join('')}</div>` : '');
}
function renderParapheur() {
  const el = document.getElementById('parapheur');
  if (!el) return;
  document.body.classList.toggle('para-open', !!ui.paraOpen);
  const Q = parapheurQueue(), nb = document.getElementById('paraNav');
  if (nb) { nb.classList.toggle('active', !!ui.paraOpen); nb.innerHTML = `Gouverneur${Q.length ? `<i>${fmt(Q.length)}</i>` : ''}`; }
  if (ui.paraOpen) document.querySelectorAll('#bureaus [data-bureau].active').forEach(b => b.classList.remove('active'));
  if (!ui.paraOpen) { if (!el.hidden) { el.hidden = true; el.innerHTML = ''; ui.paraHtml = ''; } return; }
  if (ui.paraTab && ui.paraTab !== 'all' && !paraTabQueue(Q).length) ui.paraTab = 'all';
  const q = paraTabQueue(Q);
  let html;
  if (!q.length) { ui.paraKey = null; html = paraHeadHtml(Q, q, 0) + `<div class="pf-empty"><h3>Le parapheur est vide</h3><p>Aucun ministre n’attend votre signature. Les décisions déjà prises se relisent au Cabinet.</p><p>${goBtn('Décisions prises', 'governor', undefined, undefined, 'Décisions')}</p></div>`; }
  else {
    let i = q.findIndex(x => x.key === ui.paraKey);
    if (i < 0) i = Math.min(ui.paraIdx || 0, q.length - 1);
    ui.paraIdx = i; ui.paraKey = q[i].key;
    const p = paraBuild(q[i]);
    html = paraHeadHtml(Q, q, i) + (p ? pfPageHtml({ ...p, urgent: q[i].urgent }) : '');
  }
  if (html === ui.paraHtml && !el.hidden) return; // rien n'a changé : on ne touche pas à la page (défilement et saisie conservés)
  const keep = [...el.querySelectorAll('.pf-scroll')].map(x => x.scrollTop), sameKey = ui.paraHtmlKey === ui.paraKey;
  el.innerHTML = html; el.hidden = false; ui.paraHtml = html; ui.paraHtmlKey = ui.paraKey;
  if (sameKey) el.querySelectorAll('.pf-scroll').forEach((x, n) => { x.scrollTop = keep[n] || 0; });
}
function paraOpen() { paraPause(); ui.paraOpen = true; ui.paraHtml = ''; ui.paraTab = 'all'; ui.paraIdx = 0; ui.paraKey = null; render(); }
function paraClose() { const s = ui.paraSpeed; ui.paraSpeed = null; ui.paraOpen = false; render(); if (s > 0 && !document.querySelector('dialog[open]')) setSpeed(s); }
function paraNav(dir) {
  const q = paraTabQueue(parapheurQueue());
  if (!q.length) return;
  const at = q.findIndex(x => x.key === ui.paraKey), i = clamp((at < 0 ? ui.paraIdx || 0 : at) + dir, 0, q.length - 1);
  ui.paraKey = q[i].key; ui.paraIdx = i; render();
}
// Les boutons des affaires, du point des chantiers et des négociations
function paraAction(btn) {
  const k = btn.dataset.key;
  if (btn.dataset.action === 'para-reread') { const r = (affState().reports || []).find(x => `rep:${x.year}:${x.desk}` === k); if (r) { r.read = 0; paraOpen(); ui.paraKey = k; } return; }
  if (btn.dataset.action === 'para-counter') { // nos conditions partent ; une délégation repart avec elles, et son offre rejoint les offres en cours
    const dos = btn.dataset.dos && state.dossiers.find(d => d.id === Number(btn.dataset.dos)), id = Number(btn.dataset.id), o = dos ? dos.data.offer : state.offers.find(x => x.id === id);
    if (!o) return toast('Cette offre n’est plus là.');
    const ask = readCounterForm(o, document.getElementById('parapheur'));
    if (Object.values(ask).some(v => typeof v === 'number' && (!Number.isFinite(v) || v < 0))) return toast('Une condition n’est pas un nombre.');
    if (dos) { o.expiresDay = Math.max(o.expiresDay || 0, state.day + DIPLOMACY.offerValidWeeks * 7); state.offers.push(o); state.dossiers = state.dossiers.filter(d => d !== dos); }
    const msg = counterOffer(o.id, ask);
    recordChoice('Relations extérieures', `contre-proposition à ${MARKETS[o.country].name} : ${askText(o, ask)}`, msg);
    toast(msg);
    return;
  }
  if (btn.dataset.action === 'para-choose') { pfToggle(k, btn.dataset.o); return; }
  const what = { 'para-order': 'order', 'para-later': 'later', 'para-file': 'file' }[btn.dataset.action], key = 'aff:' + k, sel = what === 'order' ? (ui.paraSel || {})[key] || [] : [];
  const errs = affDecide(k, what, sel);
  if (ui.paraSel) delete ui.paraSel[key];
  toast(errs.length ? errs.join(' ') : what === 'order' ? (sel.length ? 'Ordre donné' : 'Lu') : what === 'later' ? `Reporté de ${fmt(AFF.quietLater / 7)} semaines` : 'Classé');
}

// ---------- Décisions : on choisit l'année et le trimestre, on fait défiler, et la pièce choisie se lit à droite ----------
function decisionsHtml() {
  const A = parapheurState().archive;
  let html = '<h3>Décisions</h3>';
  if (!A.length) return html + note('Aucune décision n’est encore archivée : chaque décision prise au parapheur, ou sur un dossier, une offre ou une recommandation, s’y inscrit avec le relevé de ses conséquences à 3 et 12 mois.');
  const at = e => { const d = dateOf(e.signed); return [d.getUTCFullYear(), Math.floor(d.getUTCMonth() / 3) + 1]; };
  const years = [...new Set(A.map(e => at(e)[0]))], y = years.includes(ui.decYear) ? ui.decYear : years[0], inYear = A.filter(e => at(e)[0] === y);
  const q = ui.decQ && inYear.some(e => at(e)[1] === ui.decQ) ? ui.decQ : 0, L = q ? inYear.filter(e => at(e)[1] === q) : inYear;
  const tab = (yy, qq, label, on, n) => `<button data-action="dec-period" data-year="${yy}" data-q="${qq}" class="${on ? 'active' : ''}" ${n ? '' : 'disabled'}>${label}</button>`;
  html += `<p class="gdp-tabs dec-tabs">${years.map(v => tab(v, 0, v, v === y, 1)).join(' ')}<span></span>${tab(y, 0, 'Toute l’année', !q, 1)} ${['1er', '2e', '3e', '4e'].map((t, k) => tab(y, k + 1, `${t} trimestre`, q === k + 1, inYear.some(e => at(e)[1] === k + 1))).join(' ')}<small>${fmt(L.length)} décision${L.length > 1 ? 's' : ''}</small></p>`;
  const open = L.find(e => e.no === ui.archNo) || L[0];
  html += `<div class="dec-split"><div class="dec-list keep-scroll" data-scroll="dec:${y}:${q}">` + L.map(e => `<button data-action="arch-open" data-no="${e.no}" class="dec-row${e === open ? ' open' : ''}"><time>${shortDate(e.signed)}</time><span><b>${esc(e.subject)}</b><small>${esc((PARA_GENRES[e.genre] || {}).name || '')} · ${esc(e.choice)}</small></span></button>`).join('') + '</div>';
  const day3 = open.signed + PARA.followDays[0], day12 = open.signed + PARA.followDays[1];
  html += `<article class="dec-sheet"><p class="sub">Pièce n° ${fmt(open.no)} · ${esc(bureauName(open.ministry))}</p><h4>${esc(open.subject)}</h4><p>${esc(open.text)}</p><p><b>Proposition</b> : ${esc(open.proposal)}</p><p><b>Décision</b> : ${esc(open.choice)}, le ${shortDate(open.signed)}.${open.note ? ' ' + esc(open.note) : ''}</p>`
    + (open.ind.length ? `<table class="grid"><tr><th>Relevé</th><th>Ce jour-là</th><th>3 mois après${open.r0 ? '' : `<br><small>le ${shortDate(day3)}</small>`}</th><th>12 mois après${open.r1 ? '' : `<br><small>le ${shortDate(day12)}</small>`}</th></tr>`
      + open.ind.map(([k, v0, v1, v2]) => { const m = paraInd(k); return `<tr><td>${esc(m.label)}</td><td>${paraFmtInd(m.unit, v0)}</td><td>${paraFmtInd(m.unit, v1)}</td><td>${paraFmtInd(m.unit, v2)}</td></tr>`; }).join('') + '</table>'
      + note('Le relevé est celui du jour indiqué ; il ne dit pas ce qui l’a causé.') : '') + '</article></div>';
  return html;
}

function setupParapheur() {
  const b = document.getElementById('parapheurBtn');
  if (b) b.addEventListener('click', paraOpen);
  // La recette (ou la mensualité) suit nos conditions pendant qu'on les écrit
  document.getElementById('parapheur').addEventListener('input', e => {
    if (!e.target.dataset.cf) return;
    const el = document.getElementById('parapheur'), v = k => Number(String((el.querySelector(`[data-cf="${k}"]`) || {}).value).replace(',', '.')), put = (k, x) => { const s = el.querySelector(`[data-nego="${k}"]`); if (s) s.textContent = Number.isFinite(x) ? fmt(Math.round(x)) : '—'; };
    put('month', v('price') * v('monthly')); put('all', v('price') * v('monthly') * v('months')); put('loan', loanMonthly(v('amount'), v('rate') / 100, v('years')));
  });
}

// La demande d'un ministère dans son rapport de septembre : fonctionnement, chantiers, et ce qu'il abandonne s'il reçoit moins
function sessionAskHtml(r) {
  const pl = state.planning; if (!pl || pl.year !== r.year + 1) return '';
  const S = sessionBuild(pl).rows, L = portfoliosOf(r.desk).map(m => S[m]).filter(Boolean), o = L.reduce((t, x) => t + x.opex, 0), c = L.reduce((t, x) => t + x.capex, 0), last = L.flatMap(x => x.list).sort((a, b) => a.rank - b.rank)[0];
  if (o + c < 1) return '';
  return `<p>${fmt(Math.round(o))} de fonctionnement${c >= 1 ? ` et ${fmt(Math.round(c))} de chantiers` : ', et aucun chantier'}.${last ? ` S’il faut couper, nous abandonnons d’abord « ${esc(last.name)} ».` : ''}</p>`;
}
