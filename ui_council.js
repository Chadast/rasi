'use strict';
// Rasi – interface : le Conseil (Conseil local, Session, Lois, Personnalités). La simulation est dans sim_council.js.

const councilClass = mark => ['co-opp', 'co-against', 'co-hes', 'co-lean', 'co-for'][mark + 2];
const councilStamp = mark => `<span class="av ${councilClass(mark)}">${COUNCIL_MARKS[mark]}</span>`;
const councilStatus = s => `<span class="av ${{ acquis: 'co-for', perdu: 'co-opp', 'disputé': 'co-hes' }[s]}">${s.charAt(0).toUpperCase() + s.slice(1)}</span>`;
// Le sujet, le siège et la loi choisis à l'écran (toujours valides)
function councilView() {
  const C = councilState(), I = C.next.items.filter(i => Object.keys(i.changes).length), open = councilOpen();
  return { C, N: C.next, items: I, item: I.find(i => i.id === ui.councilItem) || I[0] || null, seat: open.includes(ui.councilSeat) ? ui.councilSeat : open[0], law: councilLaw(ui.councilLaw) || COUNCIL_LAWS[0] };
}
const councilHead = name => `<h3>${name}</h3>`;
// Le bandeau de chiffres, comme à la Commission
function councilBand() {
  const C = councilState(), O = councilOpen(), rel = f => fmtP(O.filter(s => f(C.rel[s])).length), T = C.next.items.filter(i => Object.keys(i.changes).length).length;
  return finTile([['Qui fait la loi', { seul: 'Vous seul', avis: 'Vous, après avis', vote: 'Le vote du conseil' }[C.maker]], ['Prochain vote', C.maker === 'seul' ? '—' : shortDate(C.next.vote)], ['Textes sur la table', fmtP(T)], ['Sièges occupés', `${fmtP(O.length)} sur ${fmtP(COUNCIL_IDS.length)}`], ['Vous font confiance', rel(r => r >= 62)], ['Se méfient de vous', rel(r => r <= 38), O.some(s => C.rel[s] <= 38) ? 'warn' : '']]);
}
const councilWhen = d => { const n = Math.max(0, d - state.day), w = Math.round(n / 7); return n === 0 ? 'aujourd’hui' : n < 14 ? `dans ${fmtP(n)} jour${n > 1 ? 's' : ''}` : n < 75 ? `dans ${fmtP(w)} semaines` : `dans ${fmtP(n / 30.4)} mois`; };
const councilStageText = N => N.stage === 'calme' ? N.open > state.day ? `Travaux à partir du ${shortDate(N.open)}` : `Vote le ${shortDate(N.vote)}` : N.stage === 'travaux' ? `Travaux en cours, programme le ${shortDate(N.prog)}` : `Programme sorti, vote le ${shortDate(N.vote)}`;

