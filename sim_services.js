// Rasi – sim_services.js : les services de la ville (conçus avec l'auteur, 25 décembre 2026).
// Une place de service n'existe que si quelqu'un la paie : les familles (selon leur niveau de vie) et les sociétés. Trois gammes (N, Q, T), chacune avec son équipe, son petit capital, ce qu'elle achète au
// marché et ce qu'elle gagne. On y entre quand on y gagne plus qu'ailleurs et qu'on n'a pas de poste, en quelques mois ; à trop se partager la même demande, on travaille moins : c'est le sous-emploi.
// Valeurs : URBAN (data_population.js). État : state.urban. La semaine : urbanWeek, appelée par households() ; le mois : urbanMonth.
'use strict';

const URBAN_KEYS = Object.keys(URBAN.ranges);
const urbanState = () => state.urban = state.urban || Object.fromEntries(URBAN_KEYS.map(r => [r, { units: 0, cash: 0, kit: 0, rev: 0, dem: 0, net: 0, buys: {} }]));
// Combien de gens de métier q y travaillent : ils tiennent leur place, l'État et les sites embauchent parmi les autres
const urbanHeld = q => state.urban ? URBAN_KEYS.reduce((t, r) => t + state.urban[r].units * (URBAN.ranges[r].crew[q] || 0), 0) : 0;
const urbanJobs = () => QS.reduce((t, q) => t + urbanHeld(q), 0);
const urbanBusy = r => { const X = urbanState()[r]; return X.units > 0 ? Math.min(1, X.rev / (X.units * URBAN.ranges[r].full)) : 1; }; // la part de leur temps qui est payée
const urbanIdle = () => URBAN_KEYS.reduce((t, r) => t + urbanState()[r].units * Object.values(URBAN.ranges[r].crew).reduce((a, b) => a + b, 0) * (1 - urbanBusy(r)), 0); // le sous-emploi, en personnes
const urbanCash = () => state.urban ? URBAN_KEYS.reduce((t, r) => t + state.urban[r].cash + state.urban[r].kit, 0) : 0;
// Les villes : la capitale et les bourgs ; leurs clients vivent à deux cases au plus
let urbanMemo = { week: -1 };
function urbanTowns() {
  if (urbanMemo.week === state.week && urbanMemo.cells === state.cells) return urbanMemo.L;
  const T = state.cells.filter(c => urbanCell(c)).map(c => ({ c, pop: 0 })), all = state.cells.reduce((t, c) => t + (c.pop || 0), 0) || 1;
  for (const c of state.cells) if (c.pop > 0) { let b = null; for (const t of T) { const d = Math.max(Math.abs(t.c.x - c.x), Math.abs(t.c.y - c.y)); if (d <= URBAN.reach && (!b || d < b.d)) b = { t, d }; } if (b) b.t.pop += c.pop; }
  const near = T.reduce((t, x) => t + x.pop, 0); T.forEach(x => { x.share = near > 0 ? x.pop / near : 0; });
  urbanMemo = { week: state.week, cells: state.cells, L: T.filter(x => x.pop > 0).sort((a, b) => b.pop - a.pop), near: near / all }; return urbanMemo.L;
}
const urbanNear = () => { urbanTowns(); return urbanMemo.near; };
// Le salaire de chacun dans une équipe : le revenu se partage comme les paies
const urbanPart = (r, q) => { const W = URBAN.ranges[r].crew, sum = Object.entries(W).reduce((t, [k, n]) => t + n * WAGES_BASE[k], 0); return (W[q] || 0) * WAGES_BASE[q] / sum; };

