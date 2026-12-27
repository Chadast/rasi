'use strict';
// Rasi – valeurs des patrons, des groupes privés et de l'argent qui les finance (24 décembre 2026). Structure validée par l'auteur ; les chiffres sont des valeurs de départ, à caler en jouant.
const PATRONS = {
  ownShare: 0.3,          // une affaire neuve : 30 % du patron, le reste en prêt
  purseUse: 0.8, leadShare: 1 / 3, stageTax: 0.1, // sans majorité, il faut un tiers pour diriger ; l'impôt à chaque étage
  payShare: 0.3,          // le salaire du patron : 400 par mois au plus, et jamais plus de 30 % du bénéfice
  living: 60, livingShare: 0.01, // ce qu'il dépense par mois : une base, et 1 % de sa poche
  birth: { bat: 4, int: 1.2, flux: 1.2, conq: 1, val: 0.5, fin: 0.3 }, tradePull: 3, firstStyle: { seul: 7, famille: 3 },
  // Le métier rend une ambition plus probable : le périssable appelle la chaîne, ce qui se vend partout appelle les régions, peu de sites appelle la conquête
  trades: { int: ['palm', 'oilMill', 'dairyWorks', 'curing', 'slaughterhouse', 'ranch', 'charcoal', 'bloomery', 'cottonField', 'weaving', 'tannery'], flux: ['farm', 'soapworks', 'toolworks', 'fishery', 'tailor', 'pottery', 'furnitureWorks', 'applianceWorks'], conq: ['saltworks', 'quarry', 'clayPit', 'brickworks', 'limeKiln', 'cementWorks', 'ironMine', 'coalMine', 'sawpit'] },
  countryAmb: { mashakiri: 'fin', bahari: 'flux', irin: 'int', miji: 'bat' }, atelierAmb: { visiwani: ['bat', 'famille'], bahari: ['flux', 'chiffres'], irin: ['int', 'siege'] },
  amb: { // payout : la part du bénéfice qu'il sort ; likes : la façon de gérer qu'il prend quand il déborde
    bat: { name: 'Bâtisseur', payout: 0.25, likes: 'famille', text: 'ouvre des sites là où il manque quelque chose' },
    int: { name: 'Intégrateur', payout: 0.2, likes: 'siege', text: 'veut toute la chaîne chez lui, au coût le plus bas' },
    flux: { name: 'Maître des flux', payout: 0.25, likes: 'siege', text: 'un seul métier, présent dans toutes les régions' },
    conq: { name: 'Conquérant', payout: 0.05, likes: 'chiffres', text: 'veut tout le marché, et rachète ses concurrents' },
    val: { name: 'Créateur de valeur', payout: 0.1, likes: 'chiffres', text: 'achète ce qui va mal, le répare, le revend' },
    fin: { name: 'Financier', payout: 0.1, likes: 'chiffres', text: 'prend des parts partout, et garde ce qui rapporte' },
  },
  style: { // limit : les maisons qu'il tient ; bond : à quel point il tient à ses sociétés quand on veut les lui acheter
    seul: { name: 'Chef seul', limit: 4, bond: 1.1, text: 'décide de tout', turn: 'reprend tout en main' },
    famille: { name: 'Famille', limit: 6, bond: 1.3, text: 'met ses proches à la tête de ses maisons', turn: 'met sa famille à la tête de ses maisons' },
    siege: { name: 'Siège', limit: 14, bond: 1, gain: 0.03, text: 'a un siège et un directeur par métier', turn: 'ouvre un siège, avec un directeur par métier' },
    chiffres: { name: 'Chiffres', limit: 20, bond: 0.95, wear: 0.006, wearMax: 0.08, text: 'laisse faire ses directeurs et les juge au bénéfice', turn: 'laisse ses directeurs libres, et les juge au bénéfice' },
  },
  over: 0.04, overMax: 0.25, crackMonths: 6, // au-delà de sa limite : 4 % de production en moins par maison
  stuckMonths: 6, quitMonths: 36, abroadRel: 50, abuse: 0.5,
  walls: 0.6, minor: 0.25, minDeal: 1500, finBig: 20000, buyLoan: 0.5, saleDays: 92, fixYears: 3, // les murs d'un site valent 60 % du neuf ; un rachat s'emprunte pour moitié au plus
  epGroup: 0.1, epFirst: 15000, salvage: 0.35, // l'Épargne met au plus 10 % de ce qu'elle peut placer dans un même groupe ; un premier site passe toujours
  startPurse: 800,        // une société d'une partie antérieure : ce que son patron a de côté, sorti de l'épargne
  ep: { callDays: 180, callRelease: 3, shares: 0.15, sharesMax: 0.25, stake: 0.2, minWorth: 8000,
    // L'appel à projets (24 décembre 2026, décision de l'auteur) : chaque année en mars (callMonth), share de ce qu'elle peut placer, callMin au moins ; themeBoost : un projet sur un thème passe devant
    callMonth: 2, share: 0.4, callMin: 10000, themes: 4, themeBoost: 1.2, office: { rate: 0.05, years: 20, grace: 12, houses: 12, perWeek: 3 }, // un crédit à l'Office du logement : un an d'intérêts seuls, puis 19 ans d'annuités ; de quoi mener 12 projets de maisons à la fois (PROG.minProject au moins chacun), 3 nouveaux par semaine au plus
    ent: { rate: 0.05, years: 5, margin: 1.1 } }, // un crédit à une entreprise publique : tout son chantier, avec 10 % de marge, rendu en cinq ans
  notes: { rate: 0.07, years: 6 },
  foreign: { countries: ['bahari', 'irin', 'miji', 'mashakiri'], from: 1868, rel: 50, purse: 12000, rich: { mashakiri: 2.5 },
    hot: { country: 'mashakiri', rival: 'bahari', years: 2, wageUp: 0.08, hurry: 0.9, per: 15000, chill: 5 } }, // l'argent de Mashakiri : deux fois et demie celui des autres, revendu au bout de deux ans, ou tout de suite si les salaires montent de 8 % en un an ; ce que Bahari en pense : un point de relation par 15 000, cinq au plus
  vc: { min: 12, share: 0.06, keep: 6, pays: 0.6, stake: 0.4, searchYears: 2, earn: 0.2 }, // le fonds naît à douze techniciens et diplômés ; ils y mettent 6 % de leur paie
  pub: { cell: 0.025, max: 0.12 }, // une entreprise publique sans directeur au siège : 2,5 % de production en moins par case de plus, 12 % au plus
  talk: { from: 0.88, step: 0.04, rounds: 3 }, // une négociation : l'acheteur offre au moins 88 % de ce que le vendeur attend ; il cède 4 % par mois, trois mois au plus
  cut: { rest: 0.7, every: 365 },          // une découpe : le vendeur garde 30 % de la société nouvelle, sauf s'il lui faut de l'argent
  lone: { pact: 0.35, years: 5, vote: 2, court: 6, drag: 0.9 }, // un groupe sans majoritaire : alliance, directeur élu au bout de deux mois, administrateur au bout de six
  fall: { months: 3, ep: 0.02, epMin: 3000, men: 0.25, good: 0.4, help: 6, rate: 0.06, years: 3 }, // une chute qui menace : trois mois impayés, et 2 % de l'épargne, un quart des ouvriers du district ou 40 % d'un bien
  stake: { max: 0.49, mixed: 0.75, enter: 0.05, step: 0.01, offer: 180, // les parts de l'État dans une société privée : 5 % pour entrer, puis 1 % à la fois ; 49 % au plus, 75 % dans une société née d'une concession
    owners: 4, block: 0.25, min: 8000, margin: 1.15, days: 30, months: 2, // la séance de mars : une société de 8 000 au moins vend un seul lot de parts nouvelles, 25 % au plus, pour payer un chantier nommé ; quatre propriétaires au plus
    leave: { ep: 3, vc: 6, price: 0.95, cash: 1.2 } }, // les sorties : l'Épargne après trois ans de pertes, le fonds après six ans ; la société rachète si elle a de quoi, sinon les parts sont à vendre
  court: { every: 120, inquiry: 61, cheats: 0.2, hide: 0.4, least: 200 },
};
