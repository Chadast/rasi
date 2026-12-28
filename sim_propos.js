'use strict';
// Rasi – les propositions de septembre (temps 2 de l'exercice budgétaire, maquettes validées par l'auteur le 24 décembre 2026). Le 15 septembre, chaque groupe présente
// trois questions d'orientation nées des faits de l'année, puis les programmes qui en sortent, puis les projets de ses ministères. Le Gouverneur prévalide ;
// l'arbitrage du 1er octobre (sim_session.js) fait entrer le tout dans l'argent disponible. Sans réponse, l'avis du secrétaire vaut.
// Une réponse agit par des données (fx) : cut écarte des chantiers, add en demande, prog et means règlent les programmes, line et dist règlent un budget, send envoie une mission.

const PROPS = { day: [8, 15], per: 3, progs: 4, keepShare: 0.01 }; // un programme sans lien avec une orientation n'est poussé d'office que sous 1 % du PIB
const PROG_HOME = { logement: 'politics' }; // les Travaux publics bâtissent, mais le toit est une affaire politique
const progGroup = k => PROG_HOME[k] || groupOf(PROGRAMMES[k].ministry);
const propsReady = pl => !!(pl && pl.props);

// ---------- Les questions ----------
// { id, w : poids, title, sec : ce que dit le secrétaire, foe : [ministère, ce qu'il répond], adv : le choix conseillé, opts : [{ label, text, fx }] }
const inWorks = p => ['active', 'queued', 'planned'].includes(p.status);
function propsQuestions(k) {
  const Q = [], mins = SECRETARIES[k].mins, W = bilanWorks(mins), h = state.hh, open = K => { const c = PROGRAMMES[K] && progPending(K) && progCheap(K); return c || null; };
  const can = (p, half) => { if (!open(p)) return false; const K = PROGRAMMES[p], m = K.advice ? K.advice() : Object.keys(K.means)[0]; return !propBlock(p, m, progDraft(p, m), half); }; // un secrétaire ne conseille pas ce qui ne peut pas partir
  const finish = () => { if (W.stuck.length < 3) return; Q.push({ id: 'finish', w: 40 + Math.min(40, W.stuck.length), title: 'Chantiers ouverts et chantiers nouveaux',
    sec: `${bP(W.stuck.length)} chantiers sont ouverts et arrêtés, faute de matériaux\u00a0: ${bilanMissText(W.miss)}. Ils coûtent, et ne rapportent rien. Je propose de les finir d’abord, et de n’ouvrir que l’urgent.`,
    foe: [{ productivity: 'transport', human: 'school', security: 'defense', politics: 'interior' }[k], { productivity: 'Un entrepôt plein n’attend pas les planches des autres. Si l’on arrête tout, on perdra des vivres pour économiser du bois.', human: 'Une classe de plus n’attend pas que tous les murs du pays soient secs. Un enfant de sept ans n’a sept ans qu’une fois.', security: 'Une frontière ne prévient pas. Je préfère un poste commencé à pas de poste du tout.', politics: 'Il arrive du monde chaque mois. Ces gens n’attendront pas que nos chantiers soient finis pour s’installer.' }[k]], adv: 1,
    opts: [{ label: 'Tout finir avant d’ouvrir', text: 'Aucun chantier nouveau l’an prochain, sauf ceux que la Commission exige.', fx: { cut: ['new'] } }, { label: 'Finir d’abord, sauf l’urgent', text: 'Les entrepôts pleins, les vivres et ce que la Commission exige passent quand même.', fx: { cut: ['calm'] } }, { label: 'Ouvrir comme prévu', text: 'Les nouveaux chantiers partagent les matériaux avec les anciens.', fx: {} }] }); };
  if (k === 'productivity') {
    const farms = liveSites('farm').length, cov = h ? h.coverage : 1, fh = bHeads('farm'), food = goodMonth('food'), viv = open('vivrier');
    if (farms >= 4) { const hungry = cov < 0.92, five = food.use > 0 ? food.prod / (food.use * Math.pow(1 + growthYear(), 5)) : 1; Q.push({ id: 'fields', w: 55 + (hungry ? 30 : 0), title: 'Outils et bras dans les fermes',
      sec: hungry ? `Il manque ${bPc(1 - cov)} des vivres. Je ne vais pas vous dire d’attendre les charrues : ouvrons quelques fermes, et équipons celles que nous avons.` : `Nos fermes occupent ${bP(fh)} personnes, et chacune récolte ${fmt(Math.round(food.prod / Math.max(1, fh) * 10) / 10)} sacs par mois. Je propose de n’en ouvrir aucune tant que les nôtres n’ont pas leurs machines.`,
      foe: ['agriculture', five < 1 ? `Les machines attendront leurs planches, et le pays grandit. À ce rythme, nos récoltes ne couvriront que ${bPc(five)} des vivres dans cinq ans.` : 'Les machines, je les attends depuis des années. Un champ de plus, lui, donne sa récolte dès la première saison.'], adv: hungry ? 1 : 0,
      opts: [{ label: 'Équiper d’abord', text: `Aucune ferme nouvelle.${viv && !propBlock('vivrier', 'modern', progDraft('vivrier', 'modern')) ? ' Le programme vivrier achète des machines.' : ''}`, fx: { cut: ['type:farm'], means: { vivrier: 'modern' }, prog: { vivrier: 'yes' } } }, { label: 'Équiper, et ouvrir un peu', text: `Une ferme demandée sur deux est bâtie.${viv && !propBlock('vivrier', 'mix', progDraft('vivrier', 'mix'), true) ? ' Le programme vivrier partage entre champs et machines, en petit.' : ''}`, fx: { cut: ['half:farm'], means: { vivrier: 'mix' }, prog: { vivrier: 'small' } } }, { label: 'Ouvrir des fermes', text: 'Toutes les fermes demandées sont bâties. Il faudra trouver leurs bras.', fx: { means: { vivrier: 'sites' }, prog: { vivrier: 'yes' } } }] }); }
    const quay = Math.max(0, ...allPorts().map(P => P.quayUse || 0)), herd = open('elevage'), port = open('port'), exp = open('exporter');
    if (quay > 0.85 && (port || herd || exp)) { const c = state.contracts.filter(c => c.endDay > state.day && c.lastMonth && c.lastMonth.required > 0 && c.lastMonth.delivered < c.lastMonth.required * 0.85).sort((a, b) => (b.lastMonth.required - b.lastMonth.delivered) * b.price - (a.lastMonth.required - a.lastMonth.delivered) * a.price)[0], m = goodMonth('milk');
      Q.push({ id: 'quay', w: 62, title: 'Le quai et les clients',
        sec: `Le quai travaille à ${bPc(Math.min(1, quay))}. ${c ? `${MARKETS[c.partner].name} attend ${cargo(c.good, c.monthly)} par mois et n’en a reçu que ${bN(c.lastMonth.delivered)}. Un contrat de plus serait une pénalité de plus.` : 'Les navires attendent leur tour, et chaque semaine d’attente se paie.'} Le quai passe avant les clients.`,
        foe: ['commerce', herd && m.prod > 0 ? `Nous ne vendons que ${bPc(Math.min(1, m.use / m.prod))} de notre lait. Il n’a pas besoin du quai pour trouver preneur, il a besoin de laiteries.` : 'Un quai vide coûte autant qu’un quai plein. Donnez-moi les clients, et le quai se paiera tout seul.'], adv: 0,
        opts: [{ label: 'Le quai d’abord', text: `${port ? 'Un port neuf. ' : ''}Aucun chantier pour l’export avant qu’il n’ouvre.`, fx: { cut: ['export'], prog: { port: 'yes', elevage: 'later', exporter: 'later' } } }, { label: 'Les clients d’abord', text: `${herd ? 'Des laiteries et des abattoirs. ' : ''}Le quai attend un an.`, fx: { cut: ['quay'], prog: { port: 'later', elevage: 'yes', exporter: 'yes' } } }, { label: 'Les deux à la fois', text: 'Chaque programme commence en petit, à la moitié.', fx: { prog: { port: 'small', elevage: 'small', exporter: 'small' } } }] }); }
    finish();
    const imp = can('importer', true) && open('importer'); if (imp) { const g = imp.g, b = goodMonth(g), a = can('importer') ? 0 : can('importer', true) ? 1 : 2; Q.push({ id: 'make', w: 44, title: 'Fabrication et importation', sec: `${bCap(GOODS[g].name)} : ${bPc(importShare(g))} de ce que nous consommons vient de l’étranger, pour ${bN(b.imp * GOODS[g].importPrice * 12)} par an. Le produire ici ne coûte pas plus cher. ${['Je propose de le faire, et cet argent restera au pays.', 'Je propose un premier site : nous n’avons pas les bras pour plus.', 'Mais les bras manquent cette année. Je propose d’attendre.'][a]}`,
      foe: ['commerce', 'Celui qui nous le vend nous achète aussi. Et une usine mal réglée perd plus en un an qu’une douane en dix.'], adv: a,
      opts: [{ label: 'Le produire ici', text: `De quoi couvrir la moitié du besoin.`, fx: { prog: { importer: 'yes' } } }, { label: 'Un premier site', text: 'La moitié du programme, pour apprendre.', fx: { prog: { importer: 'small' } } }, { label: 'Acheter encore un an', text: 'L’argent va ailleurs.', fx: { prog: { importer: 'later' } } }] }); }
    const lose = lossEnts(), asks = budgetAsks().entOpex; if (asks && lose.length >= 2) Q.push({ id: 'losses', w: 36 + Math.min(16, asks.fair / 20000), title: 'Les entreprises qui perdent', sec: `${bP(lose.length)} entreprises publiques perdent de l’argent : ${affList(lose.slice(0, 3).map(t => ENTERPRISES[t].name))}. Il faut ${bN(asks.fair)} pour les tenir six mois. Je propose d’en payer la moitié : le reste, elles le trouveront chez elles.`,
      foe: ['holdings', 'Une entreprise qui ne paie plus ses ouvriers les perd. On les remplace en un an, et on les paie plus cher.'], adv: 1,
      opts: [{ label: 'Payer toutes les pertes', text: 'Six mois d’aide pour chacune.', fx: { line: { entOpex: 1 } } }, { label: 'En payer la moitié', text: 'Elles vivent sur leur caisse, ou réduisent leurs équipes.', fx: { line: { entOpex: 0.5 } } }, { label: 'Ne rien payer', text: 'Celles qui n’ont plus de caisse s’arrêtent.', fx: { line: { entOpex: 0 } } }] });
    const run = hqBuilt('research') ? R_().programs.filter(p => techLeft(p.tech) > 0).length : 0; if (run >= 2) Q.push({ id: 'research', w: 30 + run * 3, title: 'Recherches en cours et recherches nouvelles', sec: `${bP(run)} recherches sont ouvertes. Une équipe finit plus vite un travail que quatre. Je propose de n’en ouvrir aucune avant que celles-là n’aboutissent.`,
      foe: ['research', 'Une recherche prend deux ans. Celle qu’on n’ouvre pas cette année manquera dans deux ans, et on me demandera pourquoi.'], adv: 0,
      opts: [{ label: 'Finir d’abord', text: 'Aucune recherche nouvelle, et un budget plus petit.', fx: { cut: ['tech'], line: { research: 'run' } } }, { label: 'En ouvrir aussi', text: 'Les recherches demandées partent le 1er janvier.', fx: {} }] });
    const bas = open('bassin'), en = open('energie'); if (!Q.some(q => q.id === 'make') && (can('bassin') || can('energie'))) Q.push({ id: 'under', w: 32, title: 'Le sous-sol et le bois', sec: `${(bas || en).why} Ouvrir le sous-sol prend du temps : si l’on veut une mine dans trois ans, c’est maintenant qu’il faut chercher.`,
      foe: ['agriculture', 'Chaque homme envoyé au fond manque au champ. Et nous avons encore du bois.'], adv: 1,
      opts: [{ label: 'Chercher et ouvrir', text: 'Le programme part en entier.', fx: { prog: { bassin: 'yes', energie: 'yes' } } }, { label: 'Commencer par un seul bassin', text: 'On cherche, on ouvre si l’on trouve. Le reste attend.', fx: { prog: { bassin: 'yes', energie: 'later' } } }, { label: 'Attendre', text: 'Le bois suffit encore un an.', fx: { prog: { bassin: 'later', energie: 'later' } } }] });
  }
  if (k === 'human') {
    const care = healthCoverage(), hosp = hospitals().length, san = can('sante', true), one = !san && !!open('sante'); if (care < 0.75 || !hosp) Q.push({ id: 'care', w: 60, title: 'Dispensaires et hôpitaux', sec: `${bPc(care)} des gens ont un soignant à portée, et ${hosp ? `${bS(hosp, 'hôpital reçoit', 'hôpitaux reçoivent')} les cas graves` : 'il n’y a pas d’hôpital'}. ${care < 0.5 ? 'Je propose les dispensaires d’abord : on meurt surtout de n’avoir vu personne.' : 'Les dispensaires sont là. Ce qui manque, c’est l’endroit où ils envoient ce qu’ils ne savent pas soigner.'}`,
      foe: ['health', care < 0.5 ? 'Un dispensaire ne sauve pas une femme dont l’accouchement tourne mal. Il me faut un médecin et une salle.' : 'Il reste des villages où l’on marche une journée pour une dose de quinine. Ne les oubliez pas.'], adv: care < 0.5 ? 0 : 1,
      opts: [{ label: 'Des dispensaires d’abord', text: san ? 'Le programme part. L’hôpital attend.' : one ? 'Un dispensaire de plus, là où il y a le plus de monde. L’hôpital attend.' : 'Les dispensaires demandés sont bâtis. L’hôpital attend.', fx: { cut: ['type:hospital'], ...(one ? { add: ['building:dispensaryExtra'] } : { prog: { sante: 'yes' } }) } }, { label: hosp ? 'Un hôpital de plus' : 'Un hôpital d’abord', text: 'Un hôpital, qu’un médecin doit ouvrir.', fx: { add: ['building:hospital'], prog: { sante: 'later' } } }, { label: 'Un peu des deux', text: one ? 'Un hôpital, et un dispensaire de plus.' : 'Un hôpital, et la moitié des dispensaires.', fx: one ? { add: ['building:hospital', 'building:dispensaryExtra'] } : { add: ['building:hospital'], prog: { sante: 'small' } } }] });
    const kids = kidsPrimary(), share = (state.school || {}).share || 0, ec = open('ecole'), vT = Math.round(adminVacant('T')); if (schoolFounded()) Q.push({ id: 'school', w: 52, title: 'Classes et techniciens', sec: `${bPc(share)} des enfants sont en classe. ${vT >= 1 ? `Dans le même temps, ${bS(vT, 'poste de technicien reste vide', 'postes de technicien restent vides')}.` : 'Tous nos postes de technicien sont tenus.'} ${vT >= 3 ? 'Je propose le lycée d’abord : un pays ne tient pas sans ceux qui savent.' : 'Je propose les petites classes : c’est là que tout commence, et cela prend dix ans.'}`,
      foe: ['school', vT >= 3 ? `${bP(Math.max(0, Math.round(kids * (1 - share))))} enfants restent dehors. On ne fait pas de lycéens avec des enfants qui ne savent pas lire.` : 'Sans lycée, nos meilleurs élèves s’arrêtent à douze ans. Vous irez chercher vos techniciens à l’étranger, et vous les paierez le double.'], adv: vT >= 3 ? 1 : 0,
      opts: [{ label: 'Des classes de primaire', text: ec ? 'Le programme d’écoles part, au rythme des maîtres.' : 'Une école primaire de plus.', fx: ec ? { prog: { ecole: 'yes' } } : { add: ['building:primarySchool'] } }, { label: 'Un lycée', text: 'Quatre-vingts places. Ils sortent qualifiés.', fx: { add: ['building:lycee'], prog: { ecole: 'later' } } }, { label: 'Un peu des deux', text: ec ? 'Un lycée, et la moitié des écoles.' : 'Un lycée, et une école primaire.', fx: ec ? { add: ['building:lycee'], prog: { ecole: 'small' } } : { add: ['building:lycee', 'building:primarySchool'] } }] });
    const qn = medState().quinine; if (qn && state.offices.some(o => o.type === 'dispensary')) { const mal = ((medState().y.by || {}).malaria || {}).dead || 0; Q.push({ id: 'quinine', w: 34 + Math.min(20, mal / 10), title: 'La quinine', sec: `Le paludisme a pris ${bP(mal)} personnes depuis janvier. ${qn.policy === 'all' ? 'Nous donnons déjà la quinine aux plus fragiles avant qu’ils ne tombent malades. Je propose de continuer.' : 'Je propose de donner la quinine aux petits enfants et aux nouveaux venus avant qu’ils ne tombent malades.'}`,
      foe: ['health', 'Il en faut bien plus, et elle met huit semaines à venir. Si elle manque au mois de juin, ce sont les malades qui n’en auront pas.'], adv: 0,
      opts: [{ label: 'Protéger les plus fragiles', text: 'Une dose régulière là où il y a un dispensaire.', fx: { quinine: 'all' } }, { label: 'Garder la quinine pour les malades', text: 'On soigne ceux qui ont la fièvre.', fx: { quinine: 'sick' } }] }); }
    finish();
  }
  if (k === 'security') {
    const def = open('defense'); if (def && (can('defense') || can('defense', true))) Q.push({ id: 'border', w: 50, title: 'Les postes de frontière', sec: `${def.why} Chaque poste demande une garnison toute l’année. Je propose de commencer par un seul côté.`, foe: ['defense', 'Une frontière à moitié gardée est une frontière ouverte. Celui qui veut passer passera là où nous ne sommes pas.'], adv: 1,
      opts: [{ label: 'Garder toutes les frontières', text: 'Le programme part en entier.', fx: { prog: { defense: 'yes' } } }, { label: 'Commencer par un côté', text: 'La moitié des postes.', fx: { prog: { defense: 'small' } } }, { label: 'Tenir ce que nous avons', text: 'Aucun poste nouveau.', fx: { cut: ['type:borderPost'], prog: { defense: 'later' } } }] });
    const C = Object.keys(state.relations).filter(c => MARKETS[c] && MISSIONS[c]).sort((a, b) => relationOf(a) - relationOf(b)), away = new Set(state.missions.map(m => m.country)), cold = C.filter(c => !away.has(c))[0], sold = state.contracts.filter(c => c.endDay > state.day).reduce((t, c) => { t[c.partner] = (t[c.partner] || 0) + c.monthly * c.price; return t; }, {}), big = Object.keys(sold).filter(c => MISSIONS[c] && !away.has(c)).sort((a, b) => sold[b] - sold[a])[0];
    if (cold) { const other = big && big !== cold ? big : C.filter(c => !away.has(c) && c !== cold).pop(), nm = c => MARKETS[c].name; Q.push({ id: 'friends', w: 48, title: 'Nos envoyés à l’étranger', sec: big && relationOf(big) < 30 ? `${nm(big)} est notre plus gros client, et il nous accorde ${bP(relationOf(big))} sur 100. Avant d’aller frapper ailleurs, allons lui parler.` : `${nm(cold)} nous connaît à peine : ${bP(relationOf(cold))} sur 100. Un envoyé coûte peu, et une porte ouverte sert le jour où une autre se ferme.`,
      foe: ['foreign', big && relationOf(big) < 30 ? `On ne vit pas d’un seul client. ${nm(big === cold && other ? other : cold)} aussi attend un geste, et mes envoyés se comptent sur une main.` : `Nos clients d’abord. Un pays qui ne nous achète rien peut attendre ; ${other ? nm(other) : 'celui qui nous paie'}, non.`], adv: big && relationOf(big) < 30 && other && big !== cold ? 1 : 0,
      opts: [{ label: `Un envoyé à ${nm(cold)}`, text: 'Il part en janvier, s’il y a un envoyé libre.', fx: { send: [cold, 'explore'] } }, ...(other ? [{ label: `Un envoyé à ${nm(other)}`, text: 'Il part en janvier, s’il y a un envoyé libre.', fx: { send: [other, 'explore'] } }] : []), { label: 'Rester chez nous', text: 'Aucune mission au programme.', fx: {} }] }); }
    if (!routeOpen('irin') && !activeTransit() && hqBuilt('foreign') && state.border) { const V = TRANSIT.via.filter(c => MARKETS[c] && MISSIONS[c] && (c !== 'aarin' || aarinOpen())).sort((a, b) => relationOf(b) - relationOf(a)).slice(0, 2); if (V.length) Q.push({ id: 'transit', w: 46, title: 'La route d’Irin', sec: `Irin est le plus grand marché du continent, et aucune caisse n’en vient : il faut traverser un pays qui ne nous a rien accordé. Je propose de le demander à ${MARKETS[V[0]].name}.`,
      foe: ['finance', `Ce pays prendra entre ${bPc(TRANSIT.feeRange[0])} et ${bPc(TRANSIT.feeRange[1])} de tout ce qui passe. Et il saura qu’il peut fermer la route quand il veut.`], adv: 0,
      opts: [...V.map(c => ({ label: `Le demander à ${MARKETS[c].name}`, text: `Une mission en janvier. Relation : ${bP(relationOf(c))} sur 100.`, fx: { send: [c, 'transit'] } })), { label: 'Attendre', text: 'La route d’Irin reste fermée.', fx: {} }] }); }
    finish();
  }
  if (k === 'politics') {
    const lg = open('logement'), et = open('etat'), ok = can('logement'), go = can('logement', true) || can('etat', true), slum = h && h.housing ? h.housing.total : 0; if (go && !housingOffice()) Q.push({ id: 'roof', w: 56, title: 'Maisons et bureaux', sec: `${lg ? `${bP(slum)} personnes vivent sous un abri de fortune.` : 'Presque tout le monde a un toit.'} ${et ? et.why + ' ' : ''}${ok ? 'Je propose le toit d’abord. Un bureau se fait attendre, la pluie non.' : lg && !et ? 'Il faudrait bâtir, mais les bras manquent cette année.' : `${lg ? 'Pour bâtir, les bras manquent cette année. ' : ''}Je propose d’ouvrir ces bureaux : on ne gouverne pas des gens qu’on n’a pas inscrits.`}`,
      foe: ok ? ['interior', 'Une ville sans police ni registre, c’est un camp. Bâtissez les maisons, mais envoyez-moi avec.'] : ['finance', 'Un bureau se paie tous les mois, pas une fois. Demandez-moi plutôt où sont les techniciens qui le tiendront.'], adv: ok || !et ? 0 : 1,
      opts: [{ label: 'Le toit d’abord', text: 'Des bourgs et des maisons, que les familles paient chaque mois.', fx: { prog: { logement: 'yes', etat: 'later' } } }, { label: 'Les bureaux d’abord', text: 'Police, état civil et juge de paix dans les districts.', fx: { prog: { logement: 'later', etat: 'yes' } } }, { label: 'Un peu des deux', text: 'La moitié de chaque programme.', fx: { prog: { logement: 'small', etat: 'small' } } }] });
    const J = justiceFounded() ? justiceState() : null; if (J && J.delay > JUSTICE.fairMonths * 1.5) Q.push({ id: 'judge', w: 45, title: 'Juges et police', sec: `Un jugement prend ${bP(J.delay)} mois. Passé ${bP(JUSTICE.fairMonths)}, on ne croit plus au juge. Je propose une salle de plus.`, foe: ['interior', 'Un juge ne court après personne. Donnez-moi des agents, et il aura moins de monde à juger.'], adv: 0,
      opts: [{ label: 'Un tribunal de plus', text: 'Il juge une vingtaine d’affaires par mois.', fx: { add: ['building:tribunal'] } }, { label: 'Un poste de police de plus', text: 'Il couvre cinq kilomètres autour de lui.', fx: { add: ['building:police'] } }, { label: 'Ni l’un ni l’autre', text: 'On fait avec ce que nous avons.', fx: { cut: ['type:tribunal', 'type:police'] } }] });
    const D = (state.districts || []).filter(d => d.budget && d.budget.year === (state.planning || {}).year && d.budget.ask + (d.budget.opAsk || 0) > 1), ask = D.reduce((t, d) => t + d.budget.ask + (d.budget.opAsk || 0), 0); if (ask > 500) Q.push({ id: 'districts', w: 42, title: 'L’argent des districts', sec: `${D.length > 1 ? `${bP(D.length)} districts demandent ${bN(ask)} en tout. Ils savent où le toit fuit, nous non.` : `${/^District/.test(D[0].name) ? 'Le d' + D[0].name.slice(1) : D[0].name} demande ${bN(ask)}. On y sait où le toit fuit, nous non.`} Je propose de donner ce qui est demandé.`, foe: ['finance', 'Un district dépense ce qu’on lui donne, puis redemande. Donnez la moitié : vous verrez ce qui était vraiment nécessaire.'], adv: 0,
      opts: [{ label: 'Tout donner', text: 'Leurs chantiers se font chez eux.', fx: { dist: 1 } }, { label: 'La moitié', text: 'Ils choisiront ce qui presse.', fx: { dist: 0.5 } }, { label: 'Rien cette année', text: 'Ils vivent sur leurs propres impôts.', fx: { dist: 0 } }] });
    finish();
  }
  // Un choix dit ce qui arrivera vraiment : un programme qui ne peut pas partir aujourd'hui est annoncé en attente
  for (const q of Q) for (const o of q.opts) { const fx = o.fx || {}, L = Object.entries(fx.prog || {}).filter(([p, st]) => st !== 'later' && open(p)).map(([p, st]) => { const K = PROGRAMMES[p], m = (fx.means || {})[p] || (K.advice ? K.advice() : Object.keys(K.means)[0]); return [K, propBlock(p, m, progDraft(p, m), st === 'small')]; }), B = L.filter(x => x[1]); if (B.length) o.text += ` ${B.map(([K, w]) => `« ${K.name} » devra attendre : ${w.charAt(0).toLowerCase() + w.slice(1)}`).join(' ')}`; }
  return Q.sort((a, b) => b.w - a.w).slice(0, PROPS.per);
}

