# L'accord commercial bilatéral : audit et refonte (21 décembre 2026)

Relevé dans le code de `main` (VERSION 20261377) : `sim_diplomacy.js` (`agreementOffer`, `acceptOffer`, `partnerAnswer`, `renewalDelegations`), `sim_trade.js` (`agreementLine`, `agreementCut`, `sellsAt`), `sim_logistics.js` (`agreementSales`), `sim_market.js` (`exportBound`), `data_diplomatie_exterieur.js` (`AGREEMENTS`, `NEGOTIATION`). Rien n'est encore codé. Maquette : `docs/maquettes/parapheur/11-accord-commercial.jpg`.

## Comment ça marche aujourd'hui
- **Naissance** : une mission avec le mandat « négocier un accord commercial » ; le pays en propose un avec une chance de 30 % plus la relation (sur 100). Ou une délégation de renouvellement, 3 mois avant la fin.
- **Contenu choisi par le pays, au hasard** : 2 à 4 biens tirés de ce qu'il achète ou vend ; 5 ans ; un plafond mensuel une fois sur deux ; un prix fixe tiré dans sa fourchette ; une fois sur deux, une baisse de 50 % de la douane sur ces biens.
- **Négociation** : seule la durée se discute (3 à 10 ans).
- **Lignes « il achète »** : chaque mois, ce que la centrale d'export a acheté à la bourse part à ce prix, jusqu'au plafond ou sans limite ; les ports réservent la place ; on peut signer un contrat ferme sur la ligne sans mission.
- **Lignes « il vend »** : le bien s'importe depuis ce pays, à son prix.
- **Douane** : les droits de Rasi sur ces biens venant de ce pays baissent.
- **Obligations** : aucune, ni pour le pays ni pour Rasi.
- **Renouvellement** : mêmes lignes, prix ramenés dans les limites du pays.

## Problèmes relevés
1. On ne choisit pas l'objet de l'accord : le hasard décide des biens.
2. Les prix sont figés 5 à 10 ans alors qu'ils fluctuent : ni révision ni indexation.
3. Le plafond est mensuel, sans report ni volume annuel.
4. La baisse « réciproque » des droits ne l'est pas : seule la douane de Rasi baisse.
5. L'accord n'engage personne ; les ports et les besoins réels du partenaire ne comptent pas.
6. Une ligne « il vend » peut s'éteindre sans le dire si un autre pays a un fournisseur exclusif du même bien (`sellsAt`).
7. Au renouvellement, l'estimation de la douane perdue est remise à zéro (`estLoss: 0`).
8. Tenir un accord ne fait pas monter la relation ; rien ne propose un accord quand Rasi devient un gros fournisseur d'un pays.

## La refonte validée par l'auteur (à coder dans le lot du commerce extérieur)
Consigne : l'accord peut être borné ou pas, avec un minimum livrable ou pas.
- **Initiative des deux côtés** : Rasi choisit le pays et les biens dans le mandat de l'envoyé ; un pays peut aussi proposer, notamment quand Rasi devient un gros fournisseur.
- **Chaque ligne** : un bien, un sens (il achète, il vend), un minimum par an (ou aucun), un plafond par an (ou aucun) : ouvert, plafonné, minimum seul, fourchette.
- **Le minimum lie celui qui livre** (Rasi sur ses ventes, le partenaire sur nos achats) ; vérifié sur l'année ; ce qui manque coûte une pénalité (10 % de la valeur manquante) et de la relation.
- **Envois libres d'un mois à l'autre**, dans la limite des deux ports (capacité portuaire des partenaires à ajouter).
- **Prix au choix** : fixe, indexé sur le prix mondial (un pourcentage), ou révisé chaque année.
- **Douane réellement réciproque** : celle du partenaire baisse aussi, le prix reçu monte.
- **Tous les termes se négocient** (biens, bornes, minimum, prix, douane, durée de 3 à 10 ans) ; un minimum garanti par Rasi vaut un meilleur prix.
- **Relation** : elle monte chaque année où l'accord est tenu.
- **Corrections** : estimation de la douane perdue recalculée au renouvellement ; ligne éteinte par un fournisseur exclusif signalée.
