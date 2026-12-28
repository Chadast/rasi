'use strict';
// Rasi – partie en ligne (lot BV4-1) : le registre statistique, la file d'envoi, les sauvegardes compressées, la connexion.
// Règles : le jeu n'attend jamais le réseau (tout part en arrière-plan, par fetch) ; sans connexion il marche comme avant et rien
// ne s'accumule ; rien de ce fichier ne touche à la monnaie ni à la simulation (il lit l'état, n'écrit que dans `cloud`).
// L'adresse e-mail n'est jamais gardée : ni dans l'état, ni dans le navigateur.

// ================= État du module (hors de la sauvegarde) =================
const cloud = {
  session: null,                       // { access, refresh, expires (ms), uid } : lu et écrit dans localStorage
  queue: { w: [], m: [], e: [] },      // lignes en attente : hebdomadaires, mensuelles, événements
  sending: false, lastSend: null, lastError: '', sent: 0, dropped: 0,
  lastMonth: null,                     // pour reconnaître un nouveau mois de jeu
  persistTimer: null, flushTimer: null, authMsg: '',
};
const cloudNewId = () => (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID()
  : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
const cloudStore = () => { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; } };
function cloudRead(key, fallback) { const s = cloudStore(); if (!s) return fallback; try { const v = s.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; } }
function cloudWrite(key, value) { const s = cloudStore(); if (!s) return false; try { if (value === null) s.removeItem(key); else s.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; } }

// ================= Identité de la partie =================
// state.gameUid : créé à la nouvelle partie, donné par migration aux parties antérieures. Le lien gameUid → games.id est dans le navigateur.
const cloudLinks = () => cloudRead(CLOUD.keys.games, {});
function cloudLink(uid) { return cloudLinks()[uid] || null; }
function cloudSetLink(uid, patch) { const L = cloudLinks(); L[uid] = { ...(L[uid] || { id: null, rec: true }), ...patch }; cloudWrite(CLOUD.keys.games, L); return L[uid]; }
const cloudSignedIn = () => !!(cloud.session && cloud.session.access);
// Enregistre-t-on cette partie ? Connecté, et la case « Enregistrer cette partie » n'est pas décochée (cochée par défaut).
const cloudRecording = () => cloudSignedIn() && !!(state && state.gameUid) && (cloudLink(state.gameUid) || { rec: true }).rec !== false;

