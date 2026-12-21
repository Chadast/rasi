# Le parapheur (conception, à partir du 29 novembre 2026)

Statut : **conception en cours, aucun code.** Ce document ne garde que les décisions de l'auteur ; la conception se fait dans la discussion. Origine : la partie de l'auteur de 1860 à 1876 (`PLAN_REPRISE.md`, R14) et son retour du 29 novembre.

## Ce qu'est le parapheur

- C'est **la mise à jour de l'espace des recommandations** d'aujourd'hui, pour la qualité de jeu, **pas un bureau général**. Il remplace la pile de fiches du bureau du Gouverneur (14 fiches aujourd'hui : alertes, dossiers, licences, missions urgentes, objectifs, recommandations…).
- C'est le **nouvel espace de jeu** : ce qui demande une décision arrive sous forme de pièce, une à la fois, rangée par priorité. On peut toujours aller lire soi-même ce qu'on veut dans les ministères.
- Il va bien plus loin que les recommandations : à terme, le long terme (directives sur 3 ans, plans quinquennaux), les questions transversales et la politique passent par lui. Son interface doit pouvoir accueillir ces mécaniques **sans devenir une charge de plus**.
- Point de départ : le parapheur de la Défense (lot R13b : pièces numérotées, en-tête, décisions Approuvé, Ajourné, Rejeté).

## Direction artistique

- **Celle du jeu** : archives, colonisation, 1860-1960, tropiques (gravure, papier, encre, chemises cartonnées). Cible générale de l'auteur : à mi-chemin entre Victoria 3 (gestion macro et micro), TheoTown (visualisation de ce que l'administration bâtit) et Suzerain (immersion, et un jeu lisible pour des joueurs peu technocrates, utile pour la politique à venir).
- Le récit visuel de tout le jeu viendra plus tard.

## L'écran

- Aujourd'hui l'écran a trois parties : la liste des bureaux à gauche, la carte au centre, et à droite le rapport de la case et le **Journal général**.
  - **Le rapport de la case n'est plus permanent** : il s'ouvre quand on clique sur une case. L'aperçu de la case sera retravaillé plus tard, dans une séance à lui.
  - **L'image dans l'image, c'est le Journal général** : une petite fenêtre en bas, qu'on peut déplacer, et qui reste à l'écran partout, même dans les tableaux.
- Quand on entre dans le parapheur, **il prend tout l'écran** : on ne voit rien d'autre.
- **En haut, on passe d'une pièce à l'autre** : une flèche à gauche, une flèche à droite, et au milieu la pièce en cours (son numéro sur le total, son titre). Il peut y avoir 9, 10 ou 15 pièces : pas de rangée d'onglets.
- **Trois zones** :
  1. **Un tiers pour la visualisation** : ce dont il s'agit, les explications techniques (par exemple une carte des cases concernées, un bilan, une courbe).
  2. **Au centre, le texte** : tout ce qu'on dit au joueur ; **en bas, la proposition** et les décisions.
  3. **De l'autre côté, les parties prenantes** : toutes les personnes et tous les acteurs concernés, leur position et un résumé de leur position, avec leurs données.

## Le rythme

- **Une note trimestrielle de chaque ministère**, à lire : où l'on en est, quels sont les objectifs. Tous les trois mois, le joueur a quelque chose d'important à lire.
- **Les demandes groupées et réglées à date fixe** (exemple : les concessions) : les demandes du mois s'accumulent et se règlent toutes le 15 ; ce jour-là, une seule pièce apparaît avec son délai de lecture ; le dernier jour du délai, la partie s'arrête et ouvre le parapheur sur elle.
- Les événements importants arrêtent l'horloge (le renouvellement d'un contrat international d'abord : lot R14).

## Le bureau du Gouverneur, fiche par fiche (retour du 29 novembre au soir)

Principe : **on surveille, on ne gère pas au jour le jour.** À 20 000 habitants, le bureau montre déjà 161 alertes ; à terme, le pays en aura 300 000. Ce qui n'appelle pas de décision ne doit pas s'empiler.

