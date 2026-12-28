'use strict';
// Rasi – la fenêtre « Parties » : les sauvegardes d'ici (navigateur) et en ligne, dans une seule liste ; sauvegarde automatique de chaque trimestre.

// ================= Les sauvegardes d'ici =================
// Elles sont dans IndexedDB, compressées : une partie avancée ne tient plus dans localStorage (environ 5 millions de signes).
// Deux tables : `list` (ce que la liste montre) et `data` (la partie elle-même, sous le même identifiant).
const SAVES = { quarters: 4, games: 3 }; // sauvegardes de trimestre gardées par partie ; parties dont on garde les trimestres dans le navigateur
function savesDb(mode, use) {
  return new Promise((ok, no) => {
    const r = indexedDB.open('rasi-parties', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('list', { keyPath: 'id' }); r.result.createObjectStore('data'); };
    r.onerror = () => no(r.error);
    r.onsuccess = () => { const db = r.result, t = db.transaction(['list', 'data'], mode), q = use(t.objectStore('list'), t.objectStore('data'));
      t.oncomplete = () => { db.close(); ok(q && q.result); }; t.onerror = t.onabort = () => { db.close(); no(t.error); }; };
  });
}
const localSaves = () => savesDb('readonly', l => l.getAll()).catch(() => []);
const localDelete = id => savesDb('readwrite', (l, d) => { l.delete(id); d.delete(id); });
async function localLoad(id) {
  const t = await savesDb('readonly', (l, d) => d.get(id)); if (!t) throw new Error('vide');
  return typeof t === 'string' ? t : cloudGunzip(t);
}
// La partie telle qu'elle est à cet instant : le temps peut avancer pendant la compression et l'envoi
function saveSnap(kind, name) {
  return { json: saveJson(), meta: { id: cloudNewId(), uid: state.gameUid, kind, name: name || '', day: state.day, saved: Date.now(), treasury: Math.round(state.treasury), pop: Math.round(totalPopulation()) } };
}
const savePack = async json => typeof CompressionStream === 'undefined' ? json : cloudGzip(json);
async function localWrite(S) {
  try { S.pack = S.pack || await savePack(S.json); await savesDb('readwrite', (l, d) => { l.put(S.meta); d.put(S.pack, S.meta.id); }); return null; }
  catch (e) { console.warn('Sauvegarde', e); return 'Le navigateur n’a pas pu garder la partie : exportez-la en fichier.'; }
}
// ---------- Chaque trimestre ----------
// Au début de janvier, avril, juillet et octobre : ici, et en ligne si le joueur est connecté. Celle de janvier reste en ligne ; les autres se remplacent.
let quarterNote = null; // la dernière : { day, here, online } (vrai, faux, ou null si sans objet)
async function quarterSave() {
  const S = saveSnap(gameDate().getUTCMonth() === 0 ? 'annuelle' : 'automatique'), online = cloudRecording(), err = await localWrite(S);
  if (err) toast('Sauvegarde automatique impossible. ' + err);
  quarterNote = { day: S.meta.day, here: !err, online: null };
  if (!err) await localTidy(S.meta.uid);
  if (online) { quarterNote.online = !(await cloudSaveOnline(S)); if (quarterNote.online) await cloudTidy(S.meta.uid); }
}
async function localTidy(uid) { // les trimestres en trop de cette partie, puis ceux des parties les plus anciennes ; jamais une sauvegarde faite à la main
  const A = (await localSaves()).filter(x => x.kind !== 'manuelle').sort((a, b) => b.saved - a.saved), keep = [...new Set(A.map(x => x.uid))].slice(0, SAVES.games);
  const drop = [...A.filter(x => x.uid === uid).slice(SAVES.quarters), ...A.filter(x => !keep.includes(x.uid))];
  for (const x of drop) await localDelete(x.id).catch(() => {});
}
async function cloudTidy(uid) {
  const L = cloudLink(uid); if (!L || !L.id) return;
  try { const old = (await cloudListSaves(L.id)).filter(r => r.kind === 'automatique').slice(SAVES.quarters); for (const r of old) await cloudDeleteSave(r); } catch (e) { /* ce sera pour le trimestre prochain */ }
}
// Les parties gardées par les versions d'avant dans localStorage passent ici, une fois ; chacune n'est effacée là-bas qu'une fois copiée
async function savesMove() {
  let list = []; try { list = JSON.parse(localStorage.getItem('rasi-parties') || '[]'); if (localStorage.getItem(SAVE_KEY)) list.push({ id: 'old', name: 'Ancienne sauvegarde' }); } catch (e) { return; }
  for (const x of list) {
    const key = x.id === 'old' ? SAVE_KEY : 'rasi-partie-' + x.id;
    try {
      const json = localStorage.getItem(key); if (!json) continue; const s = JSON.parse(json);
      const meta = { id: x.id === 'auto' || x.id === 'old' ? cloudNewId() : x.id, uid: s.gameUid || 'ancienne', kind: x.id === 'auto' ? 'automatique' : 'manuelle', name: x.id === 'auto' ? '' : x.name || '', day: s.day || 0, saved: x.saved || 0, treasury: x.treasury ?? Math.round(s.treasury || 0), pop: x.pop ?? null };
      if (await localWrite({ json, meta })) return; localStorage.removeItem(key);
    } catch (e) { console.warn('Ancienne sauvegarde', x.id, e); return; }
  }
  try { localStorage.removeItem('rasi-parties'); } catch (e) { /* rien */ }
}

