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
async function cloudShowSaves() {
  const box = document.getElementById('cloudSaves');
  if (!box) return;
  box.innerHTML = '<p><small>Chargement de la liste…</small></p>';
  let list;
  try { list = await cloudListSaves(); } catch (e) { box.innerHTML = '<p>La liste n’a pas pu être lue. Réessayez plus tard.</p>'; return; }
  if (!list.length) { box.innerHTML = '<p><small>Aucune sauvegarde en ligne pour cette partie.</small></p>'; return; }
  box.innerHTML = '<table class="grid"><tr><th>Date de jeu</th><th>Type</th><th>Taille</th><th>Enregistrée le</th><th></th></tr>'
    + list.map((r, i) => `<tr><td>${esc(shortDate(r.game_day))}</td><td>${esc(r.kind)}</td><td>${fmt((r.bytes || 0) / 1024)} Ko</td><td>${esc(cloudFmtDate(r.created_at))}</td><td><button data-cloud-load="${i}">Charger</button></td></tr>`).join('') + '</table>';
  box.cloudList = list;
}
async function cloudPanelClick(e) {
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
