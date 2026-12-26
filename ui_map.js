'use strict';
// Rasi – interface : dessin de la carte (fond en cache, repères, camps, navires).


// Fond de carte : il ne change qu'avec le relief affiché, les forêts, la taille et le zoom.
// Au-delà de 4 096 pixels de côté, on le dessine directement (trop gros pour un cache).
let baseCache = null;
function mapBase(k, z, dpr) {
  const px = Math.round(k * S * dpr * z);
  if (px > 4096) return null;
  let sig = `${k}|${z}|${dpr}|${layersOn.relief}|`;
  for (const c of state.cells) sig += (c.forest ? 1 : 0) + (c.palm ? 2 : 0);
  if (baseCache && baseCache.sig === sig) return baseCache.canvas;
  const cv = document.createElement('canvas');
  cv.width = cv.height = px;
  const g = cv.getContext('2d');
  g.setTransform(px / (k * S), 0, 0, px / (k * S), 0, 0);
  drawBase(g, k);
  baseCache = { sig, canvas: cv };
  return cv;
}
function drawBase(ctx, k) {
  // Terrain
  // Teintes de la charte : haute mer rayée, eaux côtières claires, plaine humide au bord du fleuve ;
  // sans le relief, les terres passent en papier uni et l'eau reste teintée
  const nearRiver = c => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const n = cellAt(c.x + dx, c.y + dy); return n && n.terrain === 'river'; });
  const stripe = Math.max(1, k / 10.5);
  for (const c of state.cells) {
    if (c.terrain === 'sea') {
      const shallow = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => isLandCell(cellAt(c.x + dx, c.y + dy)));
      ctx.fillStyle = shallow ? '#93B3C6' : '#6B92AD';
      ctx.fillRect(c.x * k, c.y * k, k, k);
      if (!shallow) {
        ctx.fillStyle = '#5F88A4';
        for (let x = 0; x < k; x += stripe) ctx.fillRect(c.x * k + x, c.y * k, Math.max(0.6, stripe / 4), k);
      }
      continue;
    }
    if (c.bank === 'lagoon') ctx.fillStyle = rgb(TERRAINS.lagoon.color);
    else if (!layersOn.relief) ctx.fillStyle = '#F1ECDF';
    else ctx.fillStyle = rgb(c.bank === 'plain' && nearRiver(c) ? [158, 174, 112] : TERRAINS[c.bank].color, hillshade(c));
    ctx.fillRect(c.x * k, c.y * k, k, k);
  }

  // Forêts : trois points, celui du milieu remonté
  ctx.fillStyle = '#3E5A34';
  for (const c of state.cells) {
    if (!c.forest) continue;
    for (const [fx, fy] of [[0.24, 0.57], [0.5, 0.43], [0.76, 0.57]]) {
      ctx.beginPath();
      ctx.arc((c.x + fx) * k, (c.y + fy) * k, k * 0.095, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Palmeraies naturelles : petites palmes
  ctx.strokeStyle = '#56703F';
  ctx.lineWidth = Math.max(1, k * 0.05);
  for (const c of state.cells) {
    if (!c.palm) continue;
    for (const [fx, fy] of [[0.3, 0.4], [0.7, 0.35], [0.5, 0.75]]) {
      const px = (c.x + fx) * k, py = (c.y + fy) * k, r = k * 0.12;
      ctx.beginPath();
      for (const a of [-2.4, -1.6, -0.8, 0]) { ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r * 0.7); }
      ctx.moveTo(px, py); ctx.lineTo(px - Math.cos(-0.8) * r, py + Math.sin(-0.8) * r * 0.7);
      ctx.stroke();
    }
  }

  // Fleuve
  const path = state.riverPath;
  ctx.strokeStyle = '#2F5A7A';
  ctx.lineWidth = Math.max(2.5, k * 0.12);
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo((path[0][0] + 0.5) * k, 0);
  for (const [x, y] of path) ctx.lineTo((x + 0.5) * k, (y + 0.5) * k);
  const [mx, my] = path[path.length - 1];
  ctx.lineTo((mx + 0.5) * k, (my + 1) * k);
  ctx.stroke();
}

// Les canaux : trait plein quand l'eau y passe, tirets pendant les travaux
function drawCanals(ctx, k) {
  const a = riverAgency(); if (!a) return; const w = Math.max(2.5, k * 0.12), line = (x0, y0, x1, y1, open) => { ctx.strokeStyle = '#2F5A7A'; ctx.lineWidth = w; ctx.setLineDash(open ? [] : [k * 0.18, k * 0.14]); ctx.beginPath(); ctx.moveTo(x0 * k, y0 * k); ctx.lineTo(x1 * k, y1 * k); ctx.stroke(); ctx.setLineDash([]); };
  for (const W of Object.values(a.works)) { const seen = new Set(); for (const it of W.items) { const key = it.x + ',' + it.y; if (seen.has(key)) continue; const c = cellAt(it.x, it.y);
    if (it.type === 'seaCanal') { seen.add(key); const side = isLagoon(cellAt(it.x + 1, it.y)); if (side) line(it.x, it.y + 0.5, it.x + 1, it.y + 0.5, cellCut(c)); else line(it.x + 0.5, it.y, it.x + 0.5, it.y + 1, cellCut(c)); }
    else if (it.type === 'hillCanal') { seen.add(key); line(it.x + 0.5, it.y - (cellAt(it.x, it.y - 1).terrain === 'river' ? 0.5 : 0), it.x + 0.5, it.y + 1, cellCut(c)); }
    else if (it.type === 'riverLoop') { seen.add(key); line(it.x + 0.5, it.y + 0.5, it.x - 0.5, it.y + 0.5, W.st === 'done'); } } }
}

// Calques à thème : la valeur produite par mois de chaque case (tous les sites, aux prix du marché) et sa part agricole
function mapThemeValues() {
  const agri = new Map(), output = new Map();
  for (const f of state.facilities || []) {
    if (f.ruin) continue;
    const v = siteGoods(f).reduce((t, g) => t + siteOut(f, g) * marketPrice(g), 0) * WEEKS_PER_MONTH, key = f.x + ',' + f.y;
    if (!(v > 0)) continue;
    output.set(key, (output.get(key) || 0) + v);
    if ((PROJECTS[f.type] || {}).ministry === 'agriculture') agri.set(key, (agri.get(key) || 0) + v);
  }
  return { agri, output };
}
// Un nombre court pour la carte : 840, 1,2 k, 15 k
const fmtShort = v => v >= 9950 ? `${fmt(Math.round(v / 1000))} k` : v >= 1000 ? `${(Math.round(v / 100) / 10).toLocaleString('fr-FR')} k` : fmt(Math.round(v));
function renderMap() {
  if (!state) return;
  const k = view.cell, W = k * S, z = view.zoom, dpr = view.dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, W);
  ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * view.ox, dpr * view.oy);

  // Fond de carte (terrain, forêts, palmeraies, fleuve) : dessiné une fois, recopié ensuite
  const base = mapBase(k, z, dpr);
  if (base) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(base, dpr * view.ox, dpr * view.oy, W * dpr * z, W * dpr * z);
    ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * view.ox, dpr * view.oy);
  } else drawBase(ctx, k);
  ctx.lineJoin = ctx.lineCap = 'round';
  drawCanals(ctx, k);

  // Calques à thème (revue de l'interface) : la teinte de chaque case, sous les repères ; les chiffres viennent plus bas
  const theme = mapThemeValues();
  // un voile de papier sur le fond quand un thème est allumé, pour que ses teintes se lisent même avec le relief
  if (layersOn.jobs || layersOn.agri || layersOn.output || layersOn.owners) { ctx.fillStyle = 'rgba(241, 236, 223, 0.65)'; ctx.fillRect(0, 0, k * S, k * S); }
  for (const [id, hue] of [['agri', '61, 122, 61'], ['output', '176, 138, 46']]) {
    if (!layersOn[id]) continue;
    const vals = theme[id], max = Math.max(1, ...vals.values());
    for (const [key, v] of vals) { const [x, y] = key.split(',').map(Number); ctx.fillStyle = `rgba(${hue}, ${0.15 + 0.45 * v / max})`; ctx.fillRect(x * k, y * k, k, k); }
  }
  if (layersOn.jobs) {
    const max = Math.max(1, ...state.cells.map(c => c.unemployed || 0));
    for (const c of state.cells) if (c.unemployed > 0) { ctx.fillStyle = `rgba(178, 58, 46, ${0.12 + 0.4 * c.unemployed / max})`; ctx.fillRect(c.x * k, c.y * k, k, k); }
  }
  if (layersOn.places) { // calque « Bâtiments et pistes » : pistes et étapes
  // Pistes : faites (trait plein), en travaux jusqu'au front, prévues (tirets)
  const line = (path, from, to, color, dash) => {
    if (to - from < 1) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, k * 0.16);
    ctx.setLineDash(dash);
    ctx.beginPath();
    for (let i = from; i <= to; i++) ctx[i === from ? 'moveTo' : 'lineTo']((path[i][0] + 0.5) * k, (path[i][1] + 0.5) * k);
    ctx.stroke();
    ctx.setLineDash([]);
  };
  for (const p of state.projects) {
    if (p.type === 'segment') {
      const last = p.path.length - 1;
      const front = p.status === 'done' ? last : p.status === 'active' ? Math.floor(p.progress * last + 1e-9) : 0;
      if (p.status === 'done') { // lot D : tronçon par tronçon, d'après l'état des cases : une piste usée (sous ROAD.trackWornBelow) est plus pâle, une piste disparue ne se voit plus
        for (let i = 1; i <= last; i++) {
          const a = cellAt(p.path[i - 1][0], p.path[i - 1][1]), b = cellAt(p.path[i][0], p.path[i][1]);
          if (!(a.road || a.paved) || !(b.road || b.paved)) continue;
          line(p.path, i - 1, i, Math.min(a.trackCondition ?? 1, b.trackCondition ?? 1) < ROAD.trackWornBelow ? 'rgba(107, 68, 35, 0.35)' : '#6b4423', []);
        }
      } else line(p.path, 0, front, '#6b4423', []);
      if (p.status !== 'done') line(p.path, front, last, 'rgba(107, 68, 35, 0.7)', [k * 0.2, k * 0.15]);
    } else if (p.type === 'road' && p.status === 'draft' && (ui.project === p.id || p.forOrder && ui.project === p.forOrder || (pick && pick.projectId === p.id))) {
      line(p.route, 0, p.route.length - 1, '#d9a400', [k * 0.25, k * 0.15]);
    }
  }
  // Étapes : sites possibles de futurs bourgs
  for (const s of state.stages) {
    ctx.fillStyle = '#F1ECDF';
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc((s.x + 0.5) * k, (s.y + 0.5) * k, k * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#6b4423';
    ctx.font = `bold ${Math.max(8, k * 0.24) | 0}px ${MAP_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.n, (s.x + 0.5) * k, (s.y + 0.52) * k);
  }

  } // fin des pistes et étapes

  // Quadrillage
  ctx.strokeStyle = 'rgba(30, 36, 48, 0.2)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 1; i < S; i++) {
    ctx.moveTo(i * k + 0.5, 0); ctx.lineTo(i * k + 0.5, W);
    ctx.moveTo(0, i * k + 0.5); ctx.lineTo(W, i * k + 0.5);
  }
  ctx.stroke();

  // Frontière nord
  const north = state.cells.filter(c => c.y === 0 && isLandCell(c));
  if (north.length) {
    ctx.strokeStyle = '#B23A2E';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(north[0].x * k, 2);
    ctx.lineTo((north[north.length - 1].x + 1) * k, 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Districts : leur territoire (le carré de 10 km, coupé au fleuve), bord tracé case par case en tireté d'encre, et leur nom en haut à gauche
  for (const d of state.districts || []) {
    const T = districtTerritory(d);
    let x0 = S, y0 = S;
    ctx.strokeStyle = '#1E2430';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 3, 1, 3]);
    ctx.beginPath();
    for (const i of T) {
      const cx = i % S, cy = (i / S) | 0, px = cx * k, py = cy * k;
      if (cy < y0 || (cy === y0 && cx < x0)) { y0 = cy; x0 = cx; }
      if (!T.has(idx(cx, cy - 1)) || cy === 0) { ctx.moveTo(px + 1, py + 1); ctx.lineTo(px + k - 1, py + 1); }
      if (!T.has(idx(cx, cy + 1)) || cy === S - 1) { ctx.moveTo(px + 1, py + k - 1); ctx.lineTo(px + k - 1, py + k - 1); }
      if (!T.has(idx(cx - 1, cy)) || cx === 0) { ctx.moveTo(px + 1, py + 1); ctx.lineTo(px + 1, py + k - 1); }
      if (!T.has(idx(cx + 1, cy)) || cx === S - 1) { ctx.moveTo(px + k - 1, py + 1); ctx.lineTo(px + k - 1, py + k - 1); }
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = `600 ${Math.max(9, k * 0.28) | 0}px ${MAP_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#1E2430';
    ctx.fillText(d.name.toUpperCase(), x0 * k + 4, y0 * k + 4);
  }

  // Calque couverture
  if (layersOn.coverage) {
    for (const c of state.cells) {
      if (c.coverage <= 0) continue;
      ctx.fillStyle = `rgba(47, 90, 122, ${0.12 + 0.4 * c.coverage})`;
      ctx.fillRect(c.x * k, c.y * k, k, k);
    }
    ctx.strokeStyle = '#2F5A7A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const admin = c => c && c.coverage > 0.5;
    for (const c of state.cells) {
      if (!admin(c)) continue;
      const x0 = c.x * k, y0 = c.y * k;
      if (!admin(cellAt(c.x, c.y - 1))) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + k, y0); }
      if (!admin(cellAt(c.x, c.y + 1))) { ctx.moveTo(x0, y0 + k); ctx.lineTo(x0 + k, y0 + k); }
      if (!admin(cellAt(c.x - 1, c.y))) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + k); }
      if (!admin(cellAt(c.x + 1, c.y))) { ctx.moveTo(x0 + k, y0); ctx.lineTo(x0 + k, y0 + k); }
    }
    ctx.stroke();
  }

  // Calque Défense (lot R13b) : les cases couvertes par chaque corps (deux cases autour d'une base de gardes-pêche ou de gardes forestiers,
  // diagonales comprises ; la case elle-même pour une douane ou une garnison), un contour rouge pour un besoin non couvert
  if (layersOn.defense && state.defense && state.defense.view) {
    const hue = { customs: '184, 134, 11', fishing: '47, 122, 138', forest: '61, 122, 61', troops: '122, 62, 92', gendarmes: '58, 74, 110' };
    for (const n of state.defense.view.needs) {
      const reach = DEFENSE.corps[n.corps].reach || 0;
      if (n.auth) {
        ctx.fillStyle = `rgba(${hue[n.corps]}, ${0.14 + 0.3 * (n.fill || 0)})`;
        for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) { const c = cellAt(n.x + dx, n.y + dy); if (c) ctx.fillRect(c.x * k, c.y * k, k, k); }
      } else {
        ctx.strokeStyle = '#B23A2E'; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
        ctx.strokeRect(n.x * k + 2, n.y * k + 2, k - 4, k - 4); ctx.setLineDash([]);
      }
      ctx.fillStyle = `rgb(${hue[n.corps]})`; ctx.font = `bold ${Math.max(9, k * 0.3)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText({ customs: 'D', fishing: 'P', forest: 'F', troops: 'T', gendarmes: 'G' }[n.corps], n.x * k + k * 0.5, n.y * k + k * 0.5);
    }
  }

  // Calque Justice : où l'on juge
  if (layersOn.court) for (const c of state.cells) if (c.court > 0) { ctx.fillStyle = `rgba(91, 61, 104, ${0.08 + 0.42 * c.court})`; ctx.fillRect(c.x * k, c.y * k, k, k); }
  // Calque population
  if (layersOn.population) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const c of state.cells) {
      if (c.pop <= 0) continue;
      // Carré carmin, halo crème et filet d'encre
      const r = Math.min(k * 0.42, k * (0.15 + Math.sqrt(c.pop) * 0.018));
      const cx = (c.x + 0.5) * k, cy = (c.y + 0.5) * k;
      ctx.fillStyle = '#1E2430';
      ctx.fillRect(cx - r - 3, cy - r - 3, 2 * r + 6, 2 * r + 6);
      ctx.fillStyle = '#F1ECDF';
      ctx.fillRect(cx - r - 2, cy - r - 2, 2 * r + 4, 2 * r + 4);
      ctx.fillStyle = '#B23A2E';
      ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
      ctx.fillStyle = '#F1ECDF';
      ctx.font = `bold ${Math.max(9, k * 0.3) | 0}px ${MAP_FONT}`;
      ctx.fillText(fmtP(c.pop), (c.x + 0.5) * k, (c.y + 0.5) * k);
    }
  }

  if (layersOn.places) { // dépôts
  // Dépôts hors du port : une caisse
  for (const d of state.depots) {
    if (d.id === state.port.depotId || state.facilities.some(f => f.depotId === d.id)) continue;
    const x = d.x * k + k * 0.2, y = d.y * k + k * 0.45;
    ctx.fillStyle = '#9a6a35';
    ctx.strokeStyle = '#1E2430';
    ctx.lineWidth = 1.5;
    ctx.fillRect(x, y, k * 0.6, k * 0.4);
    ctx.strokeRect(x, y, k * 0.6, k * 0.4);
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x + k * 0.6, y + k * 0.4);
    ctx.moveTo(x + k * 0.6, y); ctx.lineTo(x, y + k * 0.4);
    ctx.stroke();
  }

  } // fin des dépôts

  // Calques à thème : les chiffres (emplois en haut à gauche, chômeurs en haut à droite, agriculture au milieu, valeur produite en bas)
  if (layersOn.jobs || layersOn.agri || layersOn.output) {
    const fs = Math.max(10, k * 0.3) | 0;
    ctx.font = `bold ${fs}px ${MAP_FONT}`;
    ctx.textBaseline = 'middle';
    const tag = (x, y, text, color, align) => {
      ctx.textAlign = align; const w = ctx.measureText(text).width, h = fs + 2, x0 = align === 'left' ? x : x - w;
      ctx.fillStyle = 'rgba(241, 236, 223, 0.92)'; ctx.fillRect(x0 - 2, y - h / 2, w + 4, h);
      ctx.fillStyle = color; ctx.fillText(text, x, y + 1);
    };
    for (const c of state.cells) {
      const key = c.x + ',' + c.y, x0 = c.x * k + 3, x1 = (c.x + 1) * k - 3, yt = c.y * k + k * 0.17, yb = (c.y + 1) * k - k * 0.17;
      if (layersOn.jobs && c.jobs > 0) tag(x0, yt, fmtShort(c.jobs), '#2F5A7A', 'left');
      if (layersOn.jobs && c.unemployed > 0) tag(x1, yt, fmtShort(c.unemployed), '#B23A2E', 'right');
      if (layersOn.agri && theme.agri.get(key) >= 0.5) tag(x0, (c.y + 0.5) * k, fmtShort(theme.agri.get(key)), '#3D7A3D', 'left');
      if (layersOn.output && theme.output.get(key) >= 0.5) tag(x0, yb, fmtShort(theme.output.get(key)), '#7A5A1E', 'left');
    }
  }

  // Calque flux : ordres de transport en cours, chargements sur la route, navires
  if (layersOn.flows) {
    const active = new Map();
    for (const o of state.transports) active.set(o.from + '>' + o.to, [o.from, o.to]);
    for (const t of state.inTransit) active.set(state.port.depotId + '>' + t.to, [state.port.depotId, t.to]);
    ctx.lineWidth = Math.max(2, k * 0.1);
    ctx.setLineDash([k * 0.25, k * 0.15]);
    for (const [a, b] of active.values()) {
      const A = depotById(a), B = depotById(b);
      ctx.strokeStyle = (A.blockedWeeks || B.blockedWeeks) ? '#b02a1a' : '#7a3e12'; // saturé : rouge
      ctx.beginPath();
      ctx.moveTo((A.x + 0.5) * k, (A.y + 0.5) * k);
      ctx.lineTo((B.x + 0.5) * k, (B.y + 0.5) * k);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    // Chargements sur la route : un point qui avance du départ vers l'arrivée
    ctx.fillStyle = '#7a3e12';
    for (const t of state.inTransit) {
      const A = portDepot(), B = depotById(t.to);
      const days = Math.max(1, travelDays(cellOf(A), cellOf(B)));
      const p = clamp(1 - (t.arriveDay - state.day) / Math.ceil(days), 0, 1);
      ctx.beginPath();
      ctx.arc((A.x + 0.5 + (B.x - A.x) * p) * k, (A.y + 0.5 + (B.y - A.y) * p) * k, k * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
    // Navires : visibles en approche (4 derniers jours) puis au mouillage
    const count = {};
    for (const s of state.ships) {
      const left = s.arriveDay - state.day;
      if (s.land || s.status === 'order' || (s.status === 'sea' && left > 4)) continue;
      const P = portOf(s.portId || state.port.depotId);
      const anc = P.anchorage;
      const n = count[P.depotId] = (count[P.depotId] || 0) + 1;
      const p = s.status === 'anchor' ? 1 : clamp(1 - left / 4, 0, 1);
      const off = ((n - 1) % 3 - 1) * 0.3;
      drawShip((anc.x + 0.5 + off) * k, (anc.y + 0.5 + (S + 1 - anc.y) * (1 - p)) * k, k);
    }
  }

  // Calque chantiers : cadre, barre d'avancement, camp ou hameau
  if (layersOn.sites) {
    for (const p of state.projects) {
      if (p.type === 'road' || p.status === 'queued' || p.status === 'planned') continue;
      if (p.status === 'draft' && !(pick && pick.projectId === p.id) && ui.project !== p.id) continue;
      const x = p.x * k, y = p.y * k;
      if (p.status === 'draft') { // bon de commande : toutes les cases retenues sont marquées, avec leur quantité
        for (const l of orderLines(p)) {
          const lx = l.x * k, ly = l.y * k;
          ctx.strokeStyle = '#C9A25A'; ctx.lineWidth = 2.5; ctx.setLineDash([4, 3]);
          ctx.strokeRect(lx + 3, ly + 3, k - 6, k - 6);
          ctx.setLineDash([]);
          if (l.qty > 1 || orderLines(p).length > 1) {
            ctx.fillStyle = '#C9A25A'; ctx.font = `bold ${Math.max(10, k * 0.34) | 0}px ${MAP_FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
            ctx.fillText('× ' + l.qty, lx + 6, ly + 5);
          }
        }
      } else if (p.status !== 'done') {
        ctx.strokeStyle = p.working ? '#9A6A45' : '#B23A2E';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x + 3, y + 3, k - 6, k - 6);
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(x + 3, y + k - 8, k - 6, 5);
        ctx.fillStyle = '#C9A25A';
        ctx.fillRect(x + 3, y + k - 8, (k - 6) * p.progress, 5);
      }
      if (p.camp && p.camp.status !== 'dismantled') drawCamp(x, y, k, p.camp.status === 'hamlet');
    }
  }
  for (const PP of allPorts().filter(x => x.built)) {
    const P = depotById(PP.depotId);
    ctx.fillStyle = '#1E2430';
    ctx.beginPath();
    ctx.arc((P.x + 0.22) * k, (P.y + 0.22) * k, k * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F1ECDF';
    ctx.font = `${Math.max(9, k * 0.26) | 0}px ${MAP_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⚓', (P.x + 0.22) * k, (P.y + 0.24) * k);
  }


  if (layersOn.places) { // calque « Bâtiments et pistes » : bourgs, gisements, prospections, exploitations, entrepôts, bureaux
  // Bourgs officiels : un plan de rues dans la case, et leur nom
  for (const t of state.towns) {
    const x = t.x * k, y = t.y * k;
    ctx.fillStyle = 'rgba(243, 237, 224, 0.55)';
    ctx.fillRect(x + 2, y + 2, k - 4, k - 4);
    ctx.strokeStyle = '#5a4a3a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (const f of [0.33, 0.66]) {
      ctx.moveTo(x + k * f, y + 3); ctx.lineTo(x + k * f, y + k - 3);
      ctx.moveTo(x + 3, y + k * f); ctx.lineTo(x + k - 3, y + k * f);
    }
    ctx.stroke();
    ctx.strokeStyle = '#1E2430';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 2, y + 2, k - 4, k - 4);
  }

  // Gisements confirmés : petit losange dans le coin bas gauche ; indices moyens ou forts : un point pâle
  for (const c of state.cells) {
    const hint = !c.found && c.hints && Object.entries(c.hints).filter(([, l]) => l !== 'weak').sort((a, b) => hintRank[b[1]] - hintRank[a[1]])[0];
    if (hint) {
      ctx.fillStyle = { limestone: '#e8e4d8', clay: '#b5651d', iron: '#7a2e1f', coal: '#222', sulfur: '#d8c21a' }[hint[0]];
      ctx.globalAlpha = hint[1] === 'strong' ? 0.9 : 0.5;
      ctx.beginPath(); ctx.arc((c.x + 0.2) * k, (c.y + 0.8) * k, k * 0.07, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (!c.found) continue;
    const x = (c.x + 0.2) * k, y = (c.y + 0.8) * k, s = k * 0.12;
    ctx.fillStyle = { limestone: '#e8e4d8', clay: '#b5651d', iron: '#7a2e1f', coal: '#222', sulfur: '#d8c21a' }[c.found];
    ctx.strokeStyle = '#1E2430';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y - s); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // Prospections en cours : un point d'interrogation
  ctx.font = `bold ${Math.max(9, k * 0.3) | 0}px ${MAP_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const surveyed = prospectState().missions.flatMap(missionAt);
  for (const [sx, sy] of surveyed) {
    ctx.fillStyle = '#F1ECDF';
    ctx.fillText('?', (sx + 0.25) * k, (sy + 0.75) * k);
  }
  // Exploitations : rond de couleur avec leur initiale
  const facilitySpot = { logging: [0.32, 0.5], quarry: [0.68, 0.5], sawpit: [0.5, 0.36], farm: [0.5, 0.66], toolworks: [0.74, 0.74], palm: [0.26, 0.74], fishery: [0.74, 0.26],
    charcoal: [0.26, 0.26], ironMine: [0.5, 0.5], coalMine: [0.5, 0.5], soapworks: [0.14, 0.5], bloomery: [0.32, 0.86], clayPit: [0.68, 0.14], brickworks: [0.86, 0.5], limeKiln: [0.68, 0.64], cementWorks: [0.36, 0.7], ranch: [0.2, 0.62], slaughterhouse: [0.82, 0.32], dairyWorks: [0.5, 0.86], saltworks: [0.86, 0.68], curing: [0.86, 0.14], oilMill: [0.42, 0.18], cottonField: [0.6, 0.6], weaving: [0.6, 0.24], tailor: [0.24, 0.4], fineTailor: [0.12, 0.3], tannery: [0.7, 0.88], pottery: [0.12, 0.7], furnitureWorks: [0.62, 0.42], applianceWorks: [0.4, 0.34] }; // plusieurs sur une case
  for (const f of state.facilities) {
    const def = FACILITIES[f.type];
    const [ox, oy] = facilitySpot[f.type] || [0.5, 0.5];
    const x = (f.x + ox) * k, y = (f.y + oy) * k;
    ctx.fillStyle = def.color;
    ctx.strokeStyle = '#F1ECDF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, k * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F1ECDF';
    ctx.font = `bold ${Math.max(9, k * 0.3) | 0}px ${MAP_FONT}`;
    ctx.fillText(def.short, x, y + 1);
  }

  // Entrepôts construits (hors port) : un carré « E »
  for (const w of warehouses()) {
    if (w.id === state.port.depotId) continue;
    const x = (w.x + 0.06) * k, y = (w.y + 0.06) * k, s = k * 0.3;
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(x, y, s, s);
    ctx.fillStyle = '#F1ECDF';
    ctx.font = `bold ${Math.max(8, k * 0.22) | 0}px ${MAP_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('E', x + s / 2, y + s / 2 + 1);
  }

  // Bureaux
  for (const o of state.offices) {
    if (OFFICE_TYPES[o.type].noSite) continue;
    const x = (o.x + 1) * k - k * 0.36, y = o.y * k + 2;
    ctx.fillStyle = '#1E2430';
    ctx.fillRect(x, y, k * 0.34, k * 0.34);
    ctx.fillStyle = '#F1ECDF';
    ctx.font = `bold ${Math.max(8, k * 0.24) | 0}px ${MAP_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(OFFICE_TYPES[o.type].short, x + k * 0.17, y + k * 0.18);
  }

  } // fin des bâtiments

  // Débarquement
  const L = state.landing;
  ctx.strokeStyle = '#1E2430';
  ctx.lineWidth = 2;
  ctx.strokeRect(L.x * k + 2, L.y * k + 2, k - 4, k - 4);

  // Calque « À qui appartient quoi »
  if (layersOn.owners) { const fs = Math.max(10, k * 0.26) | 0; ctx.font = `bold ${fs}px ${MAP_FONT}`; drawOwners(ctx, k, (x, y, t, color) => { ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(241, 236, 223, 0.92)'; ctx.fillRect(x - 2, y - fs / 2 - 1, ctx.measureText(t).width + 4, fs + 2); ctx.fillStyle = color; ctx.fillText(t, x, y + 1); }); }

  // Survol et sélection
  if (selected) {
    ctx.strokeStyle = '#1E2430'; ctx.lineWidth = 3; ctx.strokeRect(selected.x * k + 1.5, selected.y * k + 1.5, k - 3, k - 3);
    ctx.strokeStyle = '#F1ECDF'; ctx.lineWidth = 2; ctx.strokeRect(selected.x * k + 4, selected.y * k + 4, k - 8, k - 8);
  }
  if (hover) { ctx.strokeStyle = '#F1ECDF'; ctx.lineWidth = 2; ctx.strokeRect(hover.x * k + 1, hover.y * k + 1, k - 2, k - 2); }

  // Échelle et nord, fixes à l'écran ; la barre d'échelle suit le zoom
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const km = z >= 3 ? 2 : z >= 1.5 ? 5 : 10;
  const len = km / MAP.cellKm * k * z;
  ctx.fillStyle = ctx.strokeStyle = '#F1ECDF';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(k * 0.5, W - k * 0.5); ctx.lineTo(k * 0.5 + len, W - k * 0.5);
  ctx.moveTo(k * 0.5, W - k * 0.65); ctx.lineTo(k * 0.5, W - k * 0.35);
  ctx.moveTo(k * 0.5 + len, W - k * 0.65); ctx.lineTo(k * 0.5 + len, W - k * 0.35);
  ctx.stroke();
  ctx.font = `600 ${Math.max(9, k * 0.34) | 0}px ${MAP_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText(`${km} KM`, k * 0.5 + len / 2, W - k * 0.6);
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.max(10, k * 0.45) | 0}px ${MAP_FONT}`;
  ctx.fillText('N ↑', W - k * 0.8, W - k * 0.5);
  updateMapRefs();
}

// Les polices de la charte arrivent après le premier dessin : on redessine la carte une fois chargées
if (document.fonts) document.fonts.ready.then(() => { if (typeof state !== 'undefined' && state) renderMap(); });

// Repères de la feuille : colonnes A–T au-dessus, lignes 1–20 à gauche ; ils suivent le zoom et le déplacement
let mapRefsSig = '';
function updateMapRefs() {
  const k = view.cell, z = view.zoom, W = k * S;
  const sig = `${k}|${z}|${view.ox}|${view.oy}`;
  if (sig === mapRefsSig) return;
  mapRefsSig = sig;
  const cols = document.getElementById('mapcols'), rows = document.getElementById('maprows');
  if (!cols || !rows) return;
  if (!cols.children.length) {
    for (let i = 0; i < S; i++) {
      cols.insertAdjacentHTML('beforeend', `<span class="map-ref">${'ABCDEFGHIJKLMNOPQRST'[i]}</span>`);
      rows.insertAdjacentHTML('beforeend', `<span class="map-ref">${i + 1}</span>`);
    }
  }
  const step = k * z < 18 ? 2 : 1; // carte petite : un repère sur deux, pour qu'ils ne se chevauchent pas
  for (let i = 0; i < S; i++) {
    const x = view.ox + (i + 0.5) * k * z, y = view.oy + (i + 0.5) * k * z;
    const cx = cols.children[i], ry = rows.children[i];
    cx.style.left = x + 'px'; cx.hidden = x < 0 || x > W || i % step;
    ry.style.top = y + 'px'; ry.hidden = y < 0 || y > W || i % step;
  }
}

// Tente (camp) ou maison (hameau) dans le coin de la case
function drawCamp(x, y, k, hamlet) {
  const cx = x + k * 0.78, cy = y + k * 0.3, s = k * 0.18;
  ctx.fillStyle = hamlet ? '#7a4b2a' : '#e8dcc0';
  ctx.strokeStyle = '#1E2430';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  if (hamlet) {
    ctx.moveTo(cx - s, cy + s); ctx.lineTo(cx - s, cy); ctx.lineTo(cx, cy - s); ctx.lineTo(cx + s, cy); ctx.lineTo(cx + s, cy + s);
  } else {
    ctx.moveTo(cx - s, cy + s); ctx.lineTo(cx, cy - s); ctx.lineTo(cx + s, cy + s);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawShip(x, y, k) {
  ctx.fillStyle = '#3b2a1a';
  ctx.beginPath();
  ctx.moveTo(x - k * 0.32, y);
  ctx.lineTo(x + k * 0.32, y);
  ctx.lineTo(x + k * 0.2, y + k * 0.14);
  ctx.lineTo(x - k * 0.2, y + k * 0.14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#F1ECDF';
  ctx.beginPath();
  ctx.moveTo(x - k * 0.02, y - k * 0.04);
  ctx.lineTo(x - k * 0.02, y - k * 0.42);
  ctx.lineTo(x - k * 0.26, y - k * 0.04);
  ctx.closePath();
  ctx.moveTo(x + k * 0.04, y - k * 0.04);
  ctx.lineTo(x + k * 0.04, y - k * 0.36);
  ctx.lineTo(x + k * 0.22, y - k * 0.04);
  ctx.closePath();
  ctx.fill();
}
