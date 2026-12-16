'use strict';
// Rasi – partie en ligne (lot BV4-1) : adresse, clé publique et cadences des envois vers Supabase.
// La clé « publishable » est publique par nature (la sécurité est dans la base, ligne par ligne) : jamais d'autre clé ici.

const CLOUD = {
  url: 'https://tyzsootteohorbdwpxtt.supabase.co',
  key: 'sb_publishable_MNrp3fqJKvm6SpnsUlBxaw_R5egrU5A',
  bucket: 'saves',
  weeklyBatch: 4,          // le registre hebdomadaire part toutes les 4 semaines de jeu (et à la fermeture de la page)
  eventsBatch: 50,         // les clics et choix partent tous les 50 événements…
  eventsSeconds: 30,       // … ou toutes les 30 secondes
  refreshMarginSeconds: 120, // le jeton est renouvelé 2 minutes avant son terme
  maxQueued: 6000,         // plafond des lignes en attente en mémoire (les plus anciens événements tombent d'abord)
  maxStoredChars: 600000,  // plafond de la file gardée dans le navigateur (au-delà, elle reste en mémoire seulement)
  keepaliveBytes: 60000,   // un envoi à la fermeture de la page ne dépasse pas ~64 Ko
  clickValueChars: 40,     // longueur maximale d'une valeur data-* notée dans un clic
  keys: { session: 'rasi-refonte-cloud-session', games: 'rasi-refonte-cloud-games', queue: 'rasi-refonte-cloud-queue' }, // hors de la sauvegarde
};