// ================= Registre : les lignes (fonctions pures, testables sans réseau) =================
const cloudR = (v, d = 0) => { if (typeof v !== 'number' || !Number.isFinite(v)) return null; const k = Math.pow(10, d); return Math.round(v * k) / k; };
function cloudWeeklyRow() {
  const h = state.history[state.history.length - 1] || {};
  const groups = {};
  for (const k in state.groups) { const g = state.groups[k]; groups[k] = { pop: cloudR(groupPop(g)), disc: cloudR((state.discontent || {})[k] || 0, 1) }; }
  const loyalty = {};
  for (const id in state.loyalty || {}) loyalty[id] = cloudR(state.loyalty[id]);
  const snap = choiceSnapshot(); // relevé du journal des choix : prix, emploi, commerce, quai, relations
  for (const k in snap) if (typeof snap[k] === 'number') snap[k] = cloudR(snap[k], 2);
  return { week: state.week, game_day: state.day, data: { h, snap, groups, loyalty, reserve: cloudR(state.debt.reserve), hoard: cloudR(state.hoard || 0) } };
}
function cloudMonthlyRows() {
  const m = WEEKS_PER_MONTH, mo = (gameDate().getUTCFullYear() - START.year) * 12 + gameDate().getUTCMonth();
  const put = (kind, data) => ({ month: mo, kind, game_day: state.day, data });
  const rows = [];
  // cases : population, places de logement, postes occupés (seulement les cases où il se passe quelque chose)
  const jobs = {};
  for (const f of state.facilities || []) if (!f.ruin) jobs[idx(f.x, f.y)] = (jobs[idx(f.x, f.y)] || 0) + Object.values(f.workers || {}).reduce((t, n) => t + n, 0);
  const cases = {};
  for (let i = 0; i < state.cells.length; i++) {
    const pop = state.cells[i].pop || 0, places = (state.places || {})[i] || 0, j = jobs[i] || 0;
    if (pop > 0 || places > 0 || j > 0) cases[i] = [Math.round(pop), Math.round(places), Math.round(j)];
  }
  rows.push(put('cases', cases));
  // sites : type, niveau, effectif, production du mois, marge du mois, propriétaire (0 : État, sinon l'identifiant de la société)
  const sites = {};
  for (const f of state.facilities || []) {
    if (f.ruin) continue;
    let mg = null; try { mg = siteMonthMargin(f); } catch (e) { mg = null; }
    sites[f.id] = [f.type, f.level || 1, Object.values(f.workers || {}).reduce((t, n) => t + n, 0), cloudR((f.lastOutput || 0) * m), cloudR(mg), f.firm || 0];
  }
  rows.push(put('sites', sites));
  // sociétés : caisse, dette, mois de pertes, production du mois (entreprises publiques par type, sociétés privées par identifiant)
  const soc = {};
  for (const t in state.enterprises) {
    const e = state.enterprises[t];
    const out = (state.facilities || []).filter(f => !f.firm && !f.ruin && entOf(f) === e).reduce((s, f) => s + (f.lastOutput || 0), 0) * m;
    soc['p:' + t] = [cloudR(e.cash), cloudR(e.advance || 0), 0, cloudR(out)];
  }
  for (const x of state.firms || []) {
    const f = x.facilityId ? facilityById(x.facilityId) : null;
    soc[x.id] = [cloudR(x.cash), cloudR(x.loan || 0), x.lossMonths || 0, cloudR(f ? (f.lastOutput || 0) * m : 0), x.closed ? 1 : 0];
  }
  rows.push(put('societes', soc));
  // commerçants : places, stock (tonnes), caisse, mois de pertes, spécialité (l'épargne propre n'existe pas : voir les groupes)
  const com = {};
  for (const x of state.merchants || []) com[x.id] = [placesOf(x), cloudR(merchantStockT(x), 1), cloudR(x.cash), x.lossMonths || 0, x.specialty === 'materials' ? 'm' : 'b'];
  rows.push(put('commercants', com));
  // biens : production, consommation, importations, exportations, prix, stock total des dépôts, couverture
  const biens = {};
  for (const g in GOODS) {
    const b = goodMonth(g), I = (state.priceInfo || {})[g] || {};
    let stock = 0; for (const d of state.depots) stock += (d.stock || {})[g] || 0;
    if (!b.prod && !b.use && !b.imp && !b.exp && !stock && !(state.prices || {})[g]) continue;
    biens[g] = [cloudR(b.prod, 1), cloudR(b.use, 1), cloudR(b.imp, 1), cloudR(b.exp, 1), (state.prices || {})[g] ? cloudR(marketPrice(g), 2) : null, cloudR(stock, 1), cloudR(I.cover, 2)];
  }
  rows.push(put('biens', biens));
  // groupes : actifs par qualification (N, Q, T, D), personnes à charge, enfants, épargne, mécontentement
  const grp = {};
  for (const k in state.groups) {
    const g = state.groups[k];
    grp[k] = { a: QS.map(q => Math.round(g.actives[q] || 0)), dep: Math.round(g.dependents || 0), kids: Math.round(childCount(g)), sav: cloudR(g.savings), disc: cloudR((state.discontent || {})[k] || 0, 1) };
  }
  rows.push(put('groupes', grp));
  return rows;
}
const cloudRowBytes = r => JSON.stringify(r).length;

