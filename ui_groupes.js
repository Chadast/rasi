'use strict';
// Rasi – les entreprises de travaux et les groupes privés à l'écran (24 décembre 2026) : marchés publics, fiche d'un groupe, ses propriétaires.

// ---------- Travaux publics › Entreprises : cellules, appels d'offres, marchés en cours ----------
// Où en est un chantier, et ce qui le retient : [étape, texte, retenu, geste]
function tenderStep(p) {
  const R = projectRegion(p);
  if (p.status === 'active') return ['3', p.working || !p.blockers.length ? `${fmtP(p.progress * 100)} %, promis le ${shortDate(p.btpDue)}` : p.blockers[0].split(' ; ')[0].replace(/^./, c => c.toUpperCase()), !p.working && p.blockers.length > 0 || state.day > p.btpDue, ''];
  if (p.tender) { const end = p.tender.day + BTP.tenderWeeks * 7; return ['2', state.day < end ? `Réponses le ${shortDate(end)}` : 'Offres reçues, l’acompte manque', state.day >= end, state.day < end ? '' : goBtn('Le Trésor', 'finance', 'Comptes du Trésor')]; }
  const plus = worksCells(R) < BTP.maxCells ? button('works-cell', `+ 1 cellule, ${eN(cellCost())} par mois`, `data-region="${R}" data-d="1"`) : '';
  if (p.noBid > state.day) return ['1', `Personne n’a répondu : ${p.noBidWhy || 'aucune offre'}. Nouvel appel le ${shortDate(p.noBid)}`, true, ''];
  if (ministryPaused(p.ministry)) return ['1', 'Son ministère est en pause', true, ''];
  if (state.fundsShort || heldProjects('treasury').length) return ['1', 'Le compte Investissement est vide', true, goBtn('Le Trésor', 'finance', 'Comptes du Trésor')];
  if (worksCapLeft() <= 0) return ['1', 'Le plafond des travaux de ce mois est atteint', true, ''];
  if (!worksCells(R)) return ['1', 'Aucune cellule dans cette région', true, plus];
  if (!cellsLiveIn(R)) return ['1', 'La cellule n’a pas de technicien', true, ''];
  if (cellRoom(R) < 1) return ['1', `La cellule suit déjà ${fmt(cellLoad(R))} chantiers`, true, plus];
  const err = p.type === 'road' ? (p.plan.length ? '' : 'son tracé manque') : siteError(PROJECTS[p.type], cellAt(p.x, p.y), p);
  return err ? ['1', `Le terrain ne convient plus : ${err}`, true, ''] : ['1', 'L’appel part cette semaine', false, ''];
}
const TENDER_STEPS = { 1: 'En file', 2: 'Appel d’offres', 3: 'En travaux' };
function btpPageHtml() {
  const how = `<p>${fmt(BTP.tenderWeeks)} semaines pour répondre, puis la moins chère l’emporte. Vous payez 30 % à la signature, 30 % à la moitié, 40 % à la livraison. Une cellule suit ${fmt(BTP.cell.projects)} chantiers dans sa région.</p>`;
  const W = worksOrder().filter(p => p.type !== 'segment'), Q = W.filter(p => p.status === 'queued' && !p.tender);
  if (!worksOpen()) return '<h3>Marchés publics</h3>' + `<p><span class="stamp">Fermés</span> La loi réserve les chantiers aux Travaux publics : ${fmt(Q.length)} attendent dans la file. Une fois la loi changée, les entreprises du port répondent à nos appels d’offres.</p>` + how + `<p>${goBtn('Changer la loi sur la construction', 'council', undefined, undefined, 'Lois')}</p>`;
  const T = W.filter(p => p.tender && p.status === 'queued'), C = state.projects.filter(p => p.btp && p.status === 'active' && p.type !== 'segment'), live = cellsLive(), all = cellsAll(), A = state.techAid || [], year = state.projects.filter(p => p.btpPrice && p.status === 'done' && state.day - (p.endDay || 0) < 365).length;
  const head = finTile([['1. En file', fmt(Q.length)], ['2. Appels d’offres', fmt(T.length)], ['3. En travaux', fmt(C.length)], ['4. Livrés sur un an', fmt(year)], ['Cellules au travail', `${fmt(live)} sur ${fmt(all)}`, live < all ? 'neg' : ''], ['Leur coût, par mois', eN(cellsMonth() + A.filter(k => k.here).reduce((t, k) => t + aidMonth(k), 0))]]);
  const lk = p => `<a href="#" class="lk" data-action="open-project" data-id="${p.id}">${esc(p.name)}</a>`, line = (a, step, s, price) => `<tr><td>${a}</td><td>${step}</td><td class="${s[2] ? 'warn' : ''}">${esc(s[1])}</td><td>${price}</td><td>${s[3]}</td></tr>`;
  const run = [...C.slice().sort((a, b) => a.btpDue - b.btpDue), ...T], one = run.map(p => ({ p, s: tenderStep(p) })).sort((a, b) => b.s[2] - a.s[2]).slice(0, 5), G = {};
  for (const p of Q) { const s = tenderStep(p), k = s[1] + s[3]; (G[k] = G[k] || { s, L: [] }).L.push(p); } // ceux qui attendent pour la même raison tiennent sur une ligne
  const wait = Object.values(G).sort((a, b) => b.L.length - a.L.length).slice(0, 3);
  const list = `<h3>Chantier par chantier</h3>${run.length + Q.length ? `<table class="grid even free tnd"><tr><th>Chantier</th><th>Étape</th><th>Situation</th><th>Prix</th><th></th></tr>${one.map(({ p, s }) => line(`${lk(p)}<br><small>${PROG.regions[projectRegion(p)]}${p.btp ? `, ${esc((btpBySite(p) || {}).name || '')}` : ''}</small>`, TENDER_STEPS[s[0]], s, p.btpPrice ? eN(p.btpPrice) : '—')).join('')}${wait.map(({ s, L }) => line(L.slice(0, 3).map(lk).join(', ') + (L.length > 3 ? ` et ${fmt(L.length - 3)} autres` : ''), TENDER_STEPS[1], s, '—')).join('')}</table>${run.length > one.length ? `<p class="sub">Et ${fmt(run.length - one.length)} autres en cours.</p>` : ''}` : '<p>Aucun chantier en file.</p>'}`;
  const cells = `<h3>Cellules par région</h3><table class="grid even free"><tr><th>Région</th><th>Cellules</th><th>Suivis</th><th>En file</th><th></th></tr>${Object.entries(PROG.regions).map(([R, n]) => `<tr><td>${n}</td><td>${fmt(worksCells(R))}${cellsLiveIn(R) < worksCells(R) ? ` <span class="warn">${fmt(worksCells(R) - cellsLiveIn(R))} sans technicien</span>` : ''}</td><td>${fmt(cellLoad(R))} sur ${fmt(cellsLiveIn(R) * BTP.cell.projects)}</td><td>${fmt(Q.filter(p => projectRegion(p) === R).length)}</td><td style="white-space:nowrap">${button('works-cell', '−', `data-region="${R}" data-d="-1" ${worksCells(R) ? '' : 'disabled'}`)} ${button('works-cell', '+', `data-region="${R}" data-d="1" title="${fmt(Math.round(cellCost()))} de plus par mois" ${worksCells(R) >= BTP.maxCells ? 'disabled' : ''}`)}</td></tr>`).join('')}</table><p class="sub">Une cellule : un technicien, un qualifié et deux commis, ${eN(cellCost())} par mois.${A.length ? ` Techniciens prêtés : ${A.map(k => `${fmtP(k.n)} de ${MARKETS[k.c].name}, ${k.here ? `jusqu’au ${shortDate(k.end)}` : `attendus le ${shortDate(k.arrive)}`}`).join(' ; ')}.` : ''}</p>`;
  const crew = a => { const M = guestsOf(a), n = menComing(a); return M.here || n ? `${M.here ? fmtP(M.here) : ''}${n ? `${M.here ? ', ' : ''}${fmtP(n)} en route` : ''}` : '—'; };
  const firms = `<h3>Entreprises</h3><table class="grid even free tnf"><tr><th>Entreprise</th><th>Chantiers</th><th>À l’heure</th><th>Ouvrage au plus</th><th>Q venus d’ailleurs</th><th>Caisse</th></tr>${btpAll().map(a => `<tr><td>${esc(a.name)}</td><td>${fmt(btpSites(a).length)}</td><td>${a.btp.done ? `${fmt(a.btp.onTime)} sur ${fmt(a.btp.done)}` : '—'}</td><td>${isFinite(btpMax(a)) ? eN(btpMax(a)) : 'sans limite'}</td><td>${crew(a)}</td><td class="${a.cash - btpHeld(a) < 0 ? 'neg' : ''}">${eN(a.cash - btpHeld(a))}</td></tr>`).join('')}</table><p class="sub">Quand aucun qualifié n’est libre chez nous, l’entreprise en fait venir, et son prix le compte.</p>`;
  return '<h3>Marchés publics</h3>' + how + head + `<div class="fin2 wide"><div>${list}${firms}</div><div>${cells}</div></div>`;
}
// La fiche d'un chantier : le marché, en quelques lignes
function contractBoxHtml(p) {
  if (p.tender && p.status === 'queued') return `<div class="order-box"><h4>Appel d’offres</h4>${cardRows([['Ouvert le', shortDate(p.tender.day)], ['Réponses le', shortDate(p.tender.day + BTP.tenderWeeks * 7)]])}</div>`;
  if (!p.btpPrice) return '';
  const a = ateliers().find(x => x.id === (p.btp || (p.btpBids || [{}])[0].a));
  return `<div class="order-box"><h4>Marché</h4>${cardRows([['Entreprise', a ? a.name : '—'], ['Prix ferme', fmt(Math.round(p.btpPrice))], ['Versé par l’État', fmt(Math.round(p.btpPaid || 0))], ['Livraison promise', shortDate(p.btpDue)], ...(p.btpMen ? [['Qualifiés venus d’ailleurs', `${fmtP(p.btpMen.n)}, compris dans le prix : ${fmt(Math.round(p.btpMen.cost))}`]] : []), ...(p.btpBids && p.btpBids.length > 1 ? [['Autres offres', p.btpBids.slice(1).map(b => `${(ateliers().find(x => x.id === b.a) || {}).name} ${fmt(b.price)}`).join(' ; ')]] : []), ...(p.btpClosed && p.btpLate > 0 ? [['Retard', `${fmt(Math.ceil(p.btpLate / 7))} semaines`]] : [])])}</div>`;
}