- **Alertes** : elles restent, mieux conçues. Si cette meilleure conception les fond dans le parapheur, c'est bien.
  - Un **chantier bloqué** dit la vraie cause, par la chaîne du bien qui manque : absent du pays et pas commandé ; commandé, mais encore en mer (date d'arrivée) ; arrivé dans le pays, mais mal acheminé ; sur place.
  - Exemple : « manque d'outils » alors que 10 000 caisses sont en mer n'apprend rien.
- **À surveiller** (une centaine : stocks, entreprises privées en perte, transports en attente…) : remplacé par des **rapports périodiques**, par exemple sur la santé du secteur privé ou sur le logement. Leur contenu reste à concevoir.
- **Demandes des ministères** et **recommandations** : deviennent les pièces du parapheur.
- **Mécontentement** et **loyauté des ministères** : une seule bannière.
- **Archives** : deux parties.
  - **Décisions prises**, année par année : chaque pièce signée, ce qu'elle disait, le choix fait et ses conséquences.
  - **Le rapport annuel.**
- **Fondation de l'État** : rejoint le Journal officiel.
- **Sauvegarder, Charger, Exporter, Journal des choix, Importer, Nouvelle partie** : regroupés dans un menu, parce qu'aujourd'hui ces boutons sont trop exposés (une partie a failli être supprimée par erreur).

## Le ton

- **D'abord un langage administratif**, comme la Défense.
- Plus tard, avec les personnages : un **référentiel de personnalités** donnera à chacun sa propre langue.

## Retour du 1er décembre 2026 : « le parapheur est horrible »

Constat, dans une partie de test avancée de 6 mois : 26 pièces.
- **Une pile sans sommaire** : on passe les pièces une à une avec les flèches. Ce qui est à décider (concessions, recommandations) est mêlé à ce qui est à lire (7 échéances du Mandat, 4 notes trimestrielles).
- **Des doublons** : une recommandation qui revient chaque mois s'ajoute à l'ancienne au lieu de la remplacer (« Le port de débarquement se remplit » en mars et en juillet). Cela fait 7 doublons sur 14 recommandations.
- **Trois colonnes presque vides** : la « Situation » montre des chiffres sans rapport avec la pièce, et les « Parties prenantes » une seule ligne la plupart du temps.
- **L'objet est dit trois fois**, et le tableau sous le texte répète le texte.
- **Une recommandation n'est pas une décision** : « Suivie » veut dire aller faire la chose ailleurs, puis revenir.

Maquette montrée à l'auteur, qui l'aime bien :
- à gauche, la pile en deux parties, « À décider » et « À lire » (les notes du trimestre en une liasse, les échéances du Mandat en une pièce) ;
- au centre, la pièce comme une feuille (en-tête du ministère, tampon, texte court, un seul visuel utile) ;
- les avis en marge, dans la feuille ;
- en bas, le visa, avec une vraie proposition et trois décisions : approuver, ajourner, rejeter.

L'auteur trouve que, faite ainsi, « ça remplit tout ».

**Décision.** L'auteur voulait d'abord jouer une partie de 20 ans en État producteur, puis il a changé d'avis le même jour : « fais l'update, le parapheur me donne la paresse ». La maquette est codée au lot BV4-8 (`PLAN_REPRISE.md`). Les outils de l'État producteur, qui demanderont au parapheur bien plus que cette maquette, viendront après sa partie.

## Plus tard (à concevoir)

- Les **niveaux de délégation** (ce que le ministre décide seul, ce qui remonte) : toute une conception à faire.
- Quelles informations de chaque ministère mènent au parapheur ; les **parapheurs des questions transversales**.
- Le **ministère de la Communication** : le Journal officiel et le journal du pays.

## Refonte des 20 et 21 décembre 2026 (remplace ce qui précède)

Décisions prises avec l'auteur les 20 et 21 décembre 2026, avant tout code. Les maquettes validées sont dans `docs/maquettes/parapheur/` (images 1440 × 900). Rien de ce document n'est encore codé, sauf mention.

### Le but
- Rendre le jeu jouable par d'autres (version publique visée en janvier 2027). Le parapheur centralise l'espace du joueur : presque toutes ses actions s'y font. Le jeu doit « réfléchir la moitié du jeu » pour lui.
- Hiérarchie : **parapheur** (presque toutes les actions) → **Chantiers** (bâtir ce que le parapheur ne propose pas) → **Cabinet** (informations essentielles de tous les ministères, archives des décisions majeures) → **ministère** (le détail ; on peut y lancer des chantiers).
- Le bureau du Gouverneur devient le parapheur seul ; prospection, offres rapportées, alertes, mandat, journal officiel et archives passent au Cabinet. La bannière mécontentement et loyauté disparaît.

### La page
- Une page comme un ministère, dans le cadre du jeu (bandeau du haut, liste des ministères à gauche pour en sortir), pas un écran plein supplémentaire. Le parapheur arrête le temps tant qu'il est ouvert.
- Les sujets sont des onglets (Alimentation, Emploi, Chantiers publics, Production, Commerce extérieur, Tutelle…), avec le nombre de pièces ; navigation pièce par pièce (◀ ▶).
- Chaque pièce reprend le bon de commande : à gauche la carte (une lettre du ministre, « Monsieur le Gouverneur, … », en courts paragraphes, avec des lignes là où elles lisent mieux), à droite ce qu'on peut faire (une option = un bloc avec une phrase, son moment, son coût, « Retenir »), puis les Totaux et le bouton final. Pas de vide en bas : l'espace se répartit entre les sections ; les Totaux s'étirent.
- Peu de chiffres : « c'est un jeu, pas un travail ».

### Les sortes de pièces (une allure chacune)
| Sorte | Bandeau, papier | Bouton final | Maquette |
|---|---|---|---|
| Dépêche urgente | carmin, carte encadrée, « à traiter avant le … » | Donner l'ordre | 01 |
| Rapport mensuel | bleu de Prusse, papier ligné, trois grands chiffres, leviers proposés | Lu, appliquer / Lu, rien à faire | 02 |
| Rapport de fonctionnement | vert, papier de cahier à marge rouge ; point sur 6 à 9 mois, à lire, aide à prendre en main le jeu ; pas de leviers | Lu | 03 |
| Note de prospective | ocre, papier quadrillé, une courbe (ce qu'il faudra / ce qu'on peut fournir), date limite encadrée, voies possibles | Engager | 04 |
| Budget | noir : demande budgétaire d'un ministère, session budgétaire | Accorder / Réduire / Renvoyer avec une consigne | 05, 06 |
| Diplomatie | violet : offre entrante, mission (offre sortante), renégociation, accord commercial, réponse d'un pays | Envoyer nos conditions / Envoyer la mission / Tenter le tour suivant | 08 à 12 |
| Tutelle | vert d'eau : rapport du Gouverneur à la Commission, chaque janvier | Remettre le rapport | 13 |

### Ce qui ne va pas dans le parapheur actuel
Pièces pas en pleine page ; neuf genres dans une seule file, sous la même forme ; pièces mal dessinées ; seulement Accepter, Reporter ou Refuser une proposition déjà écrite.

### Orientations par sujet et par ministère
- Penser par sujet : quel sujet, qui intervient, pour quelle question (ex. postes vacants : immigration, mais aussi productivité agricole ; santé : savon, eau, recrutement, formation, infrastructures).
- La prospective suit des trajectoires : position actuelle, courbe actuelle, courbe à 3-5 ans, ce qu'on fait pour l'écart, avec des tests de résistance (ex. vivres −20 %). Consortium avec un ministère qui mène : marché du travail = Économie avec l'Intérieur ; productivité = Recherche.
- Grande priorité publique tous les 5 ans ; les ministères alignent leurs efforts sur ce KPI.
- Camps : un camp reste (bidonville), démonté seulement à la construction d'un bourg ; plus de pièce.
- Chantiers : un point mensuel (Travaux publics avec un service de la statistique), pas une annonce par chantier ; dépassements de coût dedans ; le plafond face à la capacité (techniciens).
- Alertes : elles viennent au parapheur, deviennent des notes du ministère de tutelle, disent quoi faire à court, moyen et long terme et l'étendue du danger.
- Recommandations : trier ce qui devient rapport, prospective, ou disparaît.
- Note trimestrielle du Cabinet : vue globale, visuelle (exécution du budget et du programme, ce qui est anormal).
- Réglages permanents : les notes ministérielles en discutent et proposent une voie.
- Défense : pas de parapheur propre ; elle entre dans celui du Gouverneur.
- Entreprise publique en perte : pièce à reconstruire ; stratégie par entreprise (laisser place au privé, besoin public, fournisseur d'une industrie).
- Offres des pays : négocier, ou donner les directives de négociation, depuis la pièce ; la pièce dit ce que le contrat pèse (ports, production, prix intérieurs) ; les ministères demandent ensuite de bâtir par des notes.
- Licences : moteur à revoir (un seul importateur public) ; balance commerciale détaillée à ajouter au Commerce.

### Le budget
1. **1er septembre** : une demande par ministère (bilan, fonctionnement demandé, objectifs et chantiers, ce qu'il abandonne s'il reçoit moins) ; districts dans le même tableau ; échéances de la Commission d'office.
2. **Début septembre** : note de cadrage des Finances (recettes, dette, emprunt possible, enveloppe, avis) ; **les Finances proposent tous les plafonds** (Travaux publics, recherche, réserve stratégique, entreprises publiques).
3. **Septembre** : accorder, réduire, renvoyer avec une consigne ; réponse en 1 à 2 semaines ; compétence du ministre et loyauté.
4. **Octobre** : conférence budgétaire (l'écran actuel des objectifs, nourri par ce qui est accordé).
5. **Validation attendue au 1er novembre**, possible jusqu'en janvier ; tant que le budget n'est pas validé, l'ancien s'applique, et la tutelle le note.
6. Préparation, démarrage au 1er janvier.
- Les curseurs de budget des ministères et les modes de plafond disparaissent : le montant voté les remplace.

### L'accord commercial (refait)
Voir `docs/AUDIT_ACCORD_COMMERCIAL.md`.

### Découpage prévu
1. Squelette : page, sujets, expéditeurs, Défense fondue, camps sans pièce, alertes au parapheur, tri du bruit.
2. Affaires courantes au gabarit d'urgence, point mensuel des chantiers.
3. Rapports : rapports échelonnés, note du Cabinet, balance commerciale.
4. Prospective : moteur de projection, premières notes.
5. Entreprises publiques : lettres de mission, notes de gestion.
6. Commerce extérieur : offres et négociation, licences de durée, accord commercial.
7. Session budgétaire, grande priorité publique.

### Au fond de la file
Finances publiques (sections, familles de dettes, instruments du Trésor envers les sociétés publiques) ; une banque ; le rapport à la tutelle (Commission qui écrit, inspecte, tient la dotation, négocie ; mandat qui évolue vers l'autonomie) ; la loi pluriannuelle.
