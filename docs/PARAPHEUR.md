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
