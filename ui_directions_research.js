'use strict';
// Rasi – interface : pages de direction, bancs de poisson, recherche (timbres, programmes, échelles), thèmes de séries.


// ================= Ministères en secrétariats =================
// Chaque ministère est un classeur : des intercalaires sur le bord gauche, une page complète par secrétariat.
// Une page assemble des éléments existants : sections des vues (par leur titre, « bureau:titre » pour une autre vue),
// '@kpis' (en-tête de la vue), '@dossiers', '@totals' (OPEX et CAPEX), '@opex', '@capex', '@reforms', ou une fonction '@fn:nom'.
// Rien n'est perdu : une section de la vue qui n'est rangée nulle part va au Secrétariat général.
// Les pages d'une direction qui gère des sites : sites, projets, recherche, statistiques (et la prospection pour les mines)
const directionOf = k => { const [m, id] = k.split(':'); return (DIRECTIONS[m] || []).find(x => x.id === id); };
// Les pages d'une direction (lot R11) : écrites dans MINISTRIES (data_institutions_publiques.js), jamais découpées ici
const dirPages = entry => entry[1];
// ---------- Un dessin par stade (24 décembre 2026) : la même direction artistique que les timbres des bâtiments (STAMP_MOTIFS, ui_catalog_projects.js) ----------
const TECH_MOTIFS = {
  sprout: '<path d="M12 21v-9M12 12c-1-4-4-5-7-5 0 4 3 6 7 5zM12 14c1-4 4-5 7-5 0 4-3 6-7 5M6 21h12"/>',
  plough: '<path d="M2 16h9l5 3M11 16l4-9 6-2M4 16a2 2 0 100 4 2 2 0 000-4M16 19l5 1"/>',
  fields: '<path d="M3 5h18v14H3zM12 5v14M5 9h5M5 12h5M5 15h5"/>',
  harrow: '<path d="M4 7h16M4 12h16M6 7v10M10 7v10M14 7v10M18 7v10M12 7V3"/>',
  heap: '<path d="M2 20c3-8 6-11 10-11s7 3 10 11zM17 3v9M15 3v3h4V3"/>',
  flail: '<path d="M5 21L15 5l6 4M3 20h12M6 17l-3-1M9 18l-1-3"/>',
  ditches: '<path d="M2 8c3-2 5 2 8 0s5 2 8 0 3-1 4-1M2 13c3-2 5 2 8 0s5 2 8 0 3-1 4-1M2 18c3-2 5 2 8 0s5 2 8 0 3-1 4-1"/>',
  calendar: '<path d="M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M8 14h2M14 14h2M8 18h2"/>',
  grass: '<path d="M3 20h18M6 20c0-5-1-8-3-10M6 20c0-6 1-10 3-12M12 20c0-6-1-9-2-11M12 20c0-7 2-11 4-13M18 20c0-4 1-6 3-8"/>',
  well: '<path d="M5 13h14v8H5zM5 17h14M7 13V6M17 13V6M4 6l8-4 8 4M12 6v5M10 11h4"/>',
  care: '<path d="M12 20C5 15 3 12 3 8.500a4.5 4.5 0 019-1 4.5 4.5 0 019 1C21 12 19 15 12 20zM12 9v6M9 12h6"/>',
  fence: '<path d="M5 6v15M12 6v15M19 6v15M2 10h20M2 15h20M5 6l1-2M12 6l1-2M19 6l1-2"/>',
  bull: '<path d="M7 9h10v6c0 4-3 6-5 6s-5-2-5-6zM7 9C3 9 3 5 4 3M17 9c4 0 4-4 3-6M10 17h4M10 12v.5M14 12v.5"/>',
  syringe: '<path d="M4 20l4-4M7 13l4 4 8-8-4-4zM14 4l6 6M17 7l3-3M10 13l2 2"/>',
  hay: '<path d="M4 21c0-9 3-15 8-15s8 6 8 15zM12 6V2M8 12l3 2M13 11l3 2M8 17l3 1M14 17l3 1"/>',
  pens: '<path d="M3 4h18v16H3zM12 4v16M3 12h18"/><circle cx="7.5" cy="8" r="1.3"/><circle cx="16.5" cy="8" r="1.3"/><circle cx="7.5" cy="16" r="1.3"/><circle cx="16.5" cy="16" r="1.3"/>',
  gate: '<path d="M4 21V5M20 21V5M3 5h18M4 12h16M4 17h16M4 17l16-5M12 5v3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2M12 3v1M21 12h-1M12 21v-1M3 12h1"/>',
  shed: '<path d="M2 10l10-6 10 6M4 9v12M20 9v12M9 21v-7h6v7"/>',
  pail: '<path d="M5 9h14l-2 12H7zM5 9c0-8 14-8 14 0M8 14h8"/>',
  sack: '<path d="M8 6c-4 4-5 14-2 15h12c3-1 2-11-2-15M8 6h8M9 3l1 3M15 3l-1 3M10 13h4M12 11v4"/>',
  can: '<path d="M9 3h6v3l3 4v11H6V10l3-4zM6 13h12M6 18h12"/>',
  paving: '<path d="M3 6h18v13H3zM3 10h18M3 15h18M10 6v4M16 6v4M7 10v5M13 10v5M19 10v5M10 15v4M16 15v4"/>',
  hoist: '<path d="M3 3h18M12 3v3"/><circle cx="12" cy="8.5" r="2.5"/><path d="M12 11v5M12 16c3 0 3 4 0 4-2 0-2.5-1-2.5-2"/>',
  bowl: '<path d="M3 11h18c0 6-4 9-9 9s-9-3-9-9zM8 7c0-2 2-2 2-4M13 7c0-2 2-2 2-4"/>',
  lens: '<circle cx="10" cy="10" r="6.5"/><path d="M15 15l6 6M7 10h6"/>',
  line: '<path d="M2 18h20M4 18v-5h4v5M10 18v-5h4v5M16 18v-5h4v5M4 9h15M16 6l3 3-3 3"/>',
  salt: '<path d="M7 8h10l1 13H6zM9 8V4h6v4M10 12h1M13 14h1M10 17h1"/>',
  works: '<path d="M3 21V11l5 3v-3l5 3v-3l5 3V4h3v17zM7 18h2M12 18h2"/>',
  kettle: '<path d="M4 9h16v5c0 4-3 6-8 6s-8-2-8-6zM2 9h20M8 22l1-2M16 22l-1-2M9 6c0-2 1-2 1-4M14 6c0-2 1-2 1-4"/>',
  basin: '<path d="M3 9h18v10H3zM3 13c2-1.5 4 1.5 6 0s4 1.5 6 0 4 1.5 6 0M7 9V5h4"/>',
  mould: '<path d="M3 8h18v9H3zM6 11h5v3H6zM13 11h5v3h-5z"/>',
  flask: '<path d="M10 3h4M10.5 3v6L5 19c-1 2 0 2.5 1 2.500h12c1 0 2-.5 1-2.500L13.5 9V3M8 15h8"/>',
  press: '<path d="M4 21h16M6 21V4M18 21V4M4 4h16M12 4v8M8 12h8M7 17h10v4M9 7l6 2"/>',
  vault: '<path d="M3 21V12a9 9 0 0118 0v9zM7 21v-8a5 5 0 0110 0v8M7 17h10"/>',
  crank: '<circle cx="10" cy="11" r="6"/><circle cx="10" cy="11" r="1.5"/><path d="M11 11h8V6h2M6 21l2-4M14 21l-2-4"/>',
  net: '<path d="M3 5c6 3 12 3 18 0M4 9c5 3 11 3 16 0M6 13c4 3 8 3 12 0M3 5l9 16 9-16M9 6.500l3 14.5 3-14.5"/>',
  people: '<circle cx="8" cy="7" r="2.5"/><circle cx="16" cy="7" r="2.5"/><path d="M3 20c0-9 10-9 10 0M11 14c1-5 10-4 10 6"/>',
  seine: '<path d="M3 4v14M21 4v14M3 6c6 9 12 9 18 0M3 11c6 8 12 8 18 0M8 10l2 6M16 10l-2 6M2 21h20"/>',
  rowboat: '<path d="M2 12h20c-1 4-4 6-10 6S3 16 2 12zM7 12L4 21M12 12v9M17 12l3 9M8 8v4M12 8v4M16 8v4"/>',
  basket: '<path d="M4 11h16l-2 10H6zM4 11c2-8 14-8 16 0M7 15h10M9 11l1 10M15 11l-1 10"/>',
  fleet: '<path d="M2 14h9l-2 3H4zM6.5 14V6l3.5 6h-3.500M12 19h10l-2 3h-6zM17 19v-9l4 7h-4"/>',
  billhook: '<path d="M5 21l8-9M12 13c-3-6 1-10 6-9-2 1-2 3-1 5-1 2-3 4-5 4z"/>',
  acorn: '<path d="M6 10c0-4 12-4 12 0zM7 10c0 6 3 9 5 11 2-2 5-5 5-11M12 7V3"/>',
  potplant: '<path d="M7 14h10l-1.5 7h-7zM12 14V6M12 9C9 9 8 6 8 4c3 0 4 2 4 5zM12 11c3 0 4-3 4-5-3 0-4 2-4 5z"/>',
  notebook: '<path d="M6 3h13v18H6zM9 3v18M12 8h4M12 12h4M12 16h2M4 7h3M4 12h3M4 17h3"/>',
  tallTree: '<path d="M12 22V9M12 2c3 2 4 5 3 8h-6c-1-3 0-6 3-8zM5 22v-7M5 9c2 2 2 4 1.5 6h-3C3 13 3 11 5 9zM19 22v-7M19 9c2 2 2 4 1.5 6h-3C17 13 17 11 19 9z"/>',
  rows: '<path d="M5 20v-5M5 15c-2 0-2-3 0-5 2 2 2 5 0 5zM12 20v-5M12 15c-2 0-2-3 0-5 2 2 2 5 0 5zM19 20v-5M19 15c-2 0-2-3 0-5 2 2 2 5 0 5zM2 20h20M2 5h20"/>',
  map: '<path d="M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16"/>',
  axe: '<path d="M6 21L15 5M12 4c4-2 8 1 8 6-3 0-6-1-9-2z"/>',
  yoke: '<path d="M2 8c3-3 6-3 10 0 4-3 7-3 10 0M5 8v6a2.5 2.5 0 005 0V8M14 8v6a2.5 2.5 0 005 0V8M12 8v13"/>',
  crosscut: '<path d="M3 10c5-3 13-3 18 0v5l-2-2-2 2-2-2-2 2-2-2-2 2-2-2-2 2-2-2-2 2zM3 10V5M21 10V5"/>',
  twoAxes: '<path d="M5 21L17 7M19 21L7 7M15 4c4 0 6 3 5 6-2 0-4-1-6-3M9 4C5 4 3 7 4 10c2 0 4-1 6-3"/>',
  winch: '<path d="M4 21l3-13M20 21l-3-13M6 11h12M6 15h12M18 13h4v-4M9 11v4M12 11v4M15 11v4M2 21h20"/>',
  slide: '<path d="M2 5l20 14M2 9l18 13M6 8l-2 2.500M11 11.500L9 14M16 15l-2 2.5"/><circle cx="13" cy="8" r="2.5"/>',
  railcar: '<path d="M4 6h16l-2 9H6zM2 21h20"/><circle cx="8" cy="18" r="2"/><circle cx="16" cy="18" r="2"/>',
  logcut: '<circle cx="12" cy="12" r="9"/><path d="M8 4v16M12 3v18M16 4v16"/>',
  trestle: '<path d="M2 9h20v4H2zM6 13l-3 8M6 13l3 8M18 13l-3 8M18 13l3 8M12 3v6"/>',
  grind: '<circle cx="12" cy="10" r="7"/><circle cx="12" cy="10" r="1.5"/><path d="M5 21l4-6M19 21l-4-6M19 6l3-3"/>',
  ruler: '<path d="M3 16L16 3l5 5L8 21zM7 12l2 2M10 9l3 3M13 6l2 2"/>',
  logs: '<circle cx="7" cy="17" r="4"/><circle cx="17" cy="17" r="4"/><circle cx="12" cy="8.5" r="4"/><circle cx="7" cy="17" r="1"/><circle cx="17" cy="17" r="1"/><circle cx="12" cy="8.5" r="1"/>',
  frameSaw: '<path d="M5 3h14v18H5zM12 3v18M12 6l2 1.500L12 9l2 1.500L12 12l2 1.500L12 15l2 1.500L12 18"/>',
  stack: '<path d="M3 7h18M3 11h18M3 15h18M3 19h18M6 7v2M12 9v2M18 7v2M6 13v2M12 15v2M18 13v2M2 4l10-2 10 2"/>',
  mound: '<path d="M2 20c2-9 6-13 10-13s8 4 10 13zM12 7c-1-2 1-2 0-5M8 13h1M14 12h1M11 16h1"/>',
  vent: '<path d="M4 21V10h16v11zM4 10l8-6 8 6M8 14h3v3H8zM14 14h2M14 17h2"/>',
  bigKiln: '<path d="M5 21V8c0-7 14-7 14 0v13zM9 21v-6h6v6M8 9h8M12 3V1"/>',
  battery: '<path d="M2 21v-8a3 3 0 016 0v8M9 21v-8a3 3 0 016 0v8M16 21v-8a3 3 0 016 0v8M2 21h20M5 7V4M12 7V4M19 7V4"/>',
  sieve: '<path d="M3 6h18l-3 7H6zM6 9h12M9 6l1 7M15 6l-1 7M8 17v1M12 16v1M16 17v1M10 20v1M14 20v1"/>',
  drum: '<path d="M4 8h16v10H4zM4 8a8 3 0 0116 0M4 18a8 3 0 0016 0M8 8v11M16 8v11"/>',
  retort: '<circle cx="8" cy="13" r="5"/><path d="M11 9c4-4 7-3 10 3v3M4 21h8M6 18l-1 3M10 18l1 3"/>',
  keg: '<path d="M6 8h11v13H6zM6 12h11M6 17h11M12 8c0-4 5-1 5-5M19 2l1 1M16 1h.5"/>',
  steps: '<path d="M2 20h20M3 20v-4h5v-4h5V8h5V4h4"/>',
  crowbar: '<path d="M4 20L17 7c2-2 1-4-1-4M4 20l3 1M12 20l4-6 5 6z"/>',
  drill: '<path d="M12 21V8M10 8h4M8 5h8v3H8zM12 5V2M9 21h6M10 12l4 2M10 16l4 2"/>',
  crane: '<path d="M5 21V8L19 4M5 14l14-10M3 21h7M19 4v9M17 13h4v4h-4z"/>',
  auger: '<path d="M7 3h10M12 3v18M12 9c4 0 4 3 0 3s-4 3 0 3 4 3 0 3-3 2 0 3"/>',
  shovel: '<path d="M12 2v11M9 2h6M7 13h10v3c0 3-3 5-5 6-2-1-5-3-5-6z"/>',
  barrow: '<path d="M2 8h4l3 7h8l3-7H6M12 15v5"/><circle cx="18" cy="19" r="2.5"/>',
  mill: '<circle cx="12" cy="13" r="6"/><path d="M12 13L22 4M12 7v12M6 13h12M4 21h16M20 6v5"/>',
  bench: '<path d="M2 11h20M4 11v10M20 11v10M7 6h7v5H7zM17 5v6"/>',
  timbering: '<path d="M4 21V5M20 21V5M2 5h20M4 9l4-4M20 9l-4-4M9 21v-7h6v7"/>',
  shaft: '<path d="M7 21L11 5M17 21L13 5M9 13h6M4 21h16"/><circle cx="12" cy="4" r="2"/><path d="M12 6v11"/>',
  pump: '<path d="M8 21V8h5v13M5 21h11M13 11h5v3M10.5 8V4M10.5 4L20 2M18 17v2"/>',
  lamp: '<path d="M8 8h8l1 11H7zM9 8c0-3 6-3 6 0M12 5V2M12 11c2 2 1 5 0 5s-2-3 0-5M6 21h12"/>',
  pillars: '<path d="M2 5h20M2 20h20M5 5v15M9 5v15M15 5v15M19 5v15"/>',
  ingot: '<path d="M7 9h10l4 9H3zM7 9l2-3h10l-2 3M19 6l3 8-1 4"/>',
  bellows: '<path d="M3 6l12 6-12 6zM3 10h7M3 14h7M15 12h6M15 10v4"/>',
  tilt: '<path d="M2 9l17 2M19 7h3v9h-3zM9 10v11M6 21h6M16 21h7M17 18h5v3"/><circle cx="9" cy="10" r="1"/>',
  hotAir: '<path d="M3 21V11h8v10M7 11V7h13M17 4l3 3-3 3M5 15c1-1 2 1 3 0M14 14c2-2 3 2 5 0M14 18c2-2 3 2 5 0"/>',
  ladle: '<path d="M4 11h11v3c0 4-3 6-5.5 6S4 18 4 14zM15 12l7-7M7 7c0-2 1-2 1-4M11 7c0-2 1-2 1-4"/>',
  anvil: '<path d="M3 8h18c-1 4-4 5-7 5v4h3v3H7v-3h3v-4C6 13 4 11 3 8zM8 4h6v2H8z"/>',
  scrap: '<path d="M8 4l4-2 3 5M15 7l-3 .5M20 12l2 4-4 4h-4M16 18l-2 2 2 2M4 12l-2 4 3 4h4M2.5 12L4 12l1 2"/>',
  quench: '<path d="M3 13h18v8H3zM3 16c3-1.5 5 1.5 9 0s6 1.5 9 0M12 16V3l3 2v11"/>',
  gear: '<circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="1.5"/><path d="M12 6.500V3M12 21v-3.500M6.5 12H3M21 12h-3.500M8 8L5.5 5.500M18.5 18.500L16 16M16 8l2.5-2.500M5.5 18.500L8 16"/>',
  nut: '<circle cx="8" cy="15" r="4"/><circle cx="16" cy="15" r="4"/><circle cx="12" cy="8" r="4"/><path d="M12 4V2M8 11V9M16 11V9"/>',
  tanks: '<path d="M2 7h6v13H2zM9 9h6v11H9zM16 11h6v9h-6zM8 10h1M15 12h1M2 12h6M9 14h6M16 16h6"/>',
};
const TECH_ART = {
  seeds: 'sprout', plough: 'plough', fallow: 'fields', farmTools: 'harrow', manure: 'heap', varieties: 'wheat', threshing: 'flail', smallHydraulics: 'ditches', farmBlocks: 'calendar',
  herdPasture: 'grass', herdWater: 'well', herdCare: 'care', herdRotation: 'fence', herdBreeding: 'bull', herdVaccine: 'syringe', herdReserves: 'hay', herdLots: 'pens', herdRanching: 'gate',
  milkRoutine: 'clock', milkShelters: 'shed', milkClean: 'pail', milkSupplements: 'sack', milkSelect: 'cow', milkRations: 'scales', milkDairy: 'can', milkCross: 'bull', milkHerd: 'calendar',
  meatYard: 'paving', meatKnives: 'cleaver', meatHoists: 'hoist', meatOffal: 'bowl', meatPen: 'fence', meatInspect: 'lens', meatLine: 'line', meatSalt: 'salt', meatOrganized: 'works',
  dairyClean: 'kettle', dairyCool: 'basin', dairyChurn: 'churn', dairyMoulds: 'mould', dairyRennet: 'flask', dairyPress: 'press', dairyCellar: 'vault', dairySkim: 'crank', dairyPlant: 'works',
  saltPans: 'basin', saltClay: 'paving', saltBasins: 'tanks', saltGates: 'ditches', saltRakes: 'barrow', saltPumps: 'mill', saltSeason: 'calendar', saltRails: 'railcar', saltPlan: 'salt',
  cureRacks: 'stack', cureSalt: 'salt', cureSmoke: 'furnace', cureCut: 'cleaver', cureSort: 'basket', cureVinegar: 'flask', cureKilns: 'bigKiln', cureOil: 'can', curePlant: 'works',
  cotSeed: 'sprout', cotGin: 'crank', cotRows: 'rows', cotManure: 'heap', cotOx: 'plough', cotPress: 'press', cotVar: 'wheat', cotPest: 'flame', cotEstate: 'calendar',
  weavWarp: 'stack', weavWheel: 'crank', weavFly: 'slide', weavShed: 'shed', weavJenny: 'gear', weavMill: 'mill', weavCard: 'gear', weavBleach: 'basin', weavMillPlan: 'works',
  cutLay: 'stack', cutPattern: 'ruler', cutBench: 'bench', cutTeams: 'people', cutShop: 'shed', cutSew: 'crank', cutBand: 'saw', cutSizes: 'ruler', cutPlan: 'works',
  fineDraw: 'notebook', fineTools: 'bench', fineDye: 'flask', fineLeather: 'cleaver', fineSchool: 'people', fineSew: 'crank', fineSeason: 'calendar', fineHouse: 'lens', fineName: 'works',
  tanSort: 'basket', tanKnives: 'cleaver', tanPits: 'tanks', tanLime: 'basin', tanDry: 'shed', tanDrum: 'drum', tanSplit: 'saw', tanExtract: 'flask', tanPlan: 'works',
  potClay: 'basin', potWheel: 'crank', potKiln: 'furnace', potGlaze: 'flask', potDry: 'shed', potMill: 'mill', potPress: 'press', potPack: 'basket', potPlan: 'works',
  limeSort: 'rocks', limeDraw: 'furnace', limePits: 'tanks', limeWater: 'basin', limeCement: 'flask', limeLift: 'hoist', limeBattery: 'battery', limeSacks: 'sack', limePlan: 'works',
  cemDose: 'scales', cemMill: 'mill', cemKiln: 'bigKiln', cemTest: 'lens', cemPaste: 'drum', cemRooms: 'battery', cemSteam: 'gear', cemSacks: 'sack', cemPlan: 'works',
  furnDry: 'stack', furnTools: 'bench', furnJoint: 'ruler', furnLathe: 'crank', furnShop: 'shed', furnSaw: 'saw', furnSet: 'notebook', furnSteam: 'gear', furnPlan: 'works',
  appSheet: 'anvil', appCast: 'ladle', appDies: 'mould', appShop: 'bench', appPress: 'press', appParts: 'nut', appSteam: 'gear', appEnamel: 'furnace', appPlan: 'line',
  cottonNets: 'net', fishCrews: 'people', sailCanoe: 'boat', fishPro: 'fish', beachSeine: 'seine', seaCanoes: 'rowboat', freshFish: 'basket', fishCalendar: 'calendar', fishFleet: 'fleet',
  forestCare: 'billhook', seedTrees: 'acorn', forestNursery: 'potplant', silviculture: 'tree', forestInventory: 'notebook', fastTrees: 'tallTree', fireBreaks: 'flame', lineRegen: 'rows', forestPlan: 'map',
  axes: 'axe', oxSkidding: 'yoke', crosscutSaw: 'crosscut', skidTracks: 'road', fellingTools: 'twoAxes', logWinches: 'winch', timberSlides: 'slide', fellingCrews: 'people', lightRail: 'railcar',
  temperedSaws: 'saw', cuttingPlan: 'logcut', sawTrestles: 'trestle', sawSharpening: 'grind', fixedSizes: 'ruler', logHandling: 'logs', frameSaw: 'frameSaw', airDrying: 'stack', sawShop: 'works',
  coveredKilns: 'mound', brickKilns: 'furnace', driedWood: 'stack', kilnControl: 'vent', bigKilns: 'bigKiln', kilnBattery: 'battery', charFines: 'sieve', metalKilns: 'drum', retorts: 'retort',
  blasting: 'keg', winches: 'winch', quarryBenches: 'steps', steelBars: 'crowbar', quarryRails: 'railcar', hammerDrilling: 'drill', quarryCranes: 'crane', measuredBlasting: 'scales', quarryPlan: 'map',
  clayAuger: 'auger', clayShovels: 'shovel', clayDrainage: 'ditches', clayBarrows: 'barrow', clayBenches: 'steps', clayWeathering: 'shed', clayRails: 'railcar', clayMill: 'mill', clayPlan: 'map',
  moulds: 'mould', continuousKiln: 'battery', coveredDrying: 'shed', tableMoulding: 'bench', pugMill: 'mill', kilnSetting: 'furnace', brickPress: 'press', openDryers: 'stack', brickSorting: 'bricks', brickFlow: 'line',
  mineWorks: 'people', mineTimbering: 'timbering', mineShafts: 'shaft', oreSorting: 'rocks', mineDrilling: 'drill', mineRails: 'railcar', mineDrainage: 'pump', mineAir: 'lamp', minePlan: 'map',
  coalBenches: 'pillars', coalTimber: 'timbering', coalShaft: 'shaft', coalSorting: 'sieve', coalPowder: 'keg', coalRails: 'railcar', coalPumps: 'pump', coalAir: 'lamp', coalPlan: 'map',
  bloomIron: 'ingot', bellows: 'bellows', roasting: 'flame', tallShaft: 'furnace', mannerBlast: 'mill', brickShaft: 'bricks', tiltHammer: 'tilt', richSlag: 'rocks', hotBlast: 'hotAir', foundryPlan: 'scales',
  forgeCast: 'ladle', dies: 'anvil', scrap: 'scrap', tempering: 'quench', tiltForge: 'tilt', standardPatterns: 'ruler', footGrinding: 'grind', toolShop: 'works', toolSeries: 'line',
  palmHarvest: 'billhook', palmCare: 'palm', palmSelect: 'nut', palmNursery: 'potplant', palmPlantation: 'rows', palmAgronomy: 'notebook', palmMech: 'gear', palmIntensive: 'heap', palmAgro: 'works',
  screwPress: 'press', clarifying: 'drop', millPrep: 'kettle', millPress: 'gear', fruitStripper: 'mill', fruitDigester: 'drum', millResidues: 'scrap', settlingTanks: 'tanks', millIntegrated: 'line', millComplex: 'works',
  ashLye: 'basin', soapCraft: 'flask', soapFormula: 'scales', soapKettles: 'kettle', soapSemi: 'crank', moldedSoap: 'soap', soapMech: 'gear', soapSupply: 'cart', soapIndustry: 'works',
};
const SECTOR_INK = { 'Bois': '#4f6b3a', 'Palmier': '#8a5a2b', 'Cultures et élevage': '#6d6420', 'Pêche': '#1f4e6b', 'Textile et cuir': '#6f4a7a', 'Maison': '#7d5a34', 'Construction': '#8a4a2b', 'Sidérurgie': '#7a2f24', 'Outils': '#5b4a7a' };