// ================= File d'envoi =================
function cloudQueueCount() { return cloud.queue.w.length + cloud.queue.m.length + cloud.queue.e.length; }
function cloudTrim() { // plafond en mémoire : les plus anciens événements tombent d'abord, puis les plus anciennes semaines
  const Q = cloud.queue;
  while (cloudQueueCount() > CLOUD.maxQueued) { if (Q.e.length) Q.e.shift(); else if (Q.w.length) Q.w.shift(); else Q.m.shift(); cloud.dropped++; }
}
function cloudPersist() {
  cloud.persistTimer = null;
  const s = JSON.stringify(cloud.queue);
  if (s.length > CLOUD.maxStoredChars) { cloudWrite(CLOUD.keys.queue, null); return; } // trop lourd pour le navigateur : en mémoire seulement
  cloudWrite(CLOUD.keys.queue, cloud.queue);
}
function cloudSchedulePersist() { if (!cloud.persistTimer && typeof setTimeout === 'function') cloud.persistTimer = setTimeout(cloudPersist, 5000); }
function cloudEnqueue(kind, uid, row) {
  cloud.queue[kind].push({ uid, row });
  cloudTrim();
  cloudSchedulePersist();
  if (kind === 'e' && cloud.queue.e.length >= CLOUD.eventsBatch) cloudKick();
}
// Un événement : clic, choix ou décision. Rien n'est enregistré sans connexion ni si la partie n'est pas cochée.
function cloudEvent(kind, data) {
  try {
    if (!cloudRecording()) return;
    cloudEnqueue('e', state.gameUid, { game_day: state.day, kind, data, at: new Date().toISOString() });
  } catch (e) { /* le jeu ne s'arrête jamais pour le registre */ }
}
// Fin de chaque semaine (étape de tick, après recordStats) : la ligne de la semaine, et au changement de mois les lignes du mois
function cloudWeek() {
  try {
    if (!state.gameUid) return;
    const mo = (gameDate().getUTCFullYear() - START.year) * 12 + gameDate().getUTCMonth();
    const newMonth = cloud.lastMonth !== null && mo !== cloud.lastMonth;
    cloud.lastMonth = mo;
    if (!cloudRecording()) return;
    cloudEnqueue('w', state.gameUid, cloudWeeklyRow());
    if (newMonth) for (const r of cloudMonthlyRows()) cloudEnqueue('m', state.gameUid, r);
    if (cloud.queue.w.length >= CLOUD.weeklyBatch) cloudKick();
  } catch (e) { /* idem */ }
}

// ================= Réseau (fetch, sans bibliothèque) =================
const cloudHeaders = (token, extra) => ({ apikey: CLOUD.key, Authorization: 'Bearer ' + (token || CLOUD.key), ...extra });
async function cloudFetch(path, opt = {}, retry = true) {
  await cloudFresh();
  const res = await fetch(CLOUD.url + path, { ...opt, headers: cloudHeaders(cloud.session && cloud.session.access, opt.headers) });
  if (res.status === 401 && retry && cloud.session && await cloudRefresh()) return cloudFetch(path, opt, false);
  return res;
}
const cloudJwtSub = t => { try { return JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub || null; } catch (e) { return null; } };
function cloudSetSession(access, refresh, expiresInS) {
  cloud.session = { access, refresh, expires: Date.now() + expiresInS * 1000, uid: cloudJwtSub(access) };
  cloudWrite(CLOUD.keys.session, cloud.session);
}
async function cloudRefresh() {
  if (!cloud.session || !cloud.session.refresh) return false;
  try {
    const res = await fetch(CLOUD.url + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: cloudHeaders(null, { 'Content-Type': 'application/json' }), body: JSON.stringify({ refresh_token: cloud.session.refresh }) });
    if (!res.ok) { if (res.status === 400 || res.status === 401 || res.status === 403) cloudSignOut(false); return false; }
    const j = await res.json();
    cloudSetSession(j.access_token, j.refresh_token || cloud.session.refresh, j.expires_in || 3600);
    return true;
  } catch (e) { return false; }
}
async function cloudFresh() { if (cloud.session && cloud.session.expires - Date.now() < CLOUD.refreshMarginSeconds * 1000) await cloudRefresh(); }
// Lien e-mail : la page s'ouvre avec #access_token=… ; on garde le jeton, on efface l'adresse.
// Lien refusé par Supabase (#error=…, par exemple otp_expired) : on rend 'error' et le volet « En ligne » dit quoi faire.
function cloudReadHash() {
  if (typeof location === 'undefined' || !location.hash) return false;
  const p = new URLSearchParams(location.hash.slice(1));
  if (p.get('error') || p.get('error_code')) {
    cloud.authMsg = p.get('error_code') === 'otp_expired'
      ? 'Le lien de connexion a expiré ou a déjà servi. Redemandez-en un, puis cliquez seulement sur le dernier e-mail reçu, une seule fois, dans l’heure.'
      : 'La connexion par le lien a échoué. Redemandez un lien.';
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* rien */ }
    return 'error';
  }
  if (!/access_token=/.test(location.hash)) return false;
  const a = p.get('access_token');
  if (!a) return false;
  cloudSetSession(a, p.get('refresh_token') || '', Number(p.get('expires_in')) || 3600);
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* rien */ }
  return true;
}
async function cloudSendLink(email) {
  const back = encodeURIComponent(location.origin + location.pathname);
  const res = await fetch(CLOUD.url + '/auth/v1/otp?redirect_to=' + back, { method: 'POST', headers: cloudHeaders(null, { 'Content-Type': 'application/json' }), body: JSON.stringify({ email, create_user: true }) });
  if (!res.ok) throw new Error('otp ' + res.status);
}
function cloudSignOut(callServer = true) {
  const tok = cloud.session && cloud.session.access;
  if (callServer && tok) fetch(CLOUD.url + '/auth/v1/logout', { method: 'POST', headers: cloudHeaders(tok) }).catch(() => {});
  cloud.session = null; cloudWrite(CLOUD.keys.session, null);
  cloud.queue = { w: [], m: [], e: [] }; cloudWrite(CLOUD.keys.queue, null); // hors ligne : plus rien ne s'accumule
}