// ---------- La semaine ----------
// money : ce que les familles mettent dans les services ; split : la part de chaque gamme. Rend ce que les villes n'ont pas pris (il va aux cultivateurs qui rendent service au village)
function urbanWeek(money, split) {
  const U = urbanState(), near = urbanNear(), sum = URBAN_KEYS.reduce((t, r) => t + (split[r] || 0), 0), k = URBAN.smooth; let left = money, gain = 0;
  for (const r of URBAN_KEYS) {
    const R = URBAN.ranges[r], X = U[r], fam = sum > 0 ? money * (split[r] || 0) / sum * near : 0, room = X.units * R.full * URBAN.rush / WEEKS_PER_MONTH, got = Math.min(fam, room); left -= got;
    // Les sociétés paient leurs comptes à la gamme T, avec ce qu'elles ont en caisse
    let fees = 0, asked = 0; if (r === 'T') { const F = (state.firms || []).filter(f => !f.closed && f.cash > 0), due = F.map(f => Math.min(f.cash * 0.1, (f.week.wages || 0) * URBAN.firmShare)); asked = due.reduce((a, b) => a + b, 0); const part = asked > 0 ? Math.min(1, Math.max(0, room - got) / asked) : 0; if (part > 0) F.forEach((f, i) => { const v = due[i] * part; if (v > 0.001) { entCost(f, 'inputs', v); fees += v; } }); }
    const rev = got + fees; X.cash += rev; X.dem += ((fam + asked) * WEEKS_PER_MONTH - X.dem) * k; X.rev += (rev * WEEKS_PER_MONTH - X.rev) * k; X.firms = (X.firms || 0) + (fees * WEEKS_PER_MONTH - (X.firms || 0)) * k;
    // Ce qu'elle achète au marché : ses fournitures, puis l'équipement de ceux qui s'installent
    const buy = (list, budget, note) => { const n = Object.values(list).reduce((a, b) => a + b, 0); let spent = 0; for (const g in list) { const m = budget * list[g] / n; if (m < 0.01) continue; const z = shop([g], m, { [g]: m / Math.max(1e-9, marketRetail(g)) }, false, MERCHANTS.specialties.materials.includes(g) ? 'materials' : 'goods'); spent += z.spent; if (z.got[g] > 0) gflow(g, 'households', z.got[g]); if (note) X.buys[g] = (X.buys[g] || 0) + (z.spent * WEEKS_PER_MONTH - (X.buys[g] || 0)) * k; } return spent; };
    const wantIn = Math.min(X.cash, rev * R.buy); X.cash -= buy(R.needs, wantIn, true);
    if (X.kit > 0.01) { const s = buy(R.kit, X.kit, false); X.kit -= s; X.kitWeeks = (X.kitWeeks || 0) + 1; if (X.kitWeeks > URBAN.kitWeeks) { X.cash += X.kit; X.kit = 0; } } else X.kitWeeks = 0; // ce que le marché n'a pas eu en deux mois reste dans leur poche
    const keep = rev * R.buy * URBAN.keepWeeks, pay = Math.max(0, X.cash - keep); X.cash -= pay; gain += pay; X.net += (pay * WEEKS_PER_MONTH - X.net) * k;
    for (const q in R.crew) toHH('svc' + q, pay * urbanPart(r, q), 'urban');
  }
  state.urbanGain = gain; return left;
}

