# Réserve stratégique nationale : conception (21 novembre 2026)

Tu as dit que c'est le morceau le plus dur qui reste : la réserve elle-même, et surtout **sa condition de fonctionnement** (quand elle se remplit, quand elle se vide). Voici ce qui existe, ce que je propose, et les questions à trancher. Rien n'est codé ; le lot est R8 du plan de reprise.

## 1. Ce qui existe aujourd'hui

| Où | Quoi | Ce que ça fait vraiment |
|---|---|---|
| Vraie base, Transports › Entrepôts | **Réserves des entrepôts** (réglées par le joueur) | Des cibles de logistique : la Société nationale remplit l'entrepôt jusqu'à ce niveau. C'est son stock commercial : il se vend à tout le monde, et les contrats d'export y puisent. |
| Vraie base, Commerce › Politique commerciale | **Stock de sécurité** par famille, en semaines de consommation (0 à 26) | Une cible de plus au port d'arrivée, pour la Société nationale. Même chose : stock commercial, vendu normalement. |
| Vraie base, Société nationale | **Vieux stock** | Ce qu'elle garde 26 semaines sans le vendre part à l'export. |
| Archive | **Réserve stratégique nationale** : une page au Commerce et un plafond annuel aux Finances | Un plafond « préparatoire » : aucun achat, aucun stock, aucune règle. L'archive écrit elle-même que « les règles d'achat, de retrait et de rotation restent à définir ». |

Il n'y a donc **aucune vraie réserve** : tout stock de l'État est un stock commercial de la Société nationale, qui part dès qu'on le demande.

## 2. À quoi elle sert

Un stock qui appartient à l'État, **qu'on ne touche pas en temps normal**, pour passer un choc :

- **une rupture** : la route d'Aarin fermée par la guerre, un navire qui tarde, un port plein, un fournisseur qui ne livre pas, une famille d'importations fermée ;
- **une famine** : la couverture alimentaire sous 80 % (le seuil de famine du jeu) ;
- **une flambée des prix** : le prix intérieur qui s'envole.

Plus tard : nourrir les troupes en guerre (Défense), tenir un blocus.

## 3. Ce que je propose

### Qui la tient
L'État : le **Commerce** la gère, le **Trésor** la paie. C'est un stock à part, marqué « réserve de l'État » dans les entrepôts, jamais vendu aux commerçants, jamais exporté, et il ne compte pas comme stock libre (sinon le pays n'importerait plus rien, d'après la règle « le stock du pays d'abord »). Elle existe dès que le Commerce est fondé (3e mois), sans bâtiment propre : elle prend de la place dans les entrepôts, au plus près de la population.

### Quels biens
Au départ : **vivres, outils, planches**. Le joueur peut en ajouter d'autres (tout bien qui se stocke). Pour chaque bien, une **cible en semaines de consommation du pays** (0 à 26), comme l'actuel stock de sécurité, qui s'y fond (un seul réglage, une seule page).

### Comment elle se remplit
Chaque semaine, tant qu'un bien est sous sa cible et que le plafond annuel le permet, l'État achète, dans cet ordre :

1. **les invendus des producteurs du pays** quand ils dépassent 6 semaines de ventes (le haut de la bande des prix), au prix intérieur : la réserve devient l'acheteur des surplus, ce qui soutient les producteurs au lieu de les pousser à licencier (et amortit l'oscillation des prix et des effectifs : lot R10) ;
2. **le stock de la Société nationale**, au-delà de ce que l'État attend pour ses chantiers, à son prix ;
3. **l'importation par la Société nationale** (licence d'importateur), seulement pour un bien que le pays ne produit pas assez, et selon le régime de sa famille (fermé : rien).

Garde-fou : jamais d'achat quand le bien manque déjà (stock libre du pays sous 2 semaines, ou prix en hausse) : la réserve ne doit pas créer la pénurie qu'elle combat. Au plus un huitième de l'écart à la cible par semaine.

### Quand elle se vide : la condition de fonctionnement
Pour chaque bien, le déblocage part **seul** quand une de ces conditions tient :

| Condition | Seuil proposé | Quantité débloquée chaque semaine |
|---|---|---|
| **Rupture** | stock libre du pays (hors réserve) sous 2 semaines de consommation, et rien qui arrive dans ces 2 semaines | de quoi revenir à 2 semaines |
| **Famine** (vivres) | couverture alimentaire sous 80 % | de quoi revenir à 100 % de couverture |
| **Prix** (désactivée par défaut) | prix intérieur au-dessus de 125 % de sa moyenne sur 12 mois | de quoi ramener la couverture des producteurs à 2 semaines |

Le déblocage s'arrête 2 semaines après la fin de la condition. Il fait une alerte « Urgent » (« Réserve débloquée : vivres, rupture ») et une ligne au journal et au journal des choix. Le joueur peut aussi **débloquer à la main** (un bouton, avec la quantité) et **suspendre** le déblocage automatique d'un bien.

### À quel prix elle sort
L'État vend à la Société nationale, qui distribue comme d'habitude (commerçants, comptoir de dépannage, chantiers). Prix proposé : **le coût d'achat moyen**, pas le prix du marché du moment : la réserve fait baisser le prix dans la crise, et le Trésor récupère ce qu'il a avancé, sans gagner sur la pénurie.

### Les vivres vieillissent
En attendant les biens périssables (lot R10), une **rotation** : chaque mois, un douzième des vivres de la réserve est vendu à la Société nationale au prix du marché et racheté par la règle de remplissage. Le stock a donc au plus un an. Autre possibilité, plus simple : une perte de stockage (1 % par mois) sans rotation.

### Dans les comptes
Un achat de la réserve est une **dépense en capital** (l'État achète un stock qu'il garde) : elle se finance par la trésorerie ou les obligations, jamais par le crédit de trésorerie (« pas de court pour du long »). Une vente de la réserve est une recette en capital. La réserve se lit à sa valeur d'achat, à Finances › Synthèse. Le **plafond annuel** reprend celui de l'archive (Finances › Budget, trois modes : valeur, part des dépenses publiques, part du PIB), comme le robinet des entreprises publiques.

### Une page
Commerce › **Réserve stratégique** : par bien, le stock, la cible, la couverture en semaines, l'état (se remplit, pleine, débloquée et pourquoi), les achats et les déblocages de l'année, les réglages (cible, déblocage automatique, seuil des prix). Le Gouverneur n'a qu'une alerte et un lien.

## 4. Questions

1. **Ce qu'elle protège** : la rupture, la famine et les prix, ou seulement une partie ?
2. **Déblocage** : automatique avec alerte, plus un bouton manuel (ma proposition) ; ou un dossier à accepter à chaque fois ?
3. **Seuils** : rupture sous 2 semaines, famine sous 80 %, prix au-dessus de 125 % de la moyenne : d'accord ?
4. **Achats** : d'abord les surplus des producteurs du pays, puis la Société nationale, puis l'importation : d'accord ?
5. **Prix de sortie** : le coût d'achat (ma proposition) ou le prix du marché du moment ?
6. **Vivres** : rotation d'un douzième par mois, ou perte de stockage de 1 % par mois ?
7. **Stock de sécurité** de la politique commerciale : le fondre dans la réserve (une seule cible par bien) ?
8. **Biens au départ** : vivres, outils, planches ?
9. **Prérequis** : dès que le Commerce est fondé, sans bâtiment propre ; ou un bâtiment à bâtir (un « magasin de l'État ») ?