// ---------- Conseil local : la salle ----------
const COUNCIL_PLACES = [[8, 60], [11.5, 33], [23, 13], [36.5, 5], [50, 2.5], [63.5, 5], [77, 13], [88.5, 33], [92, 60]];
function councilRoomHtml() {
  const { C, N, items, item, seat } = councilView(), alone = C.maker === 'seul';
  let html = councilHead('Conseil local') + councilBand() + '<div class="co-room"><div class="co-hemi">';
  COUNCIL_IDS.forEach((s, i) => {
    const m = C.members[s], [x, y] = COUNCIL_PLACES[i], at = `style="left:${x}%;top:${y}%"`;
    if (!m) { html += `<div class="co-seat empty" ${at}><span class="co-void">vide</span><b>${COUNCIL_SEATS[s].name}</b><small>s’ouvre ${COUNCIL_OPENS[s]}</small></div>`; return; }
    const o = item ? councilOpinion(item, s) : null;
    html += `<button class="co-seat${s === seat ? ' on' : ''} ${o ? councilClass(o.mark) : 'co-none'}" data-action="council-seat" data-seat="${s}" ${at} title="${o ? COUNCIL_MARKS[o.mark] : 'Voir ce siège'}">${portraitSvg(m.name)}<b>${COUNCIL_SEATS[s].name}</b><small>${esc(m.name)}</small></button>`;
  });
  html += '<div class="co-table">';
  if (alone) {
    const v = C.papers.find(p => p.type === 'voeu');
    html += `<h4>Vous gouvernez par ordonnance</h4><p>Le conseil n’a pas encore de session. Il vous regarde faire, et il se souviendra de vos ordonnances en ${COUNCIL.years.avis}, quand la tutelle vous demandera de le consulter.</p>${v ? `<p><b>${esc(v.title)}</b></p>` : ''}`
      + `<p>${goBtn('Voir les lois', 'council', undefined, undefined, 'Lois')}${v ? ' ' + button('para-open', 'Lire le vœu', 'class="small"') : ''}</p>`;
  } else {
    html += `<h4>Sur la table, session d’${N.label}</h4>` + (items.length ? items.map(i => `<button class="co-line${i === item ? ' on' : ''}" data-action="council-item" data-id="${i.id}"><span>${esc(councilLaw(i.law).name)}<small>${councilItemFrom(i)}</small></span>${councilStatus(councilTally(i).status)}</button>`).join('') : '<p>Aucun texte pour l’instant. Une session peut se tenir sans rien changer.</p>')
      + `<p class="co-foot"><small>${councilStageText(N)}</small>${goBtn('Ouvrir la session', 'council', undefined, undefined, 'Session')}</p>`;
  }
  html += '</div><div class="co-desk">Le Gouverneur</div></div>' + councilSeatHtml(seat, item) + '</div>';
  const now = gameDate().getUTCMonth(), M = ['janv.', 'févr.', 'mars', 'avril', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  return html + '<div class="co-year">' + M.map((m, i) => { const vote = COUNCIL.sessions.some(s => s.vote[0] === i), work = COUNCIL.sessions.some(s => i >= s.open[0] && i <= s.prog[0]); return `<div class="${vote ? 's' : work ? 't' : ''}${i === now ? ' now' : ''}"><b>${m}</b>${alone ? (work && COUNCIL.sessions.some(s => s.open[0] === i) ? 'vœu' : '') : vote ? 'session' : work ? 'travaux' : ''}</div>`; }).join('') + '</div>';
}
function councilSeatHtml(s, item) {
  const C = councilState(), m = C.members[s], S = COUNCIL_SEATS[s];
  if (!m) return '<aside class="co-sheet"></aside>';
  const n = councilCount(s), sit = councilSituation(s), r = C.rel[s], w = councilWish(s), P = C.pledges.find(p => p.seat === s), L = C.papers.find(p => p.type === 'lettre' && p.seat === s), o = item ? councilOpinion(item, s) : null;
  return `<aside class="co-sheet"><div><h2>${esc(m.name)}</h2><p class="role">Siège ${S.of} · parle pour ${fmtP(n)} ${S.who[n > 1 ? 1 : 0]}</p></div>`
    + `<div><h4>Sa situation est ${COUNCIL_LEVELS[sit.lvl]}</h4>${sit.lines.map(l => `<div class="co-row"><span>${l.label}</span><b class="${l.lvl === 2 ? 'neg' : l.lvl === 1 ? 'warn' : ''}">${l.value}</b></div>`).join('')}</div>`
    + `<div><h4>Entre vous</h4><div class="co-gauge" title="Relation ${fmtP(r)} sur 100"><i style="left:${r}%"></i></div><small>${r >= 62 ? 'Il vous fait confiance.' : r <= 20 ? 'La confiance est rompue.' : r <= 38 ? 'Il se méfie de vous.' : 'Relation neutre.'}${P ? ` Vous lui avez promis « ${voletOption(P.key, P.o).name} » avant le ${shortDate(P.due)}.` : (C.frozen[s] || 0) > state.day ? ' Une promesse non tenue reste entre vous.' : ''}</small></div>`
    + (o ? `<div><h4>Sur le texte choisi</h4><p class="co-op">${councilStamp(o.mark)} ${esc(o.why)}</p></div>` : '')
    + (L ? `<blockquote>${esc(L.text)}</blockquote>` : w ? `<div><h4>Ce qu’il voudrait</h4><p class="co-op"><b>${voletOption(w.key, w.o).name}</b><br>${esc(w.why)}</p></div>` : '')
    + `<div class="co-btns">${L ? button('para-open', 'Lui répondre', 'class="small"') : ''}${m.tie ? `<small>Siège par sa place dans le pays.</small>` : button('council-revoke', 'Révoquer', `data-seat="${s}" class="small" title="Un autre membre prend le siège, avec une relation de ${COUNCIL.revokedRel} sur 100"`)}<small>Mandat jusqu’en ${dateOf(m.until).getUTCFullYear()}</small></div></aside>`;
}

// ---------- Le texte d'une loi (au milieu) et le pointage (à droite), pour Session et pour Lois ----------
function councilLawHtml(L, changes, base, pick, foot) {
  const C = councilState(), J = (state.journal || []).filter(j => j.what.startsWith(L.name)), d = C.changed[L.id];
  let html = `<article class="co-law"><div><small>${d !== undefined ? `Modifiée le ${shortDate(d)}` : 'Telle qu’à la fondation'}${J.length > 1 ? `, ${fmtP(J.length)} changements depuis 1860` : ''}</small><h2>${L.name}</h2></div>`;
  L.volets.forEach(([key, q], i) => {
    const cur = base && base[key] !== undefined ? base[key] : voletCur(key), sel = changes[key] ?? cur, written = voletWritten(key), O = Object.entries(voletDef(key).options);
    html += `<section><h4>${L.volets.length > 1 ? `${i + 1}. ` : ''}${q}</h4>${written ? '' : `<small>S’écrira à la fondation du ministère ${duMinistere(voletParts(key)[0])}.</small>`}<div class="co-opts n${O.length}">` + O.map(([o, x]) => {
      const lock = voletLocked(key, o), tag = o === cur ? (sel === cur ? 'En vigueur' : 'En vigueur, vous le quittez') : o === sel ? 'Le texte proposé' : lock || '';
      const cls = `co-opt${o === sel && sel !== cur ? ' pick' : ''}${o === cur ? ' cur' : ''}`;
      const inner = `<b>${x.name}${lock ? ' 🔒' : ''}</b>${L.volets.length === 1 && O.every(([, y]) => y.text.length < 260) ? x.text : COUNCIL_SHORT[key][o]}${tag ? `<small>${tag}</small>` : ''}`;
      return pick && written ? `<button class="${cls}" data-action="council-pick" data-key="${key}" data-o="${o}" ${lock ? 'disabled' : ''} title="${esc(x.text)}">${inner}</button>` : `<div class="${cls}" title="${esc(x.text)}">${inner}</div>`;
    }).join('') + '</div></section>';
  });
  return html + `<div class="co-lawfoot">${foot}</div></article>`;
}
function councilTallyHtml(item, foot, title) {
  const C = councilState(), T = councilTally(item);
  return `<aside class="co-tally"><div><h4>${title || `Le pointage, il faut ${fmtP(T.maj)} voix`}</h4><div class="co-score">${[[T.pour, 'co-for', 'pour'], [T.hes, 'co-hes', T.hes > 1 ? 'hésitants' : 'hésitant'], [T.contre, 'co-opp', 'contre']].filter(x => x[0]).map(([n, c, l]) => `<span class="${c}" style="flex:${n}">${fmtP(n)}${n > 1 || T.list.length < 7 ? ' ' + l : ''}</span>`).join('')}</div></div>`
    + `<div class="co-list">${T.list.map(o => `<button class="co-voter${ui.councilSeat === o.seat ? ' on' : ''}" data-action="council-seat" data-seat="${o.seat}">${portraitSvg(C.members[o.seat].name)}<span><b>${COUNCIL_SEATS[o.seat].name}</b><small>${esc(o.why)}</small></span>${councilStamp(o.mark)}</button>`).join('')}</div>${foot}</aside>`;
}
// Les conseils : la même phrase tant que le compte ne change pas
function councilAdvice(item) {
  const T = councilTally(item), X = COUNCIL_TEXTS, miss = T.maj - T.pour, pick = (l, k) => l[(item.id + k) % l.length];
  const free = T.list.filter(o => o.mark === 0 && o.seat !== item.seat && !o.spoken), near = free[0], never = T.list.filter(o => o.mark === -2)[0], real = free.filter(o => o.interest > 0).sort((a, b) => b.interest - a.interest)[0];
  const The = s => ({ terre: 'La Terre', atelier: 'L’Atelier', commerce: 'Le Commerce', capital: 'Le Capital', travail: 'Le Travail', savoir: 'Le Savoir', foi: 'La Foi', districts: 'Les Districts', armee: 'L’Armée' }[s]), the = s => The(s).charAt(0).toLowerCase() + The(s).slice(1);
  const put = (t, s) => t.replace(/^\{s\}/, s && The(s)).replace(/\{s\}/g, s && the(s)).replace(/ à les? /g, m => m === ' à le ' ? ' au ' : ' aux ').replace(/ de les? /g, m => m === ' de le ' ? ' du ' : ' des ').replace('{n}', `${miss > 1 ? fmtP(miss) : 'une'} voix`);
  let chief = T.status === 'acquis' ? pick(X.chiefSure, T.pour) : T.status === 'perdu' ? pick(X.chiefLost, T.pour) : near ? put(pick(X.chief, miss), near.seat) : 'Vous avez parlé à tous ceux qui hésitent. Il ne reste qu’à attendre le vote.';
  if (T.status === 'disputé' && never) chief += ' ' + put(pick(X.never, miss + 1), never.seat);
  const L = councilLaw(item.law), minister = T.status !== 'disputé' ? '' : real ? put(pick(X.minister, 1), real.seat).replace('{r}', real.why.charAt(0).toLowerCase() + real.why.slice(1)) : pick(X.ministerNone, 1);
  return [['Le chef de cabinet', chief], ...(minister ? [[`Le ministère ${duMinistere(L.ministry)}`, minister]] : [])];
}

// ---------- Session ----------
function councilSessionHtml() {
  const { C, N, items, item } = councilView();
  if (C.maker === 'seul') return ''; // pas de session tant que le Gouverneur fait la loi seul : l'onglet n'existe pas encore
  let html = councilHead('Session');
  const mine = N.items.some(i => i.from === 'gov');
  html += `<div class="co-three"><div class="co-left"><div><h4>Session d’${N.label}, ${councilWhen(N.vote)}</h4><p class="co-stage">${councilStageText(N)}</p>`
    + items.map(i => `<button class="co-subject${i === item ? ' on' : ''}" data-action="council-item" data-id="${i.id}"><small>${councilItemFrom(i)}</small><b>${councilLaw(i.law).name}</b>${councilStatus(councilTally(i).status)}</button>`).join('')
    + (mine || N.stage === 'programme' ? '' : `<div class="co-subject add"><small>Votre sujet</small><b>Rien pour l’instant</b>${goBtn('Choisir une loi', 'council', undefined, undefined, 'Lois')}</div>`) + '</div>'
    + (item ? councilAdvice(item).map(([w, t]) => `<div class="co-advice"><h4>${w}</h4>« ${esc(t).replace(/ ([:;?!])/g, '\u00a0$1')} »</div>`).join('') : '') + '</div>';
  if (!item) return html + `<div class="co-law co-idle"><h2>Rien sur la table</h2><p>Une session peut se tenir sans rien changer. ${N.stage === 'calme' && N.open > state.day ? `Le ${shortDate(N.open)}, le siège le plus mécontent pourra déposer son texte.` : ''}</p></div><div class="co-tally">${councilVotesHtml(true)}</div></div>`;
  const target = councilOpen().includes(ui.councilSeat) ? ui.councilSeat : null, S = target && COUNCIL_SEATS[target];
  let foot;
  if (item.from === 'gov') foot = N.stage === 'programme' ? `<small>Le texte ne change plus. Vote le ${shortDate(N.vote)}.</small>${button('council-withdraw', 'Retirer le texte', `data-id="${item.id}"`)}` : `<small>Le programme sort le ${shortDate(N.prog)} : après, le texte ne change plus.</small><span>${button('council-edit', 'Modifier', `data-id="${item.id}"`)} ${button('council-withdraw', 'Retirer', `data-id="${item.id}"`)}</span>`;
  else if (item.from === 'decree') foot = `<small>Votre décret s’applique déjà. Si le conseil le refuse, l’ancienne loi revient.</small>`;
  else foot = item.stance ? `<small>Vous ${item.stance > 0 ? 'soutenez ce texte : vos bonnes relations jouent pour lui' : 'vous opposez à ce texte : vos bonnes relations jouent contre lui'}.</small>` : `<small>Votre position fait bouger ceux qui vous suivent.</small><span>${button('council-stance', 'Soutenir', `data-id="${item.id}" data-s="1"`)} ${button('council-stance', 'S’opposer', `data-id="${item.id}" data-s="-1"`)}</span>`;
  const step = (label, kind) => { const why = target ? councilStepBlocked(item, target, kind) : 'Choisissez d’abord un siège dans la liste.'; return button('council-step', label, `data-id="${item.id}" data-seat="${target}" data-kind="${kind}" ${why ? 'disabled' : ''} title="${esc(why || { audience: 'Vous le recevez : la relation monte et votre texte gagne son oreille.', clause: 'Vous retirez du texte le point qui lui coûte le plus.', pledge: 'Vous promettez de porter, d’ici un an, ce qu’il demande. Promesse rompue : il ne l’oublie pas avant deux ans.' }[kind])}"`); };
  const block = target ? ['audience', 'clause', 'pledge'].map(k => councilStepBlocked(item, target, k)).find((x, i, a) => x && a.every(y => y === x)) : '', w = target && !councilStepBlocked(item, target, 'pledge') && councilPledgeFor(item, target);
  const steps = `<div><h4>Vos démarches : ${fmtP(N.steps)} sur ${fmtP(COUNCIL.steps)}</h4><small class="co-target">${!target ? 'Choisissez un siège dans la liste.' : block || `Avec le siège ${S.of}.${w ? ` Il demande « ${voletOption(w.key, w.o).name} ».` : ''}`}</small><div class="co-steps">${step('Audience', 'audience')}${step('Céder un point', 'clause')}${step('Promettre', 'pledge')}</div></div>`;
  return html + councilLawHtml(councilLaw(item.law), item.changes, item.base, false, foot) + councilTallyHtml(item, steps) + '</div>';
}
function councilVotesHtml(short) {
  const V = councilState().votes.slice(0, short ? 6 : 8);
  return `<div class="co-votes"><h4>Les derniers votes</h4>${V.length ? V.map(v => `<div class="co-row"><span>${esc(councilLaw(v.law).name)} : ${esc(v.name.toLowerCase())}<small>${v.session}, ${fmtP(v.pour)} pour, ${fmtP(v.contre)} contre</small></span><b>${v.result}</b></div>`).join('') : '<p>Aucun vote pour l’instant.</p>'}</div>`;
}

// ---------- Budget : le dépôt, ce que chaque siège y gagne, les amendements, les démarches, puis le vote par chapitre ----------
function councilBudgetHtml() {
  const y = gameDate().getUTCFullYear(), P = budgetTable() || (planOf(y) && planOf(y).vote && planOf(y).vote.council && planOf(y).vote.council.T ? planOf(y) : null); if (!P) return '';
  const V = P.vote, C = V.council, n = v => fmt(Math.round(v)), M = state.council.members, seat = councilOpen().includes(ui.councilSeat) ? ui.councilSeat : null, L = C.done ? C.T || [] : BUDGET_CHAPTERS().filter(c => chapterSum(V, c) >= 1 || chapterSum(V.was, c) >= 1).map(c => { const t = chapterTally(P, c); return { c, yes: t.yes, no: t.no, ok: t.ok, now: chapterSum(V, c), was: chapterSum(V.was, c), O: t.O }; });
  const head = councilHead('Budget'), when = C.done ? `Budget ${P.year}, ${C.kind === 'vote' ? 'voté' : 'examiné'} le ${shortDate(C.end || C.day)}` : `Budget ${P.year}, ${C.kind === 'vote' ? 'vote' : 'avis'} le ${shortDate(C.voteDay)}`, bar = t => `<div class="co-score">${t.yes ? `<span class="co-for" style="flex:${t.yes}">${fmtP(t.yes)}${t.yes > 2 ? ' pour' : ''}</span>` : ''}${t.no ? `<span class="co-opp" style="flex:${t.no}">${fmtP(t.no)}${t.no > 2 ? ' contre' : ''}</span>` : ''}</div>`;
  const table = `<table class="grid even free"><tr><th>Chapitre</th><th>Voté ${P.year - 1}</th><th>Déposé</th><th>${C.done ? 'Le vote' : 'S’il votait aujourd’hui'}</th><th></th></tr>${L.map(t => `<tr><td>${chapterName(t.c)}</td><td>${V.was ? n(t.was) : '—'}</td><td>${n(t.now)}</td><td class="bud-bar">${bar(t)}</td><td>${t.ok ? '<b class="st-pour">passe</b>' : C.kind === 'vote' ? `<b class="st-contre">garde ${n(t.was)}</b>` : '<b class="st-contre">désapprouvé</b>'}</td></tr>`).join('')}</table>`;
  const am = C.am.length ? `<table class="grid even free"><tr><th>Siège</th><th>Il demande</th><th>Pris sur</th><th></th></tr>${C.am.map(a => `<tr><td>${COUNCIL_SEATS[a.seat].name}</td><td>${n(a.v)} pour ${theMinistry(a.m)}</td><td>les chantiers ${duMinistere(a.from)}</td><td style="white-space:nowrap">${a.st ? a.st === 'yes' ? '<b class="st-pour">accepté</b>' : '<b class="st-contre">refusé</b>' : C.done ? 'sans réponse' : `${button('council-budget-am', 'Accepter', `data-id="${a.id}" data-v="1" class="small"`)} ${button('council-budget-am', 'Refuser', `data-id="${a.id}" class="small"`)}`}</td></tr>`).join('')}</table>` : '<p>Aucun siège n’en a déposé.</p>';
  if (C.done) return head + `<h4>${when}</h4>${table}<h4>Amendements</h4>${am}`;
  const all = councilOpen().map(s => ({ s, O: L.map(t => t.O.find(o => o.seat === s)).filter(Boolean) })).map(x => ({ ...x, no: x.O.filter(o => !o.ok), best: (x.O.some(o => !o.ok) ? x.O.filter(o => !o.ok) : x.O).slice().sort((a, b) => b.own - a.own || Math.abs(b.v) - Math.abs(a.v))[0] })).sort((a, b) => b.no.length - a.no.length);
  const why = seat ? all.find(x => x.s === seat) : null, blocked = !seat ? 'Choisissez un siège.' : C.steps <= 0 ? 'Vos trois démarches sont faites.' : C.heard[seat] ? 'Vous l’avez déjà reçu.' : '';
  return head + `<div class="bud-two"><div><h4>${when}</h4>${table}<h4>Amendements</h4>${am}<p class="sub">${C.kind === 'vote' ? 'Un chapitre refusé garde son montant de l’an dernier. Le reste s’applique.' : 'Le conseil donne son avis : le budget s’applique dans tous les cas, mais il s’en souvient.'}</p></div>
    <aside class="co-tally"><div><h4>Ce qu’ils y gagnent</h4></div><div class="co-list">${all.map(x => `<button class="co-voter${seat === x.s ? ' on' : ''}" data-action="council-seat" data-seat="${x.s}">${portraitSvg(M[x.s].name)}<span><b>${COUNCIL_SEATS[x.s].name}</b><small>${esc(x.best ? x.best.why : '')}</small></span><b class="${x.no.length ? 'st-contre' : 'st-pour'}">${x.no.length ? `contre ${fmtP(x.no.length)} chapitre${x.no.length > 1 ? 's' : ''}` : 'pour'}</b></button>`).join('')}</div>
      <div><h4>Vos démarches : ${fmtP(C.steps)} sur ${fmtP(SESSION.steps)}</h4><small class="co-target">${why ? why.no.length ? `${COUNCIL_SEATS[seat].name}, contre : ${why.no.map(o => lowerFirst(chapterName(o.c))).join(', ')}.` : `${COUNCIL_SEATS[seat].name} votera pour.` : 'Choisissez un siège dans la liste.'}</small><div class="co-steps">${button('council-budget-hear', 'Le recevoir', `data-seat="${seat || ''}" ${blocked ? `disabled title="${blocked}"` : ''}`)}</div></div></aside></div>`;
}

// ---------- Lois ----------
function councilLawsHtml() {
  const { C, N, law } = councilView(), D = ui.councilDraft && ui.councilDraft.law === law.id ? ui.councilDraft.changes : {}, way = lawWay(law.id), wait = lawWait(law.id);
  const changes = Object.fromEntries(Object.entries(D).filter(([k, o]) => voletCur(k) !== o)), has = Object.keys(changes).length > 0, err = has ? councilBlocked(law.id, changes) : '';
  // Rangées par type : une ligne d'onglets, et seulement les lois du type choisi, avec l'état de chaque volet
  const of = t => COUNCIL_LAWS.filter(L => L.type === t);
  let html = councilHead('Lois') + `<p class="gdp-tabs law-types">${Object.entries(LAW_TYPES).map(([t, n]) => button('council-law', `${n} <small>${fmt(of(t).length)}</small>`, `data-law="${of(t)[0].id}" class="${t === law.type ? 'active' : ''}"`)).join(' ')}</p>` + '<div class="co-three laws"><div class="co-left"><div>' + of(law.type).map(L => `<button class="co-subject${L === law ? ' on' : ''}" data-action="council-law" data-law="${L.id}"><b>${L.name}</b>${L.volets.map(([k, n]) => `<small>${n} : <i>${voletWritten(k) ? voletOption(k, voletCur(k)).name : 'à écrire'}</i></small>`).join('')}</button>`).join('') + '</div></div>';
  let foot;
  if (wait) foot = `<small>Cette loi a déjà changé dans l’année. Prochaine modification possible le ${shortDate(wait)}.</small>`;
  else if (way === 'ordonnance') foot = `<small>${has ? 'Appliquée tout de suite. Les sièges que cela blesse s’en souviendront.' : 'Choisissez une option : vous verrez ce qu’en pense chaque siège.'}</small>${button('council-order', 'Signer l’ordonnance', has && !err ? '' : `disabled title="${esc(err || 'Choisissez d’abord une option')}"`)}`;
  else {
    const closed = N.stage === 'programme';
    foot = `<small>${!has ? 'Choisissez une option : vous verrez ce qu’en pense chaque siège.' : C.maker === 'vote' ? 'À la session, il faut une majorité. Un décret s’applique tout de suite, mais tombe si le conseil ne le confirme pas.' : 'Le conseil donnera son avis, puis vous déciderez.'}</small><span>`
      + `${C.maker === 'vote' ? button('council-order', 'Prendre un décret', has && !err ? '' : 'disabled') + ' ' : ''}${button('council-propose', closed ? 'Programme déjà sorti' : 'Porter à la session', has && !err && !closed ? '' : 'disabled')}</span>`;
  }
  html += councilLawHtml(law, D, null, !wait, foot);
  if (has && !err) return html + councilTallyHtml({ from: 'gov', law: law.id, changes }, '', 'Ce que le conseil en pense') + '</div>';
  if (C.maker !== 'seul') return html + `<aside class="co-tally">${councilVotesHtml(true)}</aside></div>`;
  return html + `<aside class="co-tally"><h4>Ce que chaque siège voudrait</h4><div class="co-list">${councilOpen().map(s => { const w = councilWish(s); return `<div class="co-voter">${portraitSvg(C.members[s].name)}<span><b>${COUNCIL_SEATS[s].name}</b><small>${w ? `${esc(voletOption(w.key, w.o).name)}. ${esc(w.why)}` : 'Rien à demander pour l’instant.'}</small></span></div>`; }).join('')}</div></aside></div>`;
}

// ---------- Archives : les sessions passées, texte par texte ----------
function councilPastHtml() {
  const V = councilState().votes, key = v => v.session, S = [...new Set(V.map(key))].slice(0, 12); if (!S.length) return councilHead('Archives') + note('Aucune session n’a encore voté.');
  const cur = S.includes(ui.votesSee) ? ui.votesSee : S[0], L = V.filter(v => key(v) === cur), who = (v, w) => Object.entries(v.votes || {}).filter(([, x]) => x === w).map(([s]) => COUNCIL_SEATS[s].name).join(', ') || '—';
  return councilHead('Archives') + ecoTabs('votesSee', S.map(s => [s, s.charAt(0).toUpperCase() + s.slice(1)]), cur) + `<table class="grid even free"><tr><th>Loi</th><th>Texte</th><th>Porté par</th><th>Pour</th><th>Contre</th><th>Abstentions</th><th>Il fallait</th><th>Résultat</th></tr>${L.map(v => { const n = Object.keys(v.votes || {}).length, maj = v.maj || Math.floor(n / 2) + 1; return `<tr><td>${esc(councilLaw(v.law).name)}</td><td>${esc(v.name)}</td><td>${v.from === 'gov' ? 'vous' : v.from === 'decree' ? 'votre décret' : v.seat ? `le siège ${COUNCIL_SEATS[v.seat].of}` : '—'}</td><td><b>${fmtP(v.pour)}</b><br><small>${who(v, 1)}</small></td><td><b>${fmtP(v.contre)}</b><br><small>${who(v, -1)}</small></td><td><b>${fmtP(Math.max(0, n - v.pour - v.contre))}</b><br><small>${who(v, 0)}</small></td><td>${fmtP(maj)} sur ${fmtP(n)}</td><td><b>${v.result}</b></td></tr>`; }).join('')}</table>`;
}

// ---------- Personnalités : l'annuaire en cartes d'identité, un groupe à la fois ----------
function councilHtml() {
  const list = personalities(), G = COUNCIL_GROUPS.filter(g => list.some(x => x.group === g)), g = G.includes(ui.peopleGroup) ? ui.peopleGroup : G[0];
  return councilRoomHtml() + councilBudgetHtml() + councilSessionHtml() + councilLawsHtml() + councilHead('Personnalités') + `<p class="gdp-tabs">${G.map(x => button('people-group', x, `data-group="${esc(x)}" class="${x === g ? 'active' : ''}"`)).join(' ')}</p>` + peopleHtml(list.filter(x => x.group === g)) + councilPastHtml();
}

// ---------- Les boutons du Conseil (appelé par onAction) ----------
function councilAction(btn) {
  const d = btn.dataset, id = Number(d.id), done = (err, ok) => toast(err || ok);
  switch (d.action) {
    case 'people-group': ui.peopleGroup = d.group; break;
    case 'council-seat': ui.councilSeat = d.seat; break;
    case 'council-budget-am': done(budgetAnswer(id, d.v === '1'), d.v === '1' ? 'Amendement accepté' : 'Amendement refusé'); break;
    case 'council-budget-hear': done(budgetHear(d.seat), 'Il a été reçu'); break;
    case 'council-item': ui.councilItem = id; break;
    case 'council-law': ui.councilLaw = d.law; ui.councilDraft = null; break;
    case 'council-pick': { const L = councilView().law; if (!ui.councilDraft || ui.councilDraft.law !== L.id) ui.councilDraft = { law: L.id, changes: {} }; ui.councilDraft.changes[d.key] = d.o; break; }
    case 'council-edit': { const it = councilItemById(id); if (it) { ui.councilLaw = it.law; ui.councilDraft = { law: it.law, changes: { ...it.changes } }; ui.pages.council = 'Lois'; } break; }
    case 'council-order': case 'council-propose': {
      const X = ui.councilDraft;
      if (!X) break;
      const order = d.action === 'council-order', text = `${councilLaw(X.law).name} : ${changesText(X.changes)}`, err = order ? councilOrder(X.law, X.changes) : councilPropose(X.law, X.changes);
      done(err, order ? 'Loi changée, inscrite au registre' : `Porté à la session d’${state.council.next.label}`);
      if (!err) { recordChoice('Conseil', `${order ? 'loi changée' : 'texte porté au conseil'} : ${text}`); ui.councilDraft = null; if (!order) { ui.councilItem = state.council.next.items[0].id; ui.pages.council = 'Session'; } }
      break;
    }
    case 'council-withdraw': { const err = councilWithdraw(id); done(err, 'Texte retiré'); if (!err) recordChoice('Conseil', 'texte retiré'); break; }
    case 'council-stance': { const err = councilStance(id, Number(d.s)); done(err, Number(d.s) > 0 ? 'Vous soutenez ce texte' : 'Vous vous opposez à ce texte'); if (!err) recordChoice('Conseil', Number(d.s) > 0 ? 'texte soutenu' : 'texte combattu'); break; }
    case 'council-step': { const err = councilStep(id, d.seat, d.kind); done(err, { audience: 'Audience accordée', clause: 'Point cédé', pledge: 'Promesse faite' }[d.kind]); if (!err) recordChoice('Conseil', `${{ audience: 'audience', clause: 'point cédé', pledge: 'promesse' }[d.kind]} : siège ${COUNCIL_SEATS[d.seat].of}`); break; }
    case 'council-revoke': { const err = councilRevoke(d.seat); done(err, 'Membre révoqué'); if (!err) recordChoice('Conseil', `membre révoqué : siège ${COUNCIL_SEATS[d.seat].of}`); break; }
    case 'council-paper': {
      const piece = paraList().find(p => p.key === 'cou:' + id), snap = piece && paraBuild(piece), err = councilPaperDo(id, d.do);
      const label = { reponse: 'Répondu', oui: snap && snap.src.type === 'avis' ? 'Loi signée' : 'Accordé', non: snap && snap.src.type === 'avis' ? 'Renoncé' : 'Refusé' }[d.do];
      done(err, label);
      if (!err && snap) { paraArchive(snap, label, null); recordChoice('Conseil', `${label.toLowerCase()} : ${snap.subject}`); }
      break;
    }
    default: return false;
  }
  return true;
}