// Un timbre d'amélioration, dans la direction artistique des timbres des bâtiments (stampHtml) : son dessin à elle, l'encre de son secteur, et le stade
// en guise de valeur faciale. Au point : imprimé plein ; en attente : gris ; sinon : le trait sur papier clair.
function techStampSvg(k, st = 'open') {
  const T = TECHS[k], name = TECH_ART[k], art = TECH_MOTIFS[name] || STAMP_MOTIFS[name] || STAMP_MOTIFS.star;
  const ink = st === 'locked' ? '#8f8a7d' : SECTOR_INK[(RESEARCH_TREES[T.tree] || {}).sector] || '#1E2430', paper = st === 'done' ? ink : '#f3e9d2', line = st === 'done' ? '#f3e9d2' : ink;
  return `<svg class="stamp" viewBox="0 0 30 36" aria-hidden="true"><rect x="1" y="1" width="28" height="34" fill="${paper}" stroke="${ink}" stroke-width="1.6" stroke-dasharray="2 1.6"/>`
    + `<rect x="4" y="4" width="22" height="28" fill="none" stroke="${line}" stroke-width="0.6"/><g transform="translate(5.4 4.8) scale(0.8)" fill="none" stroke="${line}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${art}</g>`
    + `<text x="24.6" y="30.4" text-anchor="end" font-family="Libre Caslon Text, serif" font-size="6.4" font-weight="700" fill="${line}">${T.stage || ''}</text></svg>`;
}
const techShort = k => TECHS[k].name.split(' : ')[0].split(' (')[0]; // « Fours en batterie : un charbonnier, plusieurs fours » → « Fours en batterie »
// L'effet en trois mots, pour tenir sous un timbre ; l'effet complet (techEffectText) est au survol et dans la carte
function techEffectShort(e) {
  const L = [];
  if (e.output) L.push(`${pctText(e.output)} par ouvrier`);
  if (e.labor) L.push(`−${fmtP((1 - 1 / e.labor) * 100)} % d’ouvriers`);
  for (const [g, v] of Object.entries(e.inputs || {})) L.push(`${pctText(v)} ${ofGood(g)}`);
  if (e.density) L.push(`${pctText(e.density)} de têtes`);
  if (e.growth) L.push(`croît ${pctText(e.growth)}`);
  if (e.feed) L.push(`vivres ${pctText(e.feed)}`);
  if (e.milk) L.push(`lait ${pctText(e.milk)}`);
  if (e.meatHead) L.push(`viande ${pctText(e.meatHead)}`);
  if (e.forestT) L.push(`bois ${pctText(e.forestT)}`);
  if (e.regrowth) L.push('la forêt repousse');
  if (e.rotation) L.push(`forêt en ${fmt(e.rotation)} ans`);
  return L[0] || '';
}
const plainText = h => String(h).replace(/<[^>]+>/g, '');
// Où en est une amélioration : 'done', 'doing' (programme, ou pratique des sites), 'open', 'locked' ; l'avancement et ce qui la fait attendre
function techStand(k) {
  const T = TECHS[k], done = techDone(k), prog = R_().programs.find(p => p.tech === k), learning = learnsNow(k) && learnRate(k) > 0, share = Math.min(1, techState(k).points / T.effort);
  const st = done ? 'done' : prog || learning ? 'doing' : techAvailable(k) ? 'open' : 'locked';
  const links = !done && T.tree ? openLinks(T.tree) : [], sites = state.facilities.filter(f => f.type === T.type && !f.ruin), adopted = sites.filter(f => (f.techs || {})[k]);
  return { st, prog, learning, share, links, sites, adopted };
}
const linkShort = l => `${RESEARCH_TREES[l.to].name.toLowerCase()}, stade ${l.stage}`;
// Une amélioration dans la frise : son timbre, son nom, son effet, et une ligne d'état. Tout tient dans une case fixe ; un clic ouvre la carte.
function techStamp(k) {
  const T = TECHS[k], S = techStand(k), pc = fmtP(S.share * 100) + ' %';
  const wait = S.st === 'locked' || S.st === 'open' ? techWaiting(k) : [];
  const foot = S.st === 'done' ? (S.sites.length ? `<span class="${S.adopted.length ? 'ok' : 'idle'}">${fmtP(S.adopted.length)} site${S.adopted.length > 1 ? 's' : ''} sur ${fmtP(S.sites.length)}</span>` : '<span>aucun site</span>')
    : S.st === 'doing' ? `<span class="${S.prog ? 'prog' : 'prac'}"><i style="width:${S.share * 100}%"></i><b>${S.prog ? 'programme' : 'pratique'} ${pc}</b></span>`
    : S.st === 'open' ? '<span class="open">à lancer</span>' : S.links.length ? `<span>attend : ${linkShort(S.links[0])}</span>` : '<span></span>';
  const tip = [T.name, plainText(techEffectText(T.effect)), T.description || '', S.st === 'done' ? 'Au point.' + (techStandard(k) ? ' Standard du pays : un bâtiment neuf l’a d’emblée.' : '') : S.prog ? plainText(programStatus(S.prog)) : S.learning ? 'Avance par la pratique des sites, sans programme.' : wait.length ? 'Attend : ' + wait.map(plainText).join(', ') : ''].filter(Boolean).join('\n');
  return `<button class="tcell st-${S.st}" data-action="card-open" data-card="tech:${k}" title="${esc(tip)}">${techStampSvg(k, S.st)}<b class="tn">${techShort(k)}</b><small class="te">${techEffectShort(T.effect)}</small><small class="tf">${foot}</small></button>`;
}
// Les étapes d'une recherche, d'un trait : le nom, la date ; ce qui s'y passe est au survol
function techStagesHtml(k) {
  const T = TECHS[k], prog = R_().programs.find(p => p.tech === k), done = techDone(k), t = techState(k), rate = learnRate(k), etaNow = done ? 0 : techEtaWeeks(k, prog || null);
  const live = !!prog || (rate > 0 && learnsNow(k));
  return `<div class="tstages">${RESEARCH_STAGES.map(s => { const left = Math.max(0, T.effort * s.share - t.points), past = done || left <= 0;
    const w = etaNow === Infinity ? Infinity : etaNow * (left / Math.max(1e-9, techLeft(k)));
    return `<div class="${past ? 'past' : ''}" title="${esc(s.what)} (${esc(s.where)})"><b>${s.name}</b><small>${past ? 'franchie' : live && w !== Infinity ? shortDate(state.day + Math.round(w * 7)) : '—'}</small></div>`; }).join('')}</div>`;
}
// L'adoption d'une amélioration au point, site par site (modernisation)
function techAdoptionHtml(k) {
  const T = TECHS[k];
  if (!techDone(k)) return '';
  const sites = state.facilities.filter(f => f.type === T.type && !f.ruin);
  if (!sites.length) return `<p class="note">Aucun ${FACILITIES[T.type].name.toLowerCase()} pour l’instant.</p>`;
  let html = `<table class="grid"><tr><th>Site</th><th>État</th><th>Pratique</th></tr>`;
  for (const f of sites) {
    const a = (f.techs || {})[k];
    const mp = modernProject(f, k);
    html += `<tr><td>${esc(facilityName(f))}</td><td>${a ? `adoptée le ${shortDate(a.since)}` : mp ? `chantier de modernisation à ${fmt(mp.progress * 100)} %` : ({ crew: '<span class="warn">ni Q ni T sur le site</span>', process: 'après le procédé en cours', road: '<span class="warn">sa machine ne peut pas arriver</span>', pay: 'un an de gain ne paie pas le chantier', cash: '<span class="warn">la caisse ne suffit pas</span>' })[adoptBlock(f, k)] || 'chantier la semaine prochaine'}</td><td>${a ? (a.practice < 0 ? `creux du nouveau procédé (${pctText(a.practice * RESEARCH.processDip * techGainShare(k))})` : fmt(a.practice * 100) + ' %') + (a.worn ? ' · machine usée' : '') : '—'}</td></tr>`;
  }
  return html + '</table>';
}
// Lancer un programme : qui est libre, une grille (équipes × rythme : durée et coût), le choix en chiffres, le bouton ; les règles sont au survol
const paceIds = () => Object.keys(RESEARCH.paces);
// Qui est libre pour chercher : trois chiffres, en rouge quand il n'y a pas de quoi faire une équipe
const freeStaffHtml = () => { const n = teamsPossible();
  return `<span class="tfree" title="${esc(researchStaffTip())}">Libres : ${Object.entries(RESEARCH.programTeam).map(([q, k]) => { const f = Math.floor(freeActives(q) + 1e-9); return `<b class="${f < k ? 'warn' : 'blue'}">${fmtP(f)} ${q}</b>`; }).join(' · ')} → <b class="${n ? 'blue' : 'warn'}">${n ? `${teamsLabel(n)} possible${n > 1 ? 's' : ''}` : 'aucune équipe possible'}</b></span>`; };
