// Hook PostToolUse (Bash, PowerShell) : après un git push réussi, rappelle à Claude
// la règle de l'auteur (ligne du bilan, notification). Sans effet sur tout le reste.
let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', d => { raw += d; });
process.stdin.on('end', () => {
  let input;
  try { input = JSON.parse(raw); } catch { return; }
  const cmd = String((input.tool_input && input.tool_input.command) || '');
  if (!/\bgit\b[^\n|;&]*\bpush\b/.test(cmd)) return;
  const texts = v => typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(texts) : [];
  const out = texts(input.tool_response).join('\n');
  if (/\[rejected\]|fatal:|error: failed to push/.test(out)) return;
  const m = out.match(/([0-9a-f]{7,})\.\.([0-9a-f]{7,})\s+(\S+)\s+->\s+(\S+)/);
  if (!m && !/\[new branch\]/.test(out)) return;
  const range = m ? `${m[1]}..${m[2]} (${m[3]} -> ${m[4]})` : 'nouvelle branche';
  const msg = `Mise à jour poussée : ${range}. Règle de l'auteur (CLAUDE.md, « Bilan et notification ») : ` +
    `1) le commit poussé doit avoir sa ligne en tête du journal de docs/BILAN_MAJ.md ; si elle manque, ajoute-la, commite et pousse (ce push-là ne demande pas de nouvelle notification) ; ` +
    `2) envoie maintenant une notification à l'auteur avec l'outil PushNotification : ce qui change pour le joueur, en français, une ligne de moins de 200 signes. ` +
    `Un push qui ne fait qu'ajouter la ligne du bilan ne demande pas de notification.`;
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: msg } }));
});