// ---------- Ce que les réponses changent ----------
const propsOf = (pl, k) => pl.props.by[k];
const propsChoice = q => q.opts[q.sel ?? q.adv];
const propsAll = pl => propsReady(pl) ? Object.entries(pl.props.by).flatMap(([k, X]) => X.Q.map(q => ({ k, q, o: propsChoice(q), fx: propsChoice(q).fx || {} }))) : [];
// Pourquoi une étape est écartée : le libellé du choix, ou ''. Le compteur sert à « un sur deux »
function propsCutter(pl) {
  const L = propsAll(pl).filter(x => x.fx.cut), half = {};
  return (o, s) => {
    if (!L.length || !['project', 'action'].includes(s.kind) || o.mandatory) return '';
    const g = groupOf(s.ministry || o.ministry) || groupOf(o.ministry), P = s.type && PROJECTS[s.type], fac = P && P.effect && P.effect.facility, food = o.kind === 'food' || o.kind === 'storage' || o.kind === 'quay';
    for (const { k, o: ch, fx } of L) if (g === k) for (const c of fx.cut) {
      const [w, v] = c.split(':');
      if (w === 'tech' ? String(s.key).startsWith('a:tech:') : s.kind !== 'project' || o.orient ? false : w === 'new' ? true : w === 'calm' ? !food : w === 'type' ? s.type === v || fac === v : w === 'half' ? (s.type === v || fac === v) && (half[v] = (half[v] || 0) + 1) % 2 === 0 : w === 'export' ? /pour l’export/.test(o.why) : w === 'quay' ? o.kind === 'quay' : false) return ch.label;
    }
    return '';
  };
}
// Les chantiers qu'une réponse demande : des objectifs de plus, qui s'en vont si la réponse change
function propsAdd(pl) {
  const want = new Map(propsAll(pl).flatMap(x => (x.fx.add || []).map(a => [a, { l: x.o.label, k: x.k }])));
  pl.objectives = pl.objectives.filter(o => !o.orient || want.has(o.key));
  for (const [key, w] of want) { const old = pl.objectives.find(o => o.key === key); if (old) { old.keep = true; continue; }
    const arg = key.slice(key.indexOf(':') + 1), o = mkObjective('building', arg, { source: 'player', prio: 70, why: `vous avez choisi « ${w.l} »` }); if (!ministryActive(o.ministry)) continue;
    const near = state.cells.filter(c => c.pop > 0 && !siteError(PROJECTS[arg], c)).sort((a, b) => b.pop - a.pop)[0]; if (near) { o.arg = `${arg}@${near.x},${near.y}`; }
    const desk = deskOf(o.ministry); pl.objectives.push({ ...o, id: state.nextId++, desk: ministerOf(desk) ? desk : 'governor', author: (ministerOf(desk) || {}).name || '', orient: true }); }
}
const propsLine = (pl, l) => { const x = propsAll(pl).find(y => y.fx.line && y.fx.line[l] !== undefined); return x ? x.fx.line[l] : 1; };
const propsDist = pl => { const x = propsAll(pl).find(y => y.fx.dist !== undefined); return x ? x.fx.dist : 1; };
// Les budgets à part, après les orientations et ce qui a été décoché
function propsLines(pl, L) {
  if (!propsReady(pl)) return L;
  for (const l of Object.keys(L)) { const f = propsLine(pl, l), off = (pl.props.off || {})[l];
    if (off || f === 0) delete L[l]; else if (l === 'research' && f === 'run') { const v = R_().programs.filter(p => techLeft(p.tech) > 0).reduce((t, p) => t + Math.min(1, 12 / Math.max(1, programPlan(p.tech, p.teams, p.pace).months)) * programCost(p.tech, p.teams, p.pace), 0); if (v < 1) delete L[l]; else { L[l].fair = Math.min(L[l].fair, v); L[l].ask = Math.min(L[l].ask, roundUp(v)); L[l].why = L[l].why.split(' ; ')[0]; } }
    else if (f < 1) { L[l].fair *= f; L[l].ask = roundUp(L[l].ask * f); } }
  return L;
}