function programOptions(k) {
  const T = TECHS[k], c = rsChoice(k), n = teamsPossible(), P = programPlan(k, c.teams, c.pace), pc = paceOf(c.pace), miss = teamMissing(k, c.teams), G = techNational(k);
  const C = P.crew, team = Object.entries(teamCrew(1, C.led ? 1 : 0)).filter(([, x]) => x).map(([q, x]) => `${fmtP(x)} ${q}`).join(', '), loss = Math.round((1 - P.lead) * 100);
  const who = q => q === 'D' ? 'un diplômé' : `<b class="warn">un technicien : −${fmtP(leadMalus(k) * 100)} %</b>`;
  const grid = `<table class="grid tgrid"><tr><th></th>${paceIds().map(id => `<th title="${esc(id === 'normal' ? 'Le moins cher : une seule fois les essais, aux heures normales.' : `${fmt(RESEARCH.paces[id].time * 100)} % du temps : heures supplémentaires payées ${fmt(RESEARCH.overtimePremium * 100)} % de plus, prime de stress de ${fmt(RESEARCH.paces[id].stress * 100)} % du salaire, ${fmt(RESEARCH.paces[id].bulk * 100)} % de biens en plus.`)}">${RESEARCH.paces[id].name}</th>`).join('')}</tr>`
    + RESEARCH.teamTime.map((t, i) => `<tr class="${i + 1 > n ? 'lack' : ''}"><td title="${i ? esc(`${fmt(i + 1)} équipes refont en partie les mêmes essais : ${fmt(t * 100)} % du temps, ${fmt((i + 1) * t * 100)} % du coût.`) : `Une équipe : ${team}`}">${teamsLabel(i + 1)}</td>` + paceIds().map(id => {
      const X = programPlan(k, i + 1, id), on = c.teams === i + 1 && c.pace === id;
      return `<td>${button('research-pick', `${fmt(Math.max(1, Math.round(X.months)))} mois<br>${fmt(Math.round(X.cost))}`, `data-tech="${k}" data-teams="${i + 1}" data-pace="${id}" class="${on ? 'active' : ''}"`)}</td>`; }).join('') + '</tr>').join('') + '</table>';
  const have = Object.keys(trialMix(k)).map(g => cargo(g, Math.floor(researchStores().reduce((t, w) => t + Math.max(0, freeStock(w, g)), 0)))).join(' et ');
  const rows = [['Directeur de l’équipe', C.led === c.teams ? who('D') : C.led ? `${fmtP(C.led)} D, ${fmtP(c.teams - C.led)} T <span class="warn">(−${fmtP(leadMalus(k) * (c.teams - C.led) / c.teams * 100)} %)</span>` : who('T')], [`Direction ${sectorOf(k)}`, `${who(C.head)}${C.newHead ? '' : ' <small>déjà en poste</small>'}`],
    ['Fin', `${etaWeeksText(P.weeks)}${loss ? ` <small class="warn">la recherche avance de ${fmtP(loss)} % en moins</small>` : ''}`], ['Salaires', `<span title="${esc(pc.time < 1 ? `heures normales ${fmt(P.base)}, heures supplémentaires ${fmt(P.overtime)}, prime de stress ${fmt(P.stress)}` : `une équipe : ${team}`)}">${fmt(Math.round(P.wages))}</span>`],
    ['Biens des essais', `<span title="${esc(`${Object.entries(P.goods).map(([g, q]) => cargo(g, Math.ceil(q))).join(' et ')}, pris au dépôt de la recherche, en ${cellName(researchCell())}. Libres aujourd’hui : ${have}. S’il manque l’un des deux, la recherche avance sur l’autre, moins vite, et la centrale d’achat le commande.`)}">${fmt(Math.round(P.goodsCost))}</span>`],
    ['Coût en tout', `<b>${fmt(Math.round(P.cost))}</b>`], ['Remboursé par le gain', G.all > 0 ? `<b>${paidBack(P.cost / G.all)}</b>` : '<span class="warn">aucun site ne s’en servirait</span>']];
  const why = miss ? `Il manque ${miss}.` : !hqBuilt('research') ? 'Le Bureau de la recherche n’est pas bâti.' : !hqBuilt(techMinistry(k)) ? `${bureauName(techMinistry(k))} n’a pas encore son siège.` : '';
  return `<p>${freeStaffHtml()}</p>${grid}<p class="tpick"><b>${teamsLabel(c.teams)}, rythme ${paceLabel(c.pace)}</b></p>${cardRows(rows)}`
    + `<p class="tgo">${button('research-start', 'Lancer ce programme', `data-tech="${k}" data-teams="${c.teams}" data-pace="${c.pace}" ${why ? 'disabled' : ''} title="Un programme lancé va au bout : ses gens et son argent sont réservés jusqu’à la fin."`)} ${why ? `<span class="warn">${why}</span> ${miss ? goBtn('Pays d’immigration', 'interior', 'Immigration', 'Pays') : ''}` : '<small>Ses gens restent au programme jusqu’à la fin.</small>'}</p>`;
}
const paidBack = m => m < 1 ? 'en moins d’un mois' : m < 24 ? `en ${fmtP(Math.ceil(m))} mois` : `en ${fmtP(m / 12)} ans`;
// Le choix d'un programme : nombre d'équipes et rythme (chaque option avec sa durée et son coût), et le bouton de lancement
const rsChoice = k => { const f = (ui.rs || {})[k] || {};
  return { teams: Math.min(maxTeams(), Math.max(1, Math.round(Number(f.teams) || 1))), pace: RESEARCH.paces[f.pace] ? f.pace : 'normal' }; };