// La ligne `games` de la partie en cours (créée une fois, à la connexion)
async function cloudEnsureGame() {
  if (!cloudRecording()) return null;
  const uid = state.gameUid, L = cloudLink(uid);
  if (L && L.id) return L.id;
  const body = { name: `Partie du ${shortDate(state.day)}`, page_version: typeof VERSION !== 'undefined' ? String(VERSION) : null, save_version: SAVE_VERSION, last_day: state.day };
  const res = await cloudFetch('/rest/v1/games', { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error('games ' + res.status);
  const j = await res.json();
  const id = (Array.isArray(j) ? j[0] : j).id;
  cloudSetLink(uid, { id, rec: true });
  return id;
}
const cloudPost = (table, rows, conflict, keepalive) => cloudFetch(`/rest/v1/${table}${conflict ? '?on_conflict=' + conflict : ''}`, {
  method: 'POST', keepalive: !!keepalive,
  headers: { 'Content-Type': 'application/json', Prefer: (conflict ? 'resolution=merge-duplicates,' : '') + 'return=minimal' }, body: JSON.stringify(rows) });
// Envoie ce qui est en file. `final` : à la fermeture de la page (keepalive, au plus ~60 Ko par envoi). `force` : tout, sans attendre les lots.
async function cloudFlush(opt = {}) {
  if (cloud.sending || !cloudSignedIn()) return;
  cloud.sending = true;
  try {
    const Q = cloud.queue, links = cloudLinks();
    const part = (kind, table, conflict, enough) => {
      const ready = Q[kind].filter(x => links[x.uid] && links[x.uid].id);
      if (!ready.length || !(opt.force || opt.final || enough)) return null;
      let take = ready, size = 0;
      if (opt.final) { take = []; for (const x of ready) { size += cloudRowBytes(x.row) + 80; if (size > CLOUD.keepaliveBytes) break; take.push(x); } }
      return take.length ? { kind, table, conflict, take } : null;
    };
    const wEnough = Q.w.length >= CLOUD.weeklyBatch || Q.m.length > 0, eEnough = Q.e.length >= CLOUD.eventsBatch || opt.timer;
    if (!(Q.w.length || Q.m.length || Q.e.length)) return;
    if (!links[state.gameUid] || !links[state.gameUid].id) await cloudEnsureGame();
    const fresh = cloudLinks();
    for (const p of [part('w', 'weekly_stats', 'game_id,week', wEnough), part('m', 'monthly_stats', 'game_id,month,kind', wEnough), part('e', 'events', null, eEnough)]) {
      if (!p) continue;
      const rows = p.take.map(x => ({ game_id: fresh[x.uid].id, ...x.row }));
      let res;
      try { res = await cloudPost(p.table, rows, p.conflict, opt.final); } catch (e) { cloud.lastError = 'réseau'; return; }
      if (res.ok) { Q[p.kind] = Q[p.kind].filter(x => !p.take.includes(x)); cloud.sent += rows.length; cloud.lastSend = Date.now(); cloud.lastError = ''; }
      else if (res.status === 400 || res.status === 409 || res.status === 422) { Q[p.kind] = Q[p.kind].filter(x => !p.take.includes(x)); cloud.dropped += rows.length; cloud.lastError = 'refusé ' + res.status; } // lot refusé : on ne le renvoie pas sans fin
      else { cloud.lastError = 'erreur ' + res.status; return; } // 401, 5xx, 429 : on garde et on réessaie plus tard
    }
    // le jour de jeu de la partie, à titre indicatif
    const g = fresh[state.gameUid];
    if (g && g.id && cloud.lastSend && Date.now() - cloud.lastSend < 5000) cloudFetch('/rest/v1/games?id=eq.' + g.id, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ last_day: state.day, save_version: SAVE_VERSION, updated_at: new Date().toISOString() }) }).catch(() => {});
    cloudPersist();
  } catch (e) { cloud.lastError = 'réseau'; }
  finally { cloud.sending = false; }
}
const cloudKick = () => { if (typeof setTimeout === 'function') setTimeout(() => cloudFlush(), 0); };
// Mise en route : jeton lu au démarrage, minuterie des envois, envoi à la fermeture de la page
function cloudStart() {
  cloud.session = cloudRead(CLOUD.keys.session, null);
  const hashed = cloudReadHash();
  const q = cloudRead(CLOUD.keys.queue, null);
  if (q && cloud.session) cloud.queue = { w: q.w || [], m: q.m || [], e: q.e || [] }; else cloudWrite(CLOUD.keys.queue, null);
  if (typeof setInterval === 'function') {
    cloud.flushTimer = setInterval(() => { cloudFresh().then(() => cloudFlush({ timer: true })); }, CLOUD.eventsSeconds * 1000);
  }
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('pagehide', () => { cloudPersist(); cloudFlush({ final: true }); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { cloudPersist(); cloudFlush({ final: true }); } });
  }
  if (cloudSignedIn()) cloudOnGameLoaded();
  return hashed;
}
// Une partie vient d'être créée ou chargée : si on est connecté, elle a sa ligne `games` (case « Enregistrer » cochée par défaut)
function cloudOnGameLoaded() {
  cloud.lastMonth = null; // le prochain tick repart d'une base : pas de ligne mensuelle en double
  if (!cloudRecording()) return;
  if (!cloudLink(state.gameUid)) cloudSetLink(state.gameUid, { id: null, rec: true });
  cloudEnsureGame().catch(e => { cloud.lastError = 'réseau'; });
}
function cloudSetRecording(on) {
  if (!state.gameUid) return;
  cloudSetLink(state.gameUid, { rec: !!on });
  if (!on) for (const k of ['w', 'm', 'e']) cloud.queue[k] = cloud.queue[k].filter(x => x.uid !== state.gameUid); // décoché : ce qui attendait est jeté
  else cloudOnGameLoaded();
}