// ================= Les groupes privés : la fiche, les propriétaires, les rachats =================
const groupBtn = p => `<a href="#" class="lk" data-action="open-group" data-id="${p.id}">${esc(grpName(p))}</a>`;
const patronSay = p => p.atelier ? 'Maison venue de l’étranger, au port.' : `${PATRONS.amb[p.amb].name} : ${PATRONS.amb[p.amb].text}. ${PATRONS.style[p.style].text.replace(/^./, c => c.toUpperCase())}.`;
const firmMen = x => { const f = siteOfFirm(x); return f ? Object.values(f.workers || {}).reduce((t, n) => t + n, 0) : 0; };
function firmState(x) {
  const f = siteOfFirm(x), q = state.projects.find(z => z.firmId === x.id && z.status === 'active'), p = patronById(x.boss); if (p && p.admin) return '<span class="warn">administrateur nommé</span>';
  return q ? `chantier à ${fmtP(q.progress * 100)} %` : (x.unpaidMonths || 0) > 0 ? `<span class="warn">${fmt(x.unpaidMonths)} mois impayés</span>` : f && f.blockers.length ? `<span class="warn">${f.blockers[0].split(/ : | \(|, /).slice(0, 2).join(' : ')}</span>` : (x.lossMonths || 0) >= 1 ? `<span class="warn">${fmt(x.lossMonths)} mois de perte</span>` : 'en activité';
}
// Ce que possède un patron : sa poche, et ses parts
const patronWealth = p => Math.max(0, p.purse) + liveFirms().reduce((t, x) => t + shareOfK(x, 'p:' + p.id) * Math.max(0, firmWorth(x)), 0);
function patronCards() { return patrons().map(p => ({ group: 'Sociétés privées', role: firmsOf(p).length || p.atelier ? grpName(p) : 'Cherche une affaire', L: { ...p.L, age: patronAge(p), fortune: Math.round(patronWealth(p)) }, ref: { patron: p.id } })).sort((a, b) => b.L.fortune - a.L.fortune); }
// Qui possède une maison : « Kemi Dialo 80 %, Épargne populaire 20 % »
const ownersText = x => (x.sh || []).slice().sort((a, b) => b.s - a.s).slice(0, 4).map(h => `${esc(holderName(h.k))} ${fmtP(h.s * 100)} %`).join(', ') || '—';
// L'État dans une société privée : prendre des parts, les vendre, ou la reprendre si la loi le permet
function ownActs(x) {
  if (!siteOfFirm(x)) return ''; const law = ownLaw('nationaliser'), s = etatPart(x), A = [];
  if (s < PATRONS.stake.max - 0.005 && openTo(patronById(x.boss))) A.push(button('state-buy', `Prendre ${fmt(PATRONS.stake.step * 100)} %`, `data-id="${x.id}" title="${fmt(Math.round(sellerMin(patronById(x.boss), x, 1) * PATRONS.stake.step))}, payés par le Trésor"`)); if (s > 0) A.push(button('state-sell', 'Vendre nos parts', `data-id="${x.id}"`));
  if (law !== 'interdit') A.push(button('nationalise', ui.natAsk === x.id ? `Confirmer${law === 'indemnite' ? ` : ${eN(Math.max(0, firmWorth(x)))}` : ' : sans rien verser'}` : 'Nationaliser', `data-id="${x.id}"`)); return A.join(' ');
}
function groupSheetHtml(id) {
  const p = patronById(id), head = t => `<div class="bureau-head">${goBtn('← Secteur privé', 'economy', 'Secteur privé')}${t}${button('close', '✕', 'class="close" title="Fermer"')}</div><div class="bureau-body">`; if (!p) return head('<h2>Groupe</h2>') + note('Ce groupe n’existe plus.') + '</div>';
  const F = firmsOf(p), m = WEEKS_PER_MONTH, sum = f => F.reduce((t, x) => t + f(x), 0), res = sum(x => x.lastProfit || 0), M = marketHold(p), notes = sum(notesOf), whole = F.filter(x => x.whole).length, view = ui.entView || 'case';
  let html = head(`<h2>${esc(grpName(p))}</h2><span class="sub">${esc(p.L.name)}${p.country ? `, venu ${affDe(MARKETS[p.country].name)}` : ''} · ${patronSay(p)}</span>`);
  if (p.admin) html += '<p><span class="stamp">Administrateur</span> Le tribunal dirige à sa place : il ferme ou vend ce qui perd, puis cherche un preneur pour le reste.</p>'; if (p.ward) html += `<p><span class="stamp">Sous contrôle public</span> jusqu’au ${shortDate(p.ward)}. Ses pertes sont payées par le Trésor.</p>`; if (p.watch > state.day) html += `<p><span class="stamp">Surveillé</span> Le fisc regarde ses comptes jusqu’au ${shortDate(p.watch)}.</p>`;
  html += finTile([['Maisons', fmt(F.length)], ['Ouvriers', fmtP(sum(firmMen))], ['Résultat du mois', fmtSigned(Math.round(res)) || '0', res < 0 ? 'neg' : 'pos'], ['En caisse', eN(sum(x => x.cash))], ['Dette', eN(sum(x => Math.max(0, x.loan || 0)) + notes)], ['Sa poche', eN(p.purse)]]);
  if (!F.length) return html + note(p.atelier ? `Ses commandes et ses cellules de travaux : ${goBtn('Marchés publics', 'works', 'Entreprises')}.` : 'Il n’a pas de société. Il cherche une affaire à lancer ou à reprendre.') + '</div>';
  const acc = `<h4>Le groupe</h4><table>${row('Valeur', eN(sum(x => Math.max(0, simpleWorth(x)))))}${row('Résultat sur un an', fmtSigned(Math.round(sum(yearProfit))) || '0')}${row('Prêts de l’Épargne populaire', eN(sum(x => Math.max(0, x.loan || 0))))}${notes >= 1 ? row('Obligations', eN(notes)) : ''}${row('Caisse commune', whole > 1 ? `entre ${fmt(whole)} maisons tenues en entier` : 'non')}${M && M.sh > 0.05 ? row(`Part des ventes du pays, ${GOODS[M.g].name.toLowerCase()}`, `${fmtP(M.sh * 100)} %`) : ''}${row('Maisons qu’il sait tenir', p.style === 'seul' ? `${fmt(mgmtLimit(p))}, seul` : fmt(mgmtLimit(p)))}${p.k && Math.abs(p.k - 1) > 0.004 ? row('Effet de sa gestion', `${fmtSigned((p.k - 1) * 100)} % sur la production`) : ''}</table>`;
  const own = `<h4>Propriétaires et parts</h4><table class="grid even free lt"><tr><th>Maison</th><th>Propriétaires</th><th></th></tr>${F.slice(0, 12).map(x => `<tr><td>${firmLink(x)}</td><td>${ownersText(x)}</td><td>${ownActs(x)}</td></tr>`).join('')}</table>`;
  html += finSplit(acc, own) + '<h3>Sites</h3><p>Lecture : ' + [['case', 'par case'], ['niveau', 'par niveau'], ['site', 'site par site']].map(([v, t]) => v === view ? `<b>${t}</b>` : button('ent-view', t, `data-view="${v}"`)).join(' · ') + '</p>';
  const key = x => { const f = siteOfFirm(x); return !f ? 'En chantier' : view === 'niveau' ? `Niveau ${fmt(f.level || 1)}` : view === 'case' ? `${cellName(f)}, ${cityName(cellOf(f))}` : x.name; }, G = {}; for (const x of F) (G[key(x)] = G[key(x)] || []).push(x);
  html += `<table class="grid even free"><tr><th>${view === 'niveau' ? 'Niveau' : view === 'case' ? 'Case' : 'Maison'}</th><th>Métier</th><th>Sites</th><th>Pourvus / voulus</th><th>Production du mois</th><th>Résultat du mois</th><th>Caisse</th><th>Prêt restant</th><th>État</th></tr>${Object.entries(G).slice(0, 14).map(([k, L]) => { const S = L.map(siteOfFirm).filter(Boolean), t = f => L.reduce((s, x) => s + f(x), 0), out = {}; for (const f of S) { const g = siteGood(f); out[g] = (out[g] || 0) + (f.lastOutput || 0) * m; } const o = Object.entries(out).filter(([, v]) => v >= 0.005);
    return `<tr><td><b>${esc(k)}</b></td><td>${[...new Set(L.map(x => FACILITIES[x.type].name))].join(', ')}</td><td>${fmt(L.length)}</td><td>${fmtP(t(firmMen))} / ${fmtP(S.reduce((s, f) => s + Object.values(f.wanted || {}).reduce((a, b) => a + b, 0), 0))}</td><td>${o.length ? o.map(([g, v]) => qtyLabel(g, v)).join(', ') : '—'}</td><td>${hNeg(t(x => x.lastProfit || 0))}</td><td>${eN(t(x => x.cash))}</td><td>${t(x => Math.max(0, x.loan || 0)) >= 1 ? eN(t(x => Math.max(0, x.loan || 0))) : '—'}</td><td>${L.length === 1 ? firmState(L[0]) : `${fmt(L.filter(x => (x.lastProfit || 0) > 0).length)} sur ${fmt(L.length)} gagnent`}</td></tr>`; }).join('')}</table>`;
  const log = groupState().log.filter(e => e.p === p.id).slice(0, 6); if (log.length) html += `<h3>Son histoire</h3><ul class="person-list">${log.map(e => `<li><time>${shortDate(e.day)}</time><span>${esc(e.t)}</span></li>`).join('')}</ul>`;
  return html + '</div>';
}
// Économie › Secteur privé › Sociétés : une ligne par groupe, ou par société quand le patron n'en a qu'une
function pvtFirmsHtml() {
  const L = liveFirms(); if (!L.length) return '<h3>Sociétés privées</h3>' + note('Aucune société privée en activité.');
  const sum = (F, f) => F.reduce((t, x) => t + f(x), 0), res = x => x.lastProfit || 0, P = patrons().map(p => ({ p, F: firmsOf(p) })).filter(z => z.F.length), lone = L.filter(x => !x.boss); for (const x of lone) P.push({ p: null, F: [x] });
  P.sort((a, b) => b.F.length - a.F.length || sum(b.F, res) - sum(a.F, res)); const big = P.filter(z => z.F.length > 1).length;
  return '<h3>Sociétés privées</h3>' + finTile([['En activité', fmt(L.length)], ['dont en groupe', fmt(sum(P.filter(z => z.F.length > 1).map(z => z.F).flat(), () => 1))], ['Groupes', fmt(big)], ['Ouvriers', fmtP(sum(L, firmMen))], ['Résultat du mois', fmtSigned(Math.round(sum(L, res))) || '0', sum(L, res) < 0 ? 'neg' : 'pos'], ['En caisse', eN(sum(L, x => x.cash))], ['Prêts à rembourser', eN(sum(L, x => Math.max(0, x.loan || 0)))]])
    + `<table class="grid even free lt" data-limit="10"><tr><th>Groupe ou société</th><th>Patron</th><th>Maisons</th><th>Métier</th><th>Ouvriers</th><th>Résultat du mois</th><th>Caisse</th><th>Prêt restant</th><th>État</th></tr>${P.slice(0, 16).map(({ p, F }) => `<tr><td style="white-space:nowrap">${p ? groupBtn(p) : firmLink(F[0])}</td><td>${p ? `${esc(p.L.name)} <small>${PATRONS.amb[p.amb].name.toLowerCase()}</small>` : F[0].elected ? `${esc(F[0].elected.name)} <small>directeur élu</small>` : F[0].trib ? 'administrateur du tribunal' : 'personne n’a la majorité'}</td><td>${fmt(F.length)}</td><td>${[...new Set(F.map(x => FACILITIES[x.type].name))].slice(0, 2).join(', ')}</td><td>${fmtP(sum(F, firmMen))}</td><td>${hNeg(sum(F, res))}</td><td>${eN(sum(F, x => x.cash))}</td><td>${sum(F, x => Math.max(0, x.loan || 0)) >= 1 ? eN(sum(F, x => Math.max(0, x.loan || 0))) : '—'}</td><td>${F.length === 1 ? firmState(F[0]) : `${fmt(F.filter(x => res(x) > 0).length)} sur ${fmt(F.length)} gagnent`}</td></tr>`).join('')}</table>${P.length > 16 ? `<p class="sub">Et ${fmt(P.length - 16)} autres, plus petites.</p>` : ''}`;
}
// Les rachats et les fonds (page Créations et faillites)
function dealsHtml() {
  const D = groupState().deals, V = state.vc, S = groupState().search || [];
  return `<h3>Rachats</h3>${D.length ? `<table class="grid even free lt"><tr><th>Société</th><th>Acheteur</th><th>Part</th><th>Prix</th><th>Année</th></tr>${D.slice(0, 7).map(d => `<tr><td>${esc(d.name)}</td><td title="Vendeur : ${esc(d.from || '—')}">${esc(d.to)}</td><td>${fmtP(d.s * 100)} %</td><td>${eN(d.price)}</td><td>${dateOf(d.day).getUTCFullYear()}</td></tr>`).join('')}</table>` : '<p>Aucune société n’a changé de mains.</p>'}`
    + (V ? `<h3>Fonds des techniciens et des diplômés</h3><p>En caisse : <b>${eN(V.cash)}</b>. ${fmt(liveFirms().filter(x => shareOfK(x, 'vc') > 0).length)} sociétés en portefeuille.${S.length ? ` ${S.map(s => esc(s.L.name)).join(' et ')} cherche${S.length > 1 ? 'nt' : ''} une société à reprendre.` : ''}</p>` : '');
}
// Calque « À qui appartient quoi » : l'État, une société seule, un groupe (sa couleur et son nom), un étranger
const OWNER_INK = ['#7A3E5C', '#3D7A3D', '#B23A2E', '#5B3D68', '#8A5A1E', '#1F6F6B'];
function drawOwners(ctx, k, tag) {
  const C = {}; for (const f of state.facilities) if (!f.ruin) { const x = f.firm ? firmById(f.firm) : null, p = x ? patronById(x.boss) : null, key = !x ? 'etat' : p ? 'p' + p.id : 'seul', c = C[f.x + ',' + f.y] = C[f.x + ',' + f.y] || { x: f.x, y: f.y, n: {} }; (c.n[key] = c.n[key] || { v: 0, p }).v++; }
  for (const c of Object.values(C)) { const T = Object.entries(c.n).sort((a, b) => b[1].v - a[1].v), tot = T.reduce((t, x) => t + x[1].v, 0); let at = 0;
    for (const [key, o] of T) { const big = o.p && firmsOf(o.p).length > 1; ctx.fillStyle = key === 'etat' ? '#2F5A7A' : big ? OWNER_INK[o.p.id % OWNER_INK.length] : '#C9A25A'; ctx.globalAlpha = 0.72; ctx.fillRect(c.x * k + at * k, c.y * k, k * o.v / tot, k); at += o.v / tot; } ctx.globalAlpha = 1;
    const g = T.find(([, o]) => o.p && firmsOf(o.p).length > 1); if (g) tag((c.x + 0.05) * k, (c.y + 0.5) * k, g[1].p.L.name.split(' ').pop(), OWNER_INK[g[1].p.id % OWNER_INK.length], 'left'); }
}