// ---------- Le mois : qui s'installe, qui s'en va ----------
const urbanFree = q => ['founders', 'migrants'].reduce((t, k) => { const x = state.hh.groups[k]; return t + (x ? Math.max(0, (state.groups[k].actives[q] || 0) - ((x.salaried || {})[q] || 0) - ((x.svc || {})[q] || 0)) : 0); }, 0);
// Ce que gagnerait ailleurs quelqu'un du métier q : un poste à prendre, son champ, ou presque rien
function urbanElse(q) {
  const jobless = ['founders', 'migrants'].reduce((t, k) => t + ((state.hh.groups[k] || {}).unemployed || 0), 0) >= 1, open = adminVacant(q) + sitesVacant(q) >= 1, free = urbanFree(q) >= 1, floor = URBAN.floor * WAGES_BASE.N;
  if (open || !free) return usualWage(q); return jobless ? floor : Math.max(floor, landIncome());
}
// Le revenu d'une équipe si elles étaient u à se partager la demande
const urbanNet = (r, u) => { const R = URBAN.ranges[r], X = urbanState()[r]; return Math.min(R.full * URBAN.rush, u > 0 ? X.dem / u : R.full * URBAN.rush) * (1 - R.buy); };
const urbanAlt = r => Object.entries(URBAN.ranges[r].crew).reduce((t, [q, n]) => t + n * urbanElse(q), 0);
function urbanMonth() {
  if (!state.hh || !state.hh.groups) return; const U = urbanState(), jobless = Object.values(state.hh.groups).reduce((t, x) => t + (x.unemployed || 0), 0);
  for (const r of ['T', 'Q', 'N']) {
    const R = URBAN.ranges[r], X = U[r], alt = urbanAlt(r), called = Math.max(...['Q', 'T'].filter(q => R.crew[q]).map(q => (adminVacant(q) + sitesVacant(q)) / R.crew[q]), 0), live = alt > 0 ? X.dem * (1 - R.buy) / alt : 0, want = X.dem / R.full, goal = jobless >= 1 ? live : Math.min(live, want), u0 = X.units; X.alt = alt; X.move = 0;
    if (called >= 1 && X.units > 0) X.units -= Math.min(X.units, called, Math.max(1, X.units * URBAN.quit)); // un poste vacant les rappelle : un service ne prive jamais l'État ni un atelier d'un qualifié
    else if (called < 1 && goal > X.units + 0.5 && urbanNet(r, X.units + 1) > alt) {
      let n = Math.min(goal - X.units, Math.max(URBAN.first, (goal - X.units) * URBAN.grow)); // un métier se remplit en quelques mois
      for (const q in R.crew) { const pool = urbanFree(q); n = Math.min(n, (q === 'N' ? pool * URBAN.fromLand : pool) / R.crew[q]); }
      n = Math.floor(n); if (n >= 1) { const got = savingsOut(n * R.capital); n = Math.min(n, Math.floor(got / R.capital + 1e-6)); X.kit += got; X.units += n; }
    } else if (X.units > 0 && urbanNet(r, X.units) < alt * 0.95) X.units = Math.max(Math.min(X.units, live), X.units * (1 - URBAN.quit)); // ils retournent aux champs, ou prennent un poste
    if (X.units < 0.5) X.units = 0; X.move = X.units - u0;
  }
  const h = { day: state.day, jobs: Math.round(urbanJobs()), idle: Math.round(urbanIdle()) }; U.hist = [...(U.hist || []), h].slice(-24);
}
// Qui tient ces places, dans chaque groupe : les résidents, à proportion de leurs gens de métier (le contractuel garde son poste)
function urbanSeats(left, out) {
  for (const q of QS) { const need = urbanHeld(q); for (const k in out) out[k].svc = out[k].svc || {}; if (!(need > 0)) continue; const have = (left.founders[q] || 0) + (left.migrants[q] || 0), f = have > 0 ? Math.min(1, need / have) : 0; for (const k of ['founders', 'migrants']) { const n = (left[k][q] || 0) * f; out[k].svc[q] = n; out[k].svcN = (out[k].svcN || 0) + n; left[k][q] -= n; } }
}
// Une partie antérieure : la moitié de ces places existaient déjà, tenues par des cultivateurs
function migrateUrban() {
  const P = state.purse || {}; for (const q of QS) P['svc' + q] = P['svc' + q] || 0; delete state.urban; const U = urbanState(), v = state.hh && state.hh.indepPaid ? (state.hh.indepPaid.services || 0) * WEEKS_PER_MONTH * urbanNear() : 0;
  const n = Math.floor(Math.min(v * 0.5 / URBAN.ranges.N.full, urbanMigrants() * 0.2)); if (n >= 1) { U.N.units = n; U.N.dem = v * 0.6; U.N.rev = n * URBAN.ranges.N.full; }
  addLog('Les services de la ville ont désormais leurs gens : porteurs, coiffeurs, comptables… Ils ne sont là que si quelqu’un les paie. Jusqu’ici, cet argent allait aux cultivateurs.');
}
const urbanMigrants = () => Math.max(0, state.indepLast || 0);