// ---------- Les programmes majeurs ----------
// Sous la barre des 2 % du PIB, le ministère bâtit lui-même : ce que le parapheur ouvre déjà ainsi, et tout ce qui n'est que chantiers et pistes
const propSmall = (k, R, cost) => cost < progBar() && (PROG.small.includes(k) || R.every(r => !r.late && r.items.length && r.items.every(it => it.t === 'p' || it.t === 'road')));
const halfOf = R => R.map(r => { let n = 0, on = true; return { ...r, items: r.items.length < 2 ? r.items : r.items.filter(it => it.t === 'pay' ? on : (on = n++ % 2 === 0)) }; }); // un ouvrage sur deux ; les salaires d'un bureau suivent le leur
const progMeans = (pl, k) => { const K = PROGRAMMES[k], x = propsAll(pl).find(y => y.fx.means && y.fx.means[k]), m = x ? x.fx.means[k] : K.advice ? K.advice() : Object.keys(K.means)[0]; return K.means[m] ? m : Object.keys(K.means)[0]; };
// Pourquoi un programme ne peut pas partir, ou ''
function propBlock(k, m, D, half) {
  if (!D || !D.R.length || !(D.cost > 300)) return m === 'modern' ? 'Les Ateliers ne peuvent rien livrer de plus aujourd’hui.' : 'Rien à bâtir aujourd’hui.';
  const R = half ? halfOf(D.R) : D.R; if (propSmall(k, R, R.reduce((t, r) => t + roundCost(r), 0))) return '';
  if (totalPopulation() < PROG.minPop) return `Il faut ${fmtP(PROG.minPop)} habitants pour tenir une agence.`;
  if (m !== 'modern' && !['moderniser', 'refugies', 'ranchs', 'bassin'].includes(k) && freeHands() < PROG.freeHands) return 'Il manque des bras : ni chômeurs, ni paysans sans poste.';
  if (!mountOptions({ rounds: R, round: 0 }).some(o => o.on)) return 'Ni le budget ni l’épargne ne peuvent le payer.';
  return '';
}
// Un programme tel que le groupe le présente : son moyen, ce qu'on en décide, son coût en tout et la part de l'an prochain
function propProg(pl, k) {
  const m = progMeans(pl, k), D = progDraft(k, m), K = PROGRAMMES[k], x = propsAll(pl).find(y => y.fx.prog && y.fx.prog[k]), own = (pl.props.prog || {})[k];
  let st = own || (x ? x.fx.prog[k] : D && D.cost < gdpYear() * PROPS.keepShare ? 'yes' : 'later'); const full = propBlock(k, m, D), half = full ? propBlock(k, m, D, true) : '', block = st === 'small' ? half : full; if (block) st = 'later';
  const R = D ? st === 'small' ? halfOf(D.R) : D.R : [], cost = R.reduce((t, r) => t + roundCost(r), 0) + (K.early ? 60000 : 0), agency = !!D && !propSmall(k, R, cost); let year = 0;
  if (D && st !== 'later') { if (!agency) year = cost; else { const o = mountOptions({ rounds: R, round: 0 }).find(o => o.on), first = roundCost(R[0]) || (K.early ? 30000 : 0); year = first * (o ? o.parts.budget || 0 : 1); } }
  return { k, m, D, K, st, block, full, half, cost, agency, year: Math.round(year), items: R.flatMap(r => r.items), note: block || (own ? 'Votre choix' : x ? `Suit «\u00a0${x.o.label.toLowerCase()}\u00a0»` : st === 'yes' ? 'Peu coûteux, et utile tout de suite' : 'Il peut attendre un an') };
}
function propsRefresh(pl) { // après chaque réponse : les chantiers, les programmes et l'arbitrage se refont
  pl.props.dirty = 0; propsAdd(pl); computePlanSteps(pl); let y = 0, s = 0; const seen = new Set();
  for (const k in pl.props.by) for (const p of pl.props.by[k].list) { if (seen.has(p)) continue; seen.add(p); const X = propProg(pl, p); y += X.year; if (!X.agency) s += X.year; }
  pl.props.year = y; pl.props.small = s; sessionFollow(pl);
}
function propsOpen(pl) {
  if (!pl || pl.props) return; pl.props = { day: state.day, by: {}, prog: {}, off: {}, ok: {}, year: 0, small: 0 };
  for (const k in SECRETARIES) pl.props.by[k] = { Q: propsQuestions(k).map(q => ({ ...q })), list: [] };
  const cand = Object.keys(PROGRAMMES).filter(k => k !== 'logement' || !housingOffice()).filter(progPending) /* le logement est à l'Office, son programme se signe en mars */.map(k => ({ k, c: progCheap(k) })).filter(x => x.c && progGroup(x.k));
  for (const g in SECRETARIES) { const named = k => pl.props.by[g].Q.some(q => q.opts.some(o => o.fx && o.fx.prog && o.fx.prog[k])); pl.props.by[g].list = cand.filter(x => progGroup(x.k) === g && (() => { const D = progDraft(x.k, progMeans(pl, x.k)); return D && D.R.length && D.cost > 300; })()).sort((a, b) => named(b.k) - named(a.k) || b.c.v - a.c.v).slice(0, PROPS.progs).map(x => x.k); }
  propsRefresh(pl); addLog(`Budget ${pl.year} : les quatre groupes présentent leurs propositions. Vous choisissez les orientations, puis ce qui en sort ; l’arbitrage se tient le 1er octobre.`);
}
const propsDay = () => { const pl = state.planning; if (pl && !pl.props && state.day >= sessionDay(pl.year - 1, PROPS.day)) propsOpen(pl); };
function propsPick(k, id, i) { const pl = state.planning, q = propsReady(pl) && propsOf(pl, k).Q.find(x => x.id === id); if (!q || !q.opts[i]) return; q.sel = i; const P = q.opts.flatMap(o => Object.keys((o.fx || {}).prog || {})); for (const p of P) delete pl.props.prog[p]; delete pl.props.ok[k]; propsRefresh(pl); }
function propsProg(p, st) { const pl = state.planning; if (!propsReady(pl)) return; pl.props.prog[p] = st; delete pl.props.ok[progGroup(p)]; propsRefresh(pl); }
const propsHas = (pl, k) => propsOf(pl, k).Q.length + propsOf(pl, k).list.length > 0; // un groupe sans question ni programme n'a rien à faire choisir
const propsLeft = pl => propsReady(pl) ? Object.keys(SECRETARIES).filter(k => !pl.props.ok[k] && propsHas(pl, k)) : [];
const propsOk = k => { const pl = state.planning; if (propsReady(pl)) pl.props.ok[k] = state.day + 1; };