// ---------- Arbres de recherche (lot R7) : une frise par arbre ----------
const activeTrees = () => Object.keys(RESEARCH_TREES).filter(id => Object.keys(RESEARCH_TREES[id].stages).length);
const treeLevels = id => Object.keys(RESEARCH_TREES[id].stages).map(Number).sort((a, b) => a - b);
// Une ligne par arbre : ses stades de gauche à droite, tous à l'écran ; deux améliorations d'un même stade sont côte à côte
function treeRowHtml(id, cols) {
  const tr = RESEARCH_TREES[id], ks = treeLevels(id).flatMap(n => techsOfStage(id, n)), done = ks.filter(techDone).length;
  return `<div class="tree-row" data-tree-row="${id}"><p class="tree-head"><b>${tr.name}</b> <small title="Départ en 1860 : ${esc(tr.start.toLowerCase())}">${fmt(done)} au point sur ${fmt(ks.length)}</small></p><div class="frise" style="grid-template-columns:repeat(${cols},minmax(0,1fr))">${ks.map(techStamp).join('')}</div></div>`;
}
// Les arbres d'un secteur (ministère de la Recherche › Arbres) : une page, un écran
function researchSectorHtml(i) {
  const sector = RESEARCH_SECTORS[i], ids = activeTrees().filter(id => RESEARCH_TREES[id].sector === sector), cols = Math.max(...ids.map(id => (TECHS_OF_TREE[id] || []).length));
  return `<div class="trees n${ids.length}">${ids.map(id => treeRowHtml(id, cols)).join('')}</div>`;
}
// Ce qu'une amélioration rapporte par mois sur un site tel qu'il est aujourd'hui (niveau, effectif présent), aux prix du marché
const techGainAt = (k, f) => techGainMonth(k, marketPrice) * (f.level || 1) * clamp((f.workers.N || 0) / Math.max(1, maxOf(f, 'N')), 0, 1);
// Pour tout le pays : ce qu'elle rapporterait partout (all), ce qu'elle rapporte déjà (now), ce qui reste à prendre (left)
function techNational(k) {
  const S = techStand(k), all = S.sites.reduce((t, f) => t + techGainAt(k, f), 0);
  const now = S.adopted.reduce((t, f) => { const a = f.techs[k]; return t + techGainAt(k, f) * a.practice * (a.practice > 0 ? techHave(f, k, a) : RESEARCH.processDip); }, 0);
  return { ...S, all, now, left: S.sites.filter(f => !(f.techs || {})[k]).reduce((t, f) => t + techGainAt(k, f), 0) };
}
// Prochaine marche (24 décembre 2026) : deux listes courtes. À gauche, ce qui manque pour fabriquer ici un bien importé, dans tous les arbres de sa chaîne ;
// à droite, ce qui rapporterait le plus sur les sites d'aujourd'hui. Cinq lignes au plus chacune
const stepCost = L => L.reduce((t, k) => { const P = programPlan(k, 1, 'normal'); return { cost: t.cost + P.cost, months: t.months + P.months }; }, { cost: 0, months: 0 });
const lapseText = m => m < 24 ? `${fmtP(Math.max(1, Math.round(m)))} mois` : `${fmtP(m / 12)} ans`;
const miniStamp = k => { const S = techStand(k); return `<button class="mini" data-action="card-open" data-card="tech:${k}" title="${esc(`${TECHS[k].name} (${RESEARCH_TREES[TECHS[k].tree].name}, stade ${TECHS[k].stage})${S.st === 'doing' ? '\nEn cours' : ''}`)}">${techStampSvg(k, S.st === 'locked' ? 'open' : S.st)}</button>`; };
function nextStepsHtml() {
  const A = substitutions(), can = A.filter(x => x.ok).map(x => ({ ...x, S: stepCost(x.path) })).sort((a, b) => b.imp * b.parity / b.S.cost - a.imp * a.parity / a.S.cost || a.S.cost - b.S.cost), never = A.filter(x => !x.ok);
  const show = 6, left = can.slice(0, 5).map(x => `<tr><td><b>${GOODS[x.g].name}</b><br><small>${x.imp >= 0.5 ? `${qtyShort(x.g, x.imp)} ${GOODS[x.g].unit} importé${x.imp >= 2 ? 's' : ''} / mois` : 'rien d’importé'}</small></td><td><b>${fmt(Math.round(x.cost))}</b><br><small>contre ${fmt(Math.round(x.parity))}</small></td>`
    + `<td class="minis">${x.path.slice(0, show).map(miniStamp).join('')}${x.path.length > show ? `<small title="${esc(x.path.slice(show).map(techShort).join(', '))}">+ ${fmtP(x.path.length - show)}</small>` : ''}</td><td>${fmt(Math.round(x.S.cost))}<br><small>${lapseText(x.S.months)}</small></td></tr>`).join('');
  const B = Object.keys(TECHS).filter(k => techAvailable(k)).map(k => ({ k, G: techNational(k), P: programPlan(k, 1, 'normal') })).filter(x => x.G.all >= 1 && !x.G.prog).sort((a, b) => b.G.all - a.G.all).slice(0, 5);
  const right = B.map(({ k, G, P }) => `<tr><td class="stp">${miniStamp(k)}</td><td><a href="#" class="lk" data-action="card-open" data-card="tech:${k}">${techShort(k)}</a><br><small>${RESEARCH_TREES[TECHS[k].tree].name}</small></td><td><b class="pos">${fmtSigned(Math.round(G.all))}</b><br><small>${fmtP(G.sites.length)} site${G.sites.length > 1 ? 's' : ''}</small></td><td>${fmt(Math.round(P.cost))}<br><small>${lapseText(P.months)}</small></td><td>${paidBack(P.cost / G.all).replace(/^en /, '')}</td></tr>`).join('');
  return `<div class="nhead">${freeStaffHtml()}<small title="Prix et durées : une équipe, au rythme normal, une amélioration après l’autre.">Prix et durées avec une équipe</small></div><div class="fin2 half next2"><div><h3>Fabriquer ce qu’on importe</h3>${left ? `<table class="grid"><tr><th>Bien</th><th title="Ce que coûte une unité fabriquée ici, contre son prix importé.">Coût ici</th><th>Ce qui manque</th><th>Prix, durée</th></tr>${left}</table>` : '<p>Rien à débloquer.</p>'}`
    + `${never.length ? `<p class="note" title="${esc(never.map(x => `${GOODS[x.g].name} : ${fmt(Math.round(x.end))} au mieux, contre ${fmt(Math.round(x.parity))} importé`).join('\n'))}">Trop cher ici même avec toutes les améliorations connues : ${affList(never.slice(0, 6).map(x => GOODS[x.g].name.toLowerCase()))}${never.length > 6 ? `, et ${fmtP(never.length - 6)} autres` : ''}.</p>` : ''}</div>`
    + `<div><h3>Produire plus</h3>${right ? `<table class="grid"><tr><th colspan="2">Amélioration</th><th>Gain par mois</th><th>Prix, durée</th><th>Remboursé en</th></tr>${right}</table>` : '<p>Rien à gagner sur les sites d’aujourd’hui.</p>'}</div></div>`;
}
// Résumé du ministère : les programmes en cours, puis le tableau de bord des filières (qui dirige, ce qui est posé, ce que cela rapporte, ce qui bloque)
function researchBoardHtml() {
  const R = R_(), H = R.heads || {};
  const runs = R.programs.slice(0, 4).map(p => { const k = p.tech, s = Math.min(1, techState(k).points / TECHS[k].effort), n = p.held || 0, led = p.leadD || 0;
    return `<tr><td><a href="#" class="lk" data-action="card-open" data-card="tech:${k}">${techShort(k)}</a> <small>${RESEARCH_TREES[TECHS[k].tree].name}</small></td><td>${n ? `${teamsLabel(n)} <small>${led === n ? 'sous un D' : '<span class="warn">sous un T</span>'}</small>` : '<span class="warn">aucune équipe</span>'}</td><td>${bar(s, fmtP(s * 100) + ' %')}</td>`
      + `<td>${p.paused ? `<span class="warn" title="${esc(p.paused)}">à l’arrêt</span> <small title="${esc(p.paused)}">${p.held && p.idleSince ? `l’équipe part le ${shortDate(p.idleSince + RESEARCH.idleDays)}` : ''}</small>` : `${etaWeeksText(techEtaWeeks(k, p)).replace(/^le /, '')}${p.short || p.waiting ? ` <small class="warn" title="${esc(plainText(p.short || p.waiting))}">freiné</small>` : ''}`}</td><td>${fmt(Math.round(p.spent))} <small>sur ${fmt(Math.round(p.cost))}</small></td></tr>`; }).join('');
  const WHY = { crew: ['sans Q ni T', 'Un site n’adopte une amélioration que s’il a un ouvrier qualifié (Q) ou un technicien (T) pour la conduire.'], cash: ['caisse vide', 'La caisse du propriétaire ne paie pas le chantier et un mois de salaires.'], road: ['sans route', 'Sa machine ne peut pas arriver : il faut une piste ou une route empierrée.'] };
  const rows = RESEARCH_SECTORS.map(sec => { const T = activeTrees().filter(id => RESEARCH_TREES[id].sector === sec).flatMap(id => TECHS_OF_TREE[id] || []), D = T.filter(techDone).map(k => ({ k, G: techNational(k) }));
    let now = 0, left = 0, on = 0, all = 0; const stop = {}, seen = new Set();
    for (const { k, G } of D) { now += G.now; left += G.left; on += G.adopted.length; all += G.sites.length; for (const f of G.sites) if (!(f.techs || {})[k] && !modernProject(f, k)) { const b = adoptBlock(f, k); if (WHY[b] && !seen.has(f.id)) { seen.add(f.id); stop[b] = (stop[b] || 0) + 1; } } }
    const run = R.programs.some(p => sectorOf(p.tech) === sec);
    return `<tr><td>${goBtn(sec, 'research', 'Arbres', sec)}</td><td>${H[sec] ? H[sec] === 'D' ? 'un diplômé' : '<span class="warn" title="Un technicien à la place d’un diplômé : la recherche avance moins vite.">un technicien</span>' : run ? '<span class="warn">personne</span>' : '—'}</td><td>${fmtP(D.length)} <small>sur ${fmtP(T.length)}</small></td><td>${all ? `${fmtP(on / all * 100)} %` : '—'}</td><td class="pos">${now >= 1 ? fmtSigned(Math.round(now)) : '—'}</td><td>${left >= 1 ? fmt(Math.round(left)) : '—'}</td>`
      + `<td>${Object.entries(stop).sort((a, b) => b[1] - a[1]).map(([b, n]) => `<span title="${esc(WHY[b][1])}">${fmtP(n)} ${WHY[b][0]}</span>`).join(', ') || '—'}</td></tr>`; }).join('');
  return `<h3>Programmes en cours</h3>${runs ? `<table class="grid"><tr><th>Recherche</th><th>Équipe</th><th>Avancement</th><th>Fin</th><th>Dépensé</th></tr>${runs}</table>${R.programs.length > 4 ? `<p class="note">Et ${fmtP(R.programs.length - 4)} autres.</p>` : ''}` : `<p>Aucun programme en cours. ${goBtn('Prochaine marche', 'research', 'Arbres', 'Prochaine marche')}</p>`}`
    + `<h3>Les filières</h3><table class="grid even"><tr><th>Filière</th><th title="Il faut un directeur dès qu’un programme tourne dans la filière.">Directeur</th><th>Au point</th><th title="Sur les sites qui peuvent s’en servir.">Posées sur les sites</th><th>Gain par mois</th><th title="Le gain de plus si tous les sites avaient ce qui est au point.">Reste à prendre</th><th title="Les sites s’équipent seuls quand un an de gain paie le chantier.">Sites arrêtés</th></tr>${rows}</table>`;
}
