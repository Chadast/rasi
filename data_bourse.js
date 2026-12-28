'use strict';
// Rasi – données de la bourse de district (lot V4A-1a) : réglages, gabarits d'une annonce et d'un contrat, libellés.
// Les noms de variables sont ceux de docs/V4_FLUX_VARIABLES.md (§2) : flowMonthly (débit mensuel), unitPrice (prix du vendeur),
// transportCost (coût de transport par unité, payé par le receveur), lifeWeeks (durée de vie d'une annonce), commitMonths (durée d'engagement).

const BOURSE = {
  commission: 0.01,      // part de chaque transaction versée à la Bourse (décision du 23 décembre 2026) ; elle se règle, et se baisse avec le temps
  commissionMin: 0.001,  // au moins 1 pour mille
  commissionMax: 0.02,   // au plus 2 %
  desk: { Q: 1, N: 1 },  // le personnel d'une direction : un par marché, et un pour les échanges entre districts dès le deuxième marché
  kinRank: 1.05,         // deux sites d'une même maison : l'acheteur de la maison passe devant un étranger qui n'offre que 5 % de plus
  keepMonths: 3,         // le 1er janvier, ce que sa caisse a de plus que trois mois de paie va au Trésor
  richShare: 1.5,        // quand ses commissions dépassent une fois et demie sa paie sur un an, son directeur propose de baisser le taux
  lifeWeeks: 4,          // durée de vie d'une annonce : au-delà, un contrat non livré devient défaillant
  commitMonths: 1,       // durée d'engagement par défaut d'un contrat ; il est resigné à l'échéance tant que le besoin dure
  lateWeeks: 1,          // une livraison due et non partie depuis cette durée met le contrat « en retard »
  minBidFactor: 1.15,    // le prix maximal d'une demande ne descend pas sous 115 % du prix du bien (le prix national garde la main)
  buildBidFactor: 1.5,   // un chantier paie jusqu'à 1,5 fois la parité import rendue chez lui (décision de l'auteur, 7 décembre 2026 : le charroi pèse, les vivres chers renchérissent tout)
  publicBidFactor: 2,    // prix maximal d'une unité de production publique : 2 fois le prix du bien (l'État entrepreneur ne s'arrête pas sur sa marge)
  noMarginBidFactor: 2,  // prix maximal d'une société privée sans historique de coûts
  weeklyCapFactor: 2,    // un contrat ne livre jamais plus de 2 fois son débit hebdomadaire en une semaine (rattrapage compris)
  stockCoverWeeks: 4,    // un vendeur dont le stock dépasse 4 semaines de son offre baisse son prix plus vite…
  stockCoverStep: 4,     // … 1 % de plus par tranche de 4 semaines de couverture au-delà…
  dropMax: 0.05,         // … au plus 5 % par semaine (jamais sous son coût variable : la borne basse de son prix)
  fullRunMargin: 1.1, idleAsk: 1.2, // coût d'une unité à plein régime, plus 10 % d'usure et de charroi ; prix demandé au plus par un site arrêté, en multiple du marché
  sleepMonths: 2, sleepStep: 0.05, sleepCut: 0.3, // un stock de plus de deux mois de ventes : le vendeur descend de 5 % par semaine sous son coût, jusqu'à 30 %, comme la Société de distribution
  glutMonths: 2,         // un stock de plus de deux mois de pleine production est déjà payé : il part au prix du marché, sans borne basse de coût
  closedKept: 40,       // contrats clos gardés par bourse (page Bourse)
  topOnPage: 14,         // produits montrés sur la page Bourse
};
// Les centrales de la bourse (lot V4A-1c)
const CENTRALES = {
  capName: 'Centrale d’achat public', expName: 'Agence de commercialisation', villeName: 'Centrales d’achat de ville',
  exportBufferWeeks: 2,  // la centrale d'export garde deux semaines de ses ventes au port
  keepMonths: 0,         // une caisse de centrale rembourse tout de suite l'avance du Trésor : elle ne garde rien (un découvert se couvre la semaine suivante)
  exportMargin: 0.02,    // la centrale d'export, intermédiaire, ne garde que sa marge : 2 % du prix du contrat étranger (proposition)
  villeMargin: 0.02,     // la centrale de ville revend au coût rendu plus 2 %
  villeLeadMax: 6,       // au plus six semaines de route comptées d'avance
  villeStockMonths: 1,   // stock obligatoire : un mois des ventes des commerçants de la case
};
// Lot V4E-2 : le spread de volume de la bourse = (volume demandé − volume offert) ÷ volume demandé, sur les 4 dernières semaines. La demande compte celle des annonces
// des unités de production et des centrales, (dont les centrales de ville, qui portent les ordres des commerçants) ; l'offre, celle des producteurs.
const SPREAD = {
  weeks: 4,              // le spread se lit sur les 4 dernières semaines
  threshold: 0.2,        // seuil : 20 % pour tous les biens
  foodThreshold: 0.1,    // 10 % pour les vivres
  importAfterWeeks: 8,   // un bien produit dans le pays : la Société importe quand le spread dépasse le seuil depuis 8 semaines de suite
  histWeeks: 13,         // semaines gardées (3 mois : la prévision de la demande d'un bien que personne ne produit)
  fluxWaitDays: 30,      // un bien que personne ne produit : la première fois, un mois d'attente pour voir les offres de la bourse
  fluxShare: 0.25,       // chaque semaine, elle commande le quart de l'écart entre son stock visé et ce qu'elle a (stock plus en mer)
  fluxCoverMonths: 1,    // stock visé = prévision × (délai mesuré + 1 mois)
  delaysKept: 4,         // délai mesuré sur les 4 dernières livraisons de la Société
  delayMarginWeeks: 4,   // plafond de la mesure : le trajet commandé plus 4 semaines
};
// Les états d'un contrat
const CONTRACT_STATUS = { valid: 'valide', late: 'en retard', done: 'terminé', failed: 'défaillant' };
// Gabarit d'une annonce (V4_FLUX_FICHES.md, « Gabarits »). side : 'offer' | 'demand'
const newAnnonce = (side, a) => ({ side, actor: a.actor, site: a.site, good: a.good, flowMonthly: a.flowMonthly, price: a.price,
  kind: a.kind || 'inputs', stockAvail: a.stockAvail || 0, commitMonths: BOURSE.commitMonths, lifeWeeks: BOURSE.lifeWeeks, postedWeek: a.week, flowResidual: a.flowMonthly, status: 'ouverte' });
// Une bourse vide (une par district ; celle de la capitale sert aussi hors district)
const newBourse = () => ({ contracts: [], closed: [], prices: {}, week: {}, unmet: [], nextContract: 1, commission: 0, posted: 0, signed: 0 });
