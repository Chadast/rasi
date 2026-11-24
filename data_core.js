'use strict';
// Rasi – données de base : constantes de temps (semaines, marche) et départ de 1860 (date, stock de départ).

// data.js – valeurs et définitions du prototype Rasi.
// Aucune logique ici : seulement des constantes lues par sim.js.

// ---------- Étalon et temps ----------
const WEEKS_PER_MONTH = 4.33;
const WEEKS_PER_YEAR = 52;
const WALK_KM_PER_DAY = 30;

// ---------- Départ (1860) ----------
const START = {
  year: 1860,
  colonists: 800,
  treasury: 200000,
  taxRate: 0.10, // impôt simple sur les revenus (cahier des charges §8.1)
};

// Ce que le premier navire a débarqué avec les colons (au port)
const START_STOCK = { food: 300, tools: 30, sawnWood: 100 }; // 300 sacs (30 t) de vivres ; 100 t de planches (sans elles, les premiers chantiers calaient)

// Pas d'intrants, pas de production : après 2 semaines sans intrants, les ouvriers d'un atelier passent au chômage technique
const TECH_IDLE_WEEKS = 2;