// ================= La fenêtre =================
const savesDlg = () => document.getElementById('savesDialog');
const SAVE_KINDS = { manuelle: 'à la main', automatique: 'trimestre', annuelle: '1er janvier', avant: 'avant la mise à jour' };
const savesView = { games: [], pick: null, online: '', busy: false, seq: 0 };
const cloudFmtDate = s => new Date(s).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
const openKey = () => { const L = state.gameUid ? cloudLink(state.gameUid) : null; return L && L.id || state.gameUid; };
// Une partie : ses sauvegardes d'ici et en ligne ; la même sauvegarde des deux côtés fait une seule ligne
async function savesRead() {
  const G = new Map(), links = cloudLinks(), of = k => { if (!G.has(k)) G.set(k, { key: k, last: 0, played: 0, saves: [] }); return G.get(k); };
  for (const x of await localSaves()) { const g = of((links[x.uid] || {}).id || x.uid); g.saves.push({ day: x.day, at: x.saved, kind: x.kind, name: x.name, here: x.id, online: null }); }
  if (updateBack) { try { const s = JSON.parse(updateBack); of((links[s.gameUid] || {}).id || s.gameUid).saves.push({ day: s.day, at: 0, kind: 'avant', name: '', here: 'avant', online: null }); } catch (e) { /* copie illisible : elle n'est pas montrée */ } }
  savesView.online = '';
  if (cloudSignedIn()) {
    try {
      const [games, rows] = await Promise.all([cloudListGames(), cloudAllSaves()]), known = new Map(games.map(g => [g.id, g]));
      for (const r of rows) {
        if (!known.has(r.game_id)) continue; const g = of(r.game_id), name = /^(Partie du |1er janvier )/.test(r.label || '') ? '' : r.label || '', at = Date.parse(r.created_at);
        const twin = g.saves.find(x => x.here && x.here !== 'avant' && !x.online && x.day === r.game_day && x.kind === r.kind && Math.abs(x.at - at) < 15 * 60e3);
        if (twin) twin.online = r; else g.saves.push({ day: r.game_day, at, kind: r.kind, name, here: null, online: r });
      }
      for (const g of G.values()) if (known.has(g.key)) g.played = Date.parse(known.get(g.key).updated_at) || 0;
    } catch (e) { savesView.online = 'La liste en ligne n’a pas pu être lue : seules les sauvegardes d’ici sont montrées.'; }
  }
  const now = openKey(); of(now);
  for (const g of G.values()) { g.saves.sort((a, b) => b.day - a.day || b.at - a.at); g.last = Math.max(0, ...g.saves.map(x => x.day)); g.played = Math.max(g.played, ...g.saves.map(x => x.at)); if (g.key === now) { g.open = true; g.last = state.day; } }
  return [...G.values()].sort((a, b) => !!b.open - !!a.open || b.played - a.played);
}
function savesHtml() {
  const V = savesView, g = V.games.find(x => x.key === V.pick) || V.games[0], on = cloudSignedIn(), L = state.gameUid ? cloudLink(state.gameUid) : null, rec = !L || L.rec !== false, Q = quarterNote;
  const where = x => x.here && x.online ? 'ici et en ligne' : x.here ? 'ici' : 'en ligne';
  let h = `<div class="sv-now"><div><b>${shortDate(state.day)}</b> <small>${fmtP(totalPopulation())} habitants, ${fmt(Math.round(state.treasury))} au Trésor</small></div>`
    + `<div><input id="saveName" type="text" maxlength="40" placeholder="Un nom, si vous voulez"> <button data-save="new" class="active"${V.busy ? ' disabled' : ''}>${V.busy ? 'Un instant…' : 'Sauvegarder'}</button></div></div>`
    + `<p class="sv-note">Le jeu sauvegarde seul au début de janvier, avril, juillet et octobre. ${Q ? `La dernière fois : ${shortDate(Q.day)}${Q.here ? ', ici' : ''}${Q.online ? `${Q.here ? ' et' : ','} en ligne` : ''}.${Q.online === false ? ' L’envoi en ligne a échoué.' : ''}` : ''}</p>`;
  h += '<div class="sv-two"><div class="sv-games"><h4>Vos parties</h4>' + V.games.map(x => `<button data-save="pick" data-k="${esc(x.key)}" class="${x === g ? 'sel' : ''}"><b>${shortDate(x.last)}</b><small>${x.open ? 'partie en cours' : x.played ? 'jouée le ' + new Date(x.played).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) : 'ancienne'}, ${x.saves.length ? `${fmt(x.saves.length)} sauvegarde${x.saves.length > 1 ? 's' : ''}` : 'aucune sauvegarde'}</small></button>`).join('') + '</div>';
  h += `<div class="sv-list"><h4>${g && g.open ? 'La partie en cours' : 'Ses sauvegardes'}</h4>` + (g && g.saves.length ? '<table class="grid"><tr><th>Date de jeu</th><th>Sauvegarde</th><th>Où</th><th>Faite le</th><th></th></tr>'
    + g.saves.map((x, i) => `<tr><td><b>${shortDate(x.day)}</b></td><td>${x.name ? esc(x.name) : SAVE_KINDS[x.kind] || esc(x.kind)}</td><td>${where(x)}</td><td>${x.at ? cloudFmtDate(x.at) : '—'}</td><td><button data-save="load" data-i="${i}">Charger</button>${x.here === 'avant' ? '' : ` <button data-save="del" data-i="${i}">Supprimer</button>`}</td></tr>`).join('') + '</table>'
    : '<p><small>Aucune sauvegarde pour l’instant.</small></p>') + '</div></div>';
  if (V.online) h += `<p class="sv-note warn">${V.online}</p>`;
  h += '<div class="sv-cloud">' + (on ? `<label title="${esc(cloudStatusText())}"><input type="checkbox" id="cloudRec" ${rec ? 'checked' : ''}> Garder aussi cette partie en ligne</label><button data-save="out">Se déconnecter</button>`
    : `<span>Pour retrouver vos parties sur un autre ordinateur :</span><span><input id="cloudEmail" type="email" autocomplete="off" placeholder="Votre adresse e-mail"> <button data-save="link">Recevoir un lien de connexion</button></span>`) + '</div>'
    + (cloud.authMsg && !on ? `<p class="sv-note">${esc(cloud.authMsg)}</p>` : '');
  return h;
}
function savesDraw() {
  const box = document.getElementById('savesBody'); if (!box || !savesDlg().open) return;
  const keep = ['saveName', 'cloudEmail'].map(id => [id, (document.getElementById(id) || {}).value]), L = box.querySelector('.sv-games'), top = L ? L.scrollTop : 0;
  box.innerHTML = savesHtml(); for (const [id, v] of keep) { const e = document.getElementById(id); if (e && v) e.value = v; } const M = box.querySelector('.sv-games'); if (M) M.scrollTop = top;
}
async function savesRefresh() { const n = ++savesView.seq, G = await savesRead(); if (n !== savesView.seq) return; savesView.games = G; if (!G.some(x => x.key === savesView.pick)) savesView.pick = null; savesDraw(); }
function openSaves() {
  const d = savesDlg(); if (!d) return;
  setSpeed(0); savesView.pick = null; if (!savesView.games.length) savesView.games = [{ key: openKey(), last: state.day, played: 0, saves: [], open: true }];
  if (!d.open) d.showModal(); savesDraw(); savesRefresh();
}
async function savesClick(e) {
  const b = e.target.closest('[data-save]'); if (!b) return;
  const act = b.dataset.save, V = savesView, g = V.games.find(x => x.key === V.pick) || V.games[0], x = g && g.saves[Number(b.dataset.i)];
  if (act === 'pick') { V.pick = b.dataset.k; savesDraw(); return; }
  if (act === 'out') { cloudSignOut(); cloud.authMsg = ''; savesRefresh(); return; }
  if (act === 'link') {
    const email = (document.getElementById('cloudEmail').value || '').trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { cloud.authMsg = 'Adresse e-mail invalide.'; savesDraw(); return; }
    b.disabled = true; const err = await localWrite(saveSnap('manuelle', 'avant la connexion')); // le lien peut ouvrir un autre onglet : la partie en cours est gardée d'abord
    try { if (err) throw new Error('garde'); await cloudSendLink(email); cloud.authMsg = 'Lien envoyé : ouvrez votre boîte e-mail et cliquez dessus. Votre partie est gardée ici.'; }
    catch (er) { cloud.authMsg = err || 'Le lien n’a pas pu être envoyé. Réessayez plus tard.'; }
    savesRefresh(); return;
  }
  if (act === 'new') {
    if (V.busy) return; const S = saveSnap('manuelle', (document.getElementById('saveName').value || '').trim()), online = cloudRecording(); V.busy = true; savesDraw();
    const err = await localWrite(S), er2 = online ? await cloudSaveOnline(S) : null; V.busy = false; const f = document.getElementById('saveName'); if (f) f.value = '';
    toast(err && (er2 || !online) ? err : `Partie sauvegardée ${err ? 'en ligne' : online && !er2 ? 'ici et en ligne' : 'ici'}.${er2 ? ' ' + er2 : ''}`); V.pick = null; savesRefresh(); return;
  }
  if (!x) return;
  if (act === 'del') {
    if (!confirm(`Supprimer la sauvegarde du ${shortDate(x.day)}${x.here && x.online ? ', ici et en ligne' : ''} ? C’est définitif.`)) return;
    b.disabled = true; try { if (x.online) await cloudDeleteSave(x.online); if (x.here) await localDelete(x.here); toast('Sauvegarde supprimée.'); } catch (er) { toast('La sauvegarde n’a pas pu être supprimée. Réessayez plus tard.'); }
    savesRefresh(); return;
  }
  if (act === 'load') {
    if (state.day > 0 && !confirm(`Charger la partie du ${shortDate(x.day)} ? La partie en cours (${shortDate(state.day)}) sera remplacée.`)) return;
    b.disabled = true;
    try { if (x.here === 'avant') updateShow(updateBack); else if (x.here) updateShow(await localLoad(x.here)); else { await cloudLoadOnline(x.online); savesDlg().close(); render(); resizeCanvas(); } toast('Partie chargée : ' + shortDate(state.day)); }
    catch (er) { console.error(er); toast(er && er.message === 'version' ? 'Cette sauvegarde vient d’une version plus récente du jeu.' : 'Cette sauvegarde ne se charge pas.'); savesRefresh(); }
  }
}
// Mise en place (appelée par setupUi) : boutons, écouteurs du chemin de jeu, jeton, lien de retour, anciennes sauvegardes
function setupCloud() {
  document.getElementById('parties').addEventListener('click', openSaves);
  document.getElementById('savesBody').addEventListener('click', savesClick);
  document.getElementById('savesBody').addEventListener('change', e => { if (e.target.id === 'cloudRec') { cloudSetRecording(e.target.checked); savesRefresh(); } });
  document.getElementById('savesClose').addEventListener('click', () => savesDlg().close());
  savesMove();
  cloudListen();
  const back = cloudStart();
  if (back === 'error') { cloud.authMsg = cloud.authMsg || 'Ce lien ne marche plus : demandez-en un autre.'; setTimeout(openSaves, 300); } // lien expiré ou refusé : la fenêtre dit quoi faire
  else if (back) { toast('Connecté'); setTimeout(openSaves, 300); }
}
