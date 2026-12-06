'use strict';
// Rasi – partie en ligne (lot BV4-1) : le volet « En ligne » (connexion par lien e-mail, sauvegardes en ligne, état en une ligne).

const cloudDlg = () => document.getElementById('cloudDialog');
function cloudPanelHtml() {
  let h = `<p id="cloudStatus"><b>${esc(cloudStatusText())}</b></p>`;
  if (!cloudSignedIn()) {
    h += '<p><small>Pensez à sauvegarder la partie avant d’ouvrir le lien reçu par e-mail : il peut ouvrir un nouvel onglet.</small></p>'
      + '<p><input id="cloudEmail" type="email" autocomplete="off" placeholder="Votre adresse e-mail"> <button id="cloudSendLink">Recevoir le lien de connexion</button></p>'
      + (cloud.authMsg ? `<p>${esc(cloud.authMsg)}</p>` : '');
    return h;
  }
  const L = state.gameUid ? cloudLink(state.gameUid) : null;
  h += `<p><label><input type="checkbox" id="cloudRec" ${!L || L.rec !== false ? 'checked' : ''}> Enregistrer cette partie</label></p>`
    + '<p><button id="cloudSave">Sauvegarder en ligne</button> <button id="cloudLoad">Charger en ligne</button> <button id="cloudOut">Se déconnecter</button></p>'
    + '<div id="cloudSaves"></div>';
  return h;
}
function cloudRefreshPanel() { const d = cloudDlg(); if (d && d.open) document.getElementById('cloudBody').innerHTML = cloudPanelHtml(); }
function openCloud() {
  let d = cloudDlg();
  if (!d) {
    d = document.createElement('dialog');
    d.id = 'cloudDialog';
    d.innerHTML = '<h3>Partie en ligne</h3><div id="cloudBody"></div><p><button id="cloudClose">Fermer</button></p>';
    document.body.appendChild(d);
    d.addEventListener('click', cloudPanelClick);
  }
  document.getElementById('cloudBody').innerHTML = cloudPanelHtml();
  if (!d.open) d.showModal();
}
const cloudFmtDate = s => new Date(s).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
// Le volet liste toutes les parties du joueur (la partie ouverte en tête) ; un clic sur une partie montre ses sauvegardes.
async function cloudShowSaves() {
  const box = document.getElementById('cloudSaves');
  if (!box) return;
  box.innerHTML = '<p><small>Chargement de la liste…</small></p>';
  let games, counts;
  try { [games, counts] = await Promise.all([cloudListGames(), cloudCountSaves()]); } catch (e) { box.innerHTML = '<p>La liste n’a pas pu être lue. Réessayez plus tard.</p>'; return; }
  const L = state.gameUid ? cloudLink(state.gameUid) : null, openId = L && L.id || null;
  const all = games.length;
  // Seules les parties qui ont une sauvegarde en ligne, plus la partie ouverte ; la plus avancée en tête
  games = games.filter(g => counts[g.id] || g.id === openId);
  games.forEach(g => { g.nSaves = counts[g.id] || 0; });
  games.sort((a, b) => (b.last_day || 0) - (a.last_day || 0));
  const hidden = all - games.length;
  const note = hidden ? `<p><small>${fmtP(hidden)} partie${hidden > 1 ? 's' : ''} sans sauvegarde en ligne ${hidden > 1 ? 'sont masquées' : 'est masquée'}.</small></p>` : '';
  if (!games.length) { box.innerHTML = '<p><small>Aucune sauvegarde en ligne sur ce compte.</small></p>' + note; return; }
  box.cloudGames = games;
  box.innerHTML = '<div class="cloudGames"><table class="grid"><tr><th>Partie</th><th>Sauvegardes</th><th>Mise à jour</th></tr>'
    + games.map((g, i) => `<tr data-cloud-game="${i}" class="clickable"><td>${g.last_day != null ? 'Partie arrivée au ' + esc(shortDate(g.last_day)) : esc(g.name || 'Partie')}${g.id === openId ? ' <b>(ouverte)</b>' : ''}</td><td>${g.nSaves}</td><td>${g.updated_at ? esc(cloudFmtDate(g.updated_at)) : '—'}</td></tr>`).join('')
    + '</table></div>' + note + '<div id="cloudGameSaves"><p><small>Cliquez sur une partie pour voir ses sauvegardes.</small></p></div>';
  if (openId) { const k = games.findIndex(g => g.id === openId); if (k >= 0) cloudShowGameSaves(k); }
}
async function cloudShowGameSaves(i) {
  const box = document.getElementById('cloudSaves'), out = document.getElementById('cloudGameSaves');
  if (!box || !out || !box.cloudGames || !box.cloudGames[i]) return;
  box.querySelectorAll('tr[data-cloud-game]').forEach(tr => tr.classList.toggle('sel', tr.dataset.cloudGame === String(i)));
  out.innerHTML = '<p><small>Chargement des sauvegardes…</small></p>';
  box.cloudSel = i;
  let list;
  try { list = await cloudListSaves(box.cloudGames[i].id); } catch (e) { if (box.cloudSel === i) out.innerHTML = '<p>La liste n’a pas pu être lue. Réessayez plus tard.</p>'; return; }
  if (box.cloudSel !== i) return; // un autre clic est passé entre-temps
  if (!list.length) { out.innerHTML = '<p><small>Aucune sauvegarde en ligne pour cette partie.</small></p>'; return; }
  out.innerHTML = '<div class="cloudGames"><table class="grid"><tr><th>Date de jeu</th><th>Type</th><th>Taille</th><th>Enregistrée le</th><th></th></tr>'
    + list.map((r, k) => `<tr><td>${esc(shortDate(r.game_day))}</td><td>${esc(r.kind)}</td><td>${fmt((r.bytes || 0) / 1024)} Ko</td><td>${esc(cloudFmtDate(r.created_at))}</td><td><button data-cloud-load="${k}">Charger</button></td></tr>`).join('') + '</table></div>';
  box.cloudList = list;
}
async function cloudPanelClick(e) {
  const gr = e.target.closest('tr[data-cloud-game]');
  if (gr) { cloudShowGameSaves(Number(gr.dataset.cloudGame)); return; }
  const b = e.target.closest('button, input');
  if (!b) return;
  if (b.id === 'cloudClose') { cloudDlg().close(); return; }
  if (b.id === 'cloudSendLink') {
    const email = (document.getElementById('cloudEmail').value || '').trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { cloud.authMsg = 'Adresse e-mail invalide.'; cloudRefreshPanel(); return; }
    b.disabled = true;
    try { await cloudSendLink(email); cloud.authMsg = 'Lien envoyé : ouvrez votre boîte e-mail et cliquez sur le lien.'; }
    catch (err) { cloud.authMsg = 'Le lien n’a pas pu être envoyé. Réessayez plus tard.'; }
    cloudRefreshPanel();
    return;
  }
  if (b.id === 'cloudRec') { cloudSetRecording(b.checked); cloudRefreshPanel(); return; }
  if (b.id === 'cloudOut') { cloudSignOut(); cloud.authMsg = ''; cloudRefreshPanel(); return; }
  if (b.id === 'cloudSave') {
    b.disabled = true;
    const err = await cloudSaveOnline('manuelle', `Partie du ${shortDate(state.day)}`);
    if (err) toast(err);
    cloudRefreshPanel(); cloudShowSaves();
    return;
  }
  if (b.id === 'cloudLoad') { cloudShowSaves(); return; }
  if (b.dataset.cloudLoad !== undefined) {
    const row = document.getElementById('cloudSaves').cloudList[Number(b.dataset.cloudLoad)];
    if (!row || !confirm('Remplacer la partie en cours par cette sauvegarde ?')) return;
    try { await cloudLoadOnline(row); toast('Partie chargée'); cloudDlg().close(); }
    catch (err) { toast(err && err.message === 'version' ? 'Sauvegarde d’une version plus récente du jeu' : 'Sauvegarde illisible ou introuvable'); }
  }
}
// Mise en place (appelée par setupUi) : bouton, écouteurs du chemin de jeu, jeton, lien de retour
function setupCloud() {
  document.getElementById('online')?.addEventListener('click', openCloud);
  cloudListen();
  const back = cloudStart();
  if (back === 'error') setTimeout(openCloud, 300); // lien expiré ou refusé : le volet dit quoi faire
  else if (back) { toast('Connecté'); setTimeout(openCloud, 300); }
}