// ---------- Les projets des ministères ----------
// Les lignes d'un groupe, les chantiers semblables réunis : { name, n, m, why, cost, on, cut, keys }
function propsRows(pl, k) {
  const out = [], by = new Map(), add = (id, r) => { const o = by.get(id); if (o) { o.n += r.n || 1; o.cost += r.cost; o.keys.push(...r.keys); } else { by.set(id, { n: 1, ...r }); out.push(by.get(id)); } };
  const C = carryOver().filter(x => groupOf(x.p.ministry) === k), run = C.filter(x => x.started), wait = C.filter(x => !x.started), stuck = run.filter(x => (x.p.blockMat || []).length);
  if (run.length) out.push({ name: `Finir ${run.length > 1 ? `${bP(run.length)} chantiers ouverts` : 'le chantier ouvert'}`, n: 1, m: '', why: stuck.length ? `${bP(stuck.length)} ${stuck.length > 1 ? 'attendent' : 'attend'} des matériaux` : 'ils sont commencés', cost: run.reduce((t, x) => t + x.carry, 0), on: true, fixed: true, keys: [] });
  if (wait.length) out.push({ name: `${bP(wait.length)} ${wait.length > 1 ? 'chantiers déjà commandés' : 'chantier déjà commandé'}`, n: 1, m: '', why: 'en file aux Travaux publics', cost: wait.reduce((t, x) => t + x.carry, 0), on: true, fixed: true, keys: [] });
  for (const o of pl.objectives) if (o.keep) for (const s of pl.steps[o.id] || []) { const m = s.ministry || o.ministry; if (s.kind !== 'project' || groupOf(m) !== k) continue; const key = o.id + '|' + s.key, res = (pl.rescue || {})[key], nm = s.type === 'expand' ? s.name.replace(/ \(.*/, '') : s.name;
    add([nm, m, s.keep, !!s.cut && !res, o.why].join('|'), { name: nm, m, why: s.cut && !res ? `vous avez choisi « ${s.cut.toLowerCase()} »` : o.mandatory ? 'exigé par la Commission' : o.kind === 'storage' ? 'un entrepôt déborde' : o.why.charAt(0).toLowerCase() + o.why.slice(1), cost: s.cost, on: s.keep, cut: !!s.cut && !res, fixed: !!o.mandatory, keys: [key] }); }
  const S = sessionBuild(pl), raw = budgetAsks(); for (const l of ['entOpex', 'entCapex', 'research', 'reserve']) if (raw[l] && groupOf(BUDGET_LINES[l].ministry) === k) { const x = S.lines[l], zero = propsLine(pl, l) === 0; out.push({ name: { entOpex: 'Les pertes des entreprises publiques', entCapex: 'Agrandir les entreprises publiques', research: 'Les équipes de la Recherche', reserve: 'Les achats de la réserve' }[l], n: 1, m: BUDGET_LINES[l].ministry, why: zero ? 'vous avez choisi de ne rien payer' : (x || raw[l]).why.charAt(0).toLowerCase() + (x || raw[l]).why.slice(1), cost: (x || raw[l]).ask, on: !!x, cut: zero, fixed: zero, line: l, keys: [] }); }
  return out;
}
function propsToggle(keys, on, line) {
  const pl = state.planning; if (!propsReady(pl)) return;
  if (line) { if (on) delete pl.props.off[line]; else pl.props.off[line] = 1; }
  for (const key of keys) { const [id, ...r] = key.split('|'), s = (pl.steps[id] || []).find(x => x.key === r.join('|')); if (!s) continue; if (on) { delete pl.removed[key]; if (s.cut) (pl.rescue = pl.rescue || {})[key] = 1; } else { if ((pl.rescue || {})[key]) delete pl.rescue[key]; else pl.removed[key] = true; } }
  propsRefresh(pl);
}
// L'addition du groupe, et ce que les Finances prévoient aujourd'hui
function propsSum(pl, k) {
  const S = sessionBuild(pl), rows = propsRows(pl, k).filter(r => r.on), opex = Object.values(S.rows).filter(r => groupOf(r.m) === k).reduce((t, r) => t + r.opex, 0), prog = propsOf(pl, k).list.reduce((t, p) => t + propProg(pl, p).year, 0), proj = rows.reduce((t, r) => t + r.cost, 0), dist = k === 'politics' ? S.dAsk * propsDist(pl) : 0, ask = opex + prog + proj + dist;
  sessionState(pl); return { opex, prog, proj, dist, ask, plan: Math.min(ask, groupAdvice(pl, k) + prog) };
}
// Ce que le pays peut suivre : les matériaux de tout ce qui est ouvert, commandé ou prévalidé, face au stock et à un an de production ; et les gens formés
function propsReach(pl) {
  const need = {}, G = ['sawnWood', 'bricks', 'lime', 'cement', 'limestone', 'tools'], add = (M, used, n = 1) => { for (const g of G) if (M && M[g]) need[g] = (need[g] || 0) + Math.max(0, M[g] - ((used || {})[g] || 0)) * n; }, staff = { Q: 0, T: 0, D: 0 };
  const post = t => { const e = (PROJECTS[t] || {}).effect || {}, O = e.office && OFFICE_TYPES[e.office], F = e.facility && FACILITIES[e.facility], st = (O && O.staff) || (F && F.start) || {}; for (const q in staff) staff[q] += st[q] || 0; };
  for (const p of state.projects) if (inWorks(p) && p.type !== 'segment') { add(p.materials, p.consumed); if (p.type !== 'expand') post(p.type); }
  for (const o of pl.objectives) if (o.keep) for (const s of pl.steps[o.id] || []) if (s.kind === 'project' && s.keep) { add(s.materials); if (s.type !== 'expand') post(s.type); }
  for (const k in pl.props.by) for (const p of pl.props.by[k].list) { const X = propProg(pl, p); if (X.st !== 'later') for (const it of X.items) if (it.t === 'p') { add(PROJECTS[it.type].materials); post(it.type); } }
  const out = G.filter(g => need[g] > 0).map(g => ({ l: GOODS[g].name, need: need[g], have: warehouses().reduce((t, w) => t + (w.stock[g] || 0), 0) + goodMonth(g).prod * 12, g, show: v => g === 'bricks' ? bN(v * 1000) : `${bN(v)}${GOODS[g].unit === 't' ? ' t' : ''}` }));
  const act = q => Object.values(state.groups).reduce((t, x) => t + (x.actives[q] || 0), 0), N = { Q: 'Ouvriers qualifiés', T: 'Techniciens', D: 'Diplômés' };
  for (const q of ['Q', 'T', 'D']) { const have = act(q), v = have + adminVacant(q) + sitesVacant(q) + staff[q]; if (staff[q] + adminVacant(q) + sitesVacant(q) >= 1) out.push({ l: N[q], need: v, have, show: bP }); }
  return out.sort((a, b) => b.need / Math.max(1, b.have) - a.need / Math.max(1, a.have)).slice(0, 5);
}

// ---------- La suite : ce que l'arrêt du budget garde, et ce qui part le 1er janvier ----------
function propsVote(pl, P) {
  if (!propsReady(pl)) return; const X = [], seen = new Set(), day = state.progDay = state.progDay || {};
  for (const k in pl.props.by) for (const p of pl.props.by[k].list) { if (seen.has(p)) continue; seen.add(p); const g = propProg(pl, p); if (g.st === 'later') day[p] = sessionDay(pl.year, PROPS.day); else { X.push({ k: p, m: g.m, half: g.st === 'small', small: !g.agency }); day[p] = yearDay(pl.year) + 21; } }
  P.props = { progs: X, send: propsAll(pl).map(x => x.fx.send).filter(Boolean), picks: propsAll(pl).map(x => [x.k, x.q.title, x.o.label]) };
  const q = propsAll(pl).find(x => x.fx.quinine); if (q) medState().quinine.policy = q.fx.quinine;
}
function propsLaunch(P) {
  if (!P.props || P.props.done) return; P.props.done = true;
  for (const x of P.props.progs) { if (state.progDay) delete state.progDay[x.k]; progMemo.k = ''; if (!progPending(x.k)) continue; const K = PROGRAMMES[x.k], e = x.small ? progSmall(x.k, x.m, x.half, P.year) : progBirth(x.k, x.m, x.half); if (e) addLog(`Programme ${P.year} : « ${K.name} » n’a pas pu partir (${String(e).replace(/\.$/, '')}).`); else if (x.small) addLog(`Programme ${P.year} : « ${K.name} » part, en chantiers du ministère.`); }
  for (const [c, kind] of P.props.send) { const e = launchMission(c, { kind }); if (e) addLog(`Programme ${P.year} : la mission vers ${MARKETS[c].name} n’est pas partie (${e.replace(/\.$/, '')}).`); }
}
Object.assign(AFFAIRS, {
  props: {
    subject: 'cabinet', ministry: 'governor', sort: () => 'budget',
    check() { const pl = state.planning; return propsReady(pl) && !pl.props.old && state.day < sessionDay(pl.year - 1, SESSION.wanted) && propsLeft(pl).length ? [{ key: 'props:' + pl.year, prio: 97, v: propsLeft(pl).length, d: { y: String(pl.year), n: bP(propsLeft(pl).length) } }] : []; },
    title: () => state.planning ? `Budget ${state.planning.year} : les propositions` : 'Les propositions',
    open: ['les groupes présentent ce qu’ils veulent faire en {y}. Il en reste {n} à voir.', 'avant de compter l’argent, disons où nous allons en {y}. Groupes à voir : {n}.'],
    cause: () => 'Chaque groupe pose ses questions, puis montre les programmes et les projets qui en sortent. Sans réponse, l’avis du secrétaire vaut.',
    after: () => [['1er octobre', 'l’arbitrage : tout doit entrer dans l’argent disponible']], afterTitle: 'Le calendrier',
    table: () => { const pl = state.planning; return propsReady(pl) ? Object.keys(SECRETARIES).map(k => [SECRETARIES[k].name, propsOf(pl, k).Q.map(q => esc(q.title)).join('<br>') || 'aucune question cette année']) : []; }, options: () => [], empty: '', head: 'Ce qu’ils vous demandent', keep: true, foot: 'props',
    sum() { const pl = state.planning; return { title: 'Prévalidé', rows: Object.keys(SECRETARIES).map(k => [SECRETARIES[k].name, propsReady(pl) && pl.props.ok[k] ? 'oui' : 'à voir']) }; },
  },
});
