'use strict';
// Rasi – interface : horloge (vitesses, boucle d'images), canevas, zoom, calques, état de la vue.

// Rasi – interface : horloge, rendu de la carte, volets des bureaux, fiches, actions du joueur.
// Chargé après data.js et sim.js (même portée globale).

// ================= Vitesse et horloge =================
let speed = 0, acc = 0, lastFrame = performance.now();

function setSpeed(s) {
  if (s > 0 && ui.paraOpen) { ui.paraOpen = false; ui.paraSpeed = null; renderParapheur(); } // relancer le temps referme le parapheur
  speed = s;
  acc = 0;
  document.querySelectorAll('[data-speed]').forEach(b => b.classList.toggle('active', Number(b.dataset.speed) === s));
}

function frame(now) {
  requestAnimationFrame(frame); // l'image suivante est demandée d'abord : une erreur ne peut plus arrêter l'horloge
  const dt = Math.min(now - lastFrame, 250);
  lastFrame = now;
  if (speed <= 0) return;
  acc += dt;
  const interval = 1000 / (speed * BASE_DAYS_PER_SECOND); // ms par jour de jeu
  try {
    while (acc >= interval) { acc -= interval; advanceDay(); }
  } catch (e) {
    acc = 0;
    setSpeed(0);
    // Une semaine interrompue laisserait l'état à moitié mis à jour : on revient au début de la semaine
    const step = tickStep, backup = tickBackup;
    tickStep = tickBackup = null;
    const where = step ? ` à l’étape « ${AUDIT_STEPS[step] || step} »` : '';
    console.error(`Erreur pendant la simulation${where}`, e);
    let restored = false;
    if (step && backup) { try { applyState(JSON.parse(backup)); restored = true; } catch (e2) { console.error(e2); } }
    toast(`Erreur pendant la simulation${where} : partie en pause${restored ? ', remise au début de la semaine' : ''}. Si cela revient, exportez la partie.`);
  }
}

// ================= Rendu =================
const canvas = document.getElementById('map');
const ctx = canvas.getContext('2d');
const view = { cell: 30, zoom: 1, ox: 0, oy: 0, dpr: 1 };
const ZOOM = { min: 1, max: 6, step: 1.25 };

// Le décalage reste dans les bords : la carte ne sort jamais du cadre
function clampView() {
  const W = view.cell * S;
  view.ox = clamp(view.ox, W - W * view.zoom, 0);
  view.oy = clamp(view.oy, W - W * view.zoom, 0);
}

// Zoom autour d'un point de l'écran (le point sous le curseur ne bouge pas)
function zoomAt(mx, my, factor) {
  const z = clamp(view.zoom * factor, ZOOM.min, ZOOM.max);
  view.ox = mx - (mx - view.ox) * z / view.zoom;
  view.oy = my - (my - view.oy) * z / view.zoom;
  view.zoom = z;
  clampView();
  canvas.classList.toggle('zoomed', z > 1);
  renderMap();
}
const layersOn = { relief: true, coverage: false, population: true, flows: true, sites: true, defense: false, court: false, places: true, jobs: false, agri: false, output: false, owners: false };
let hover = null, selected = null;
// Choix sur la carte : { kind: 'site' | 'roadEnd', projectId }
let pick = null;

// Marge autour de la carte pour le cadre de feuille (filet, bande d'échelle) et les repères A–T, 1–20
const MAP_MARGIN = 40;
const MAP_FONT = "'Archivo Narrow', 'Arial Narrow', sans-serif";
function resizeCanvas() {
  const box = document.getElementById('mapbox');
  const size = Math.max(200, Math.min(box.clientWidth, box.clientHeight) - 2 * MAP_MARGIN);
  const dpr = window.devicePixelRatio || 1;
  const before = view.cell;
  view.dpr = dpr;
  view.cell = Math.floor(size / S);
  // Garder le même endroit en vue si la taille change
  view.ox *= view.cell / before;
  view.oy *= view.cell / before;
  const px = view.cell * S;
  canvas.style.width = px + 'px';
  canvas.style.height = px + 'px';
  canvas.parentElement.style.setProperty('--k', view.cell + 'px');
  canvas.width = px * dpr;
  canvas.height = px * dpr;
  clampView();
  renderMap();
}

const rgb = (c, k = 1) => `rgb(${clamp(c[0] * k, 0, 255) | 0},${clamp(c[1] * k, 0, 255) | 0},${clamp(c[2] * k, 0, 255) | 0})`;

// Ombrage simple : lumière venant du nord-ouest
function hillshade(c) {
  const alt = (dx, dy) => { const n = cellAt(c.x + dx, c.y + dy); return isLandCell(n) ? n.alt : c.alt; };
  const slope = (alt(1, 0) - alt(-1, 0)) + (alt(0, 1) - alt(0, -1));
  return clamp(1 + slope * 0.00025, 0.85, 1.15);
}