// ================= Sauvegardes compressées =================
async function cloudGzip(text) {
  const s = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
async function cloudGunzip(bytes) {
  const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return await new Response(s).text();
}
// S : la partie telle que saveSnap l'a prise (ui_cloud.js). Renvoie null si tout va bien, sinon le texte de l'erreur.
async function cloudSaveOnline(S) {
  try {
    if (!cloudRecording()) return 'Cette partie n’est pas gardée en ligne.';
    const L = cloudLink(S.meta.uid), gameId = L && L.id || (S.meta.uid === state.gameUid ? await cloudEnsureGame() : null); if (!gameId) return 'Cette partie n’est pas gardée en ligne.';
    const owner = cloud.session.uid, id = cloudNewId(), path = `${owner}/${gameId}/${id}.json.gz`;
    const gz = S.pack && typeof S.pack !== 'string' ? S.pack : await cloudGzip(S.json), M = S.meta;
    const up = await cloudFetch(`/storage/v1/object/${CLOUD.bucket}/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/gzip', 'x-upsert': 'false' }, body: gz });
    if (!up.ok) throw new Error('dépôt ' + up.status);
    const row = { id, game_id: gameId, kind: M.kind, label: M.name || `Partie du ${shortDate(M.day)}`, game_day: M.day, page_version: typeof VERSION !== 'undefined' ? String(VERSION) : null, save_version: SAVE_VERSION, path, bytes: gz.length };
    const res = await cloudFetch('/rest/v1/saves', { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(row) });
    if (!res.ok) throw new Error('ligne ' + res.status);
    return null;
  } catch (e) { cloud.lastError = 'sauvegarde'; return 'L’envoi en ligne a échoué (' + (e && e.message || 'réseau') + ').'; }
}
// Toutes les parties du joueur, sauf celles de la refonte (la sécurité par ligne de la base ne rend que les siennes), la plus récemment mise à jour d'abord
async function cloudListGames() {
  const res = await cloudFetch('/rest/v1/games?select=id,name,last_day,updated_at&name=not.like.Refonte*&order=updated_at.desc&limit=100');
  if (!res.ok) throw new Error('parties ' + res.status);
  return res.json();
}
// Toutes les sauvegardes du compte, la plus récente d'abord (la base plafonne une réponse à 1 000 lignes)
async function cloudAllSaves() {
  const res = await cloudFetch('/rest/v1/saves?select=id,game_id,kind,label,game_day,path,created_at&order=created_at.desc&limit=1000');
  if (!res.ok) throw new Error('sauvegardes ' + res.status);
  return res.json();
}
// Effacer une sauvegarde en ligne : sa ligne d'abord (elle quitte la liste), puis son fichier
async function cloudDeleteSave(row) {
  const res = await cloudFetch('/rest/v1/saves?id=eq.' + encodeURIComponent(row.id), { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
  if (!res.ok) throw new Error('effacer ' + res.status);
  await cloudFetch(`/storage/v1/object/${CLOUD.bucket}`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: [row.path] }) }).catch(() => {});
}
// Les sauvegardes d'une partie en ligne (par défaut : la partie ouverte)
async function cloudListSaves(gameId) {
  if (gameId === undefined) { const L = cloudLink(state.gameUid); gameId = L && L.id; }
  if (!gameId) return [];
  const res = await cloudFetch(`/rest/v1/saves?game_id=eq.${encodeURIComponent(gameId)}&select=id,kind,label,game_day,save_version,path,bytes,created_at&order=created_at.desc&limit=100`);
  if (!res.ok) throw new Error('liste ' + res.status);
  return res.json();
}
async function cloudLoadOnline(row) {
  const res = await cloudFetch(`/storage/v1/object/authenticated/${CLOUD.bucket}/${row.path}`);
  if (!res.ok) throw new Error('téléchargement ' + res.status);
  const s = JSON.parse(await cloudGunzip(new Uint8Array(await res.arrayBuffer())));
  const gameId = (row.path || '').split('/')[1];
  // Le lien identité → partie en ligne doit exister AVANT applyState : celui-ci appelle cloudOnGameLoaded, qui créerait sinon une nouvelle partie en ligne.
  // Une très vieille sauvegarde sans identité en reçoit une ici, pour que le lien puisse être posé.
  if (!s.gameUid && gameId) s.gameUid = cloudNewId();
  if (s.gameUid && gameId) cloudSetLink(s.gameUid, { id: gameId, rec: true });
  applyState(s); // migrations comprises ; rend à la partie son identité
  if (state.gameUid && gameId) cloudSetLink(state.gameUid, { id: gameId, rec: true });
  cloudOnGameLoaded();
}

// ================= Chemin de jeu : clics =================
// L'action, où l'on est, le jour de jeu. Jamais le contenu d'un champ de texte (ni l'adresse e-mail) ; les nombres saisis, oui.
const CLOUD_TEXT_INPUT = /^(text|email|search|password|tel|url)$/;
function cloudWhere() {
  const u = typeof ui !== 'undefined' ? ui : {}, b = u.bureau || null, port = b && u.portfolio && u.portfolio[b] || b, sec = b && u.secs ? u.secs[b] || (port && u.secs[port]) : null;
  const w = {};
  if (b) { w.b = b; if (sec) w.s = sec; const page = (u.subs && u.subs[port + '|' + sec]) || (u.pages && u.pages[b]); if (page) w.p = String(page).slice(0, 60); }
  if (u.project) w.pr = u.project; if (u.enterprise) w.en = u.enterprise; if (u.cellView) w.c = 1;
  return w;
}
function cloudClickData(e) {
  const t = e.target && e.target.closest ? e.target : null;
  if (!t) return null;
  if (t.closest('#savesDialog')) return null; // le volet « En ligne » ne s'enregistre pas lui-même
  const el = t.closest('[data-action],button,a,[data-slot-action],[data-speed],[data-layer],[id],input,select,label');
  if (!el) return null;
  const tag = el.tagName;
  if (tag === 'TEXTAREA' || (tag === 'INPUT' && CLOUD_TEXT_INPUT.test(el.type || 'text') && !el.dataset.action)) return null; // un champ de texte : rien
  const d = {}, set = el.dataset || {};
  for (const k in set) if (k !== 'action' && !/^(email|mail)/i.test(k)) d[k] = String(set[k]).slice(0, CLOUD.clickValueChars);
  const out = { w: cloudWhere() };
  if (set.action) out.a = set.action;
  if (Object.keys(d).length) out.d = d;
  if (!set.action) { if (el.id) out.id = el.id; else out.t = (el.textContent || '').trim().slice(0, 30); }
  return out;
}
// Une valeur changée dans un champ du jeu : un nombre ou le choix d'une liste, jamais un texte libre
function cloudChangeData(e) {
  const el = e.target;
  if (!el || !el.tagName || el.closest('#savesDialog')) return null;
  let v;
  if (el.tagName === 'SELECT') v = String(el.value).slice(0, CLOUD.clickValueChars);
  else if (el.tagName === 'INPUT' && (el.type === 'checkbox' || el.type === 'radio')) v = el.checked ? 1 : 0;
  else if (el.tagName === 'INPUT' && (el.type === 'number' || Object.keys(el.dataset || {}).length)) { const n = Number(String(el.value).replace(',', '.').trim()); if (el.value === '' || !Number.isFinite(n)) return null; v = n; }
  else return null;
  const set = el.dataset || {}, d = {};
  for (const k in set) d[k] = String(set[k]).slice(0, CLOUD.clickValueChars);
  return { w: cloudWhere(), change: true, v, id: el.id || undefined, d: Object.keys(d).length ? d : undefined };
}
function cloudListen() {
  document.addEventListener('click', e => { try { const x = cloudClickData(e); if (x) cloudEvent('clic', x); } catch (err) { /* rien */ } }, true);
  document.addEventListener('change', e => { try { const x = cloudChangeData(e); if (x) cloudEvent('clic', x); } catch (err) { /* rien */ } }, true);
}

// ================= Dire l'état en une ligne (volet « En ligne ») =================
function cloudStatusText() {
  if (!cloudSignedIn()) return 'Hors ligne : le jeu ne contacte pas la base.';
  const L = state.gameUid ? cloudLink(state.gameUid) : null, rec = !L || L.rec !== false;
  const parts = ['Connecté', rec ? (L && L.id ? 'partie enregistrée' : 'partie en cours d’enregistrement') : 'partie non enregistrée'];
  if (cloud.lastSend) { const s = Math.round((Date.now() - cloud.lastSend) / 1000); parts.push('dernier envoi : ' + (s < 60 ? 'à l’instant' : s < 3600 ? 'il y a ' + Math.round(s / 60) + ' min' : 'il y a ' + Math.round(s / 3600) + ' h')); }
  else parts.push('aucun envoi pour l’instant');
  parts.push(fmt(cloudQueueCount()) + ' ligne' + (cloudQueueCount() > 1 ? 's' : '') + ' en attente');
  if (cloud.lastError) parts.push('dernière erreur : ' + cloud.lastError);
  return parts.join(' · ');
}
