# V4 : la mise à jour du capital (cadrage, 22 novembre 2026)

Statut : **conception en cours, aucun code.** Ce document rassemble ce qui existe et ce que l'auteur a déjà dit ; la conception se fait dans la discussion, et seules les décisions validées y sont écrites. Les lots qui en sortiront suivent la série R (un seul programme de lots), après la conception.

## But

Le modèle complet du capital : fortunes personnelles, épargne du pays, banque, fonds propres des sociétés (`V3_CHOIX_FONDATEURS.md`, début). Principe déjà posé :

- L'épargne du pays (la réserve privée) agit comme une banque : elle se prête (obligations, crédits aux sociétés). Elle n'est, au bout du compte, que l'argent des salariés.
- Les fortunes personnelles (propriétaires fondateurs, chefs d'entreprise, commerçants, techniciens d'Irin) sont en espèces, **non déployées** : elles dorment tant que leur propriétaire ne les investit pas lui-même (fonder une société, apporter du capital, garantir un chantier). Elles ne se prêtent pas.

## Ce qui existe déjà (à garder ou à remplacer)

- **Épargne des ménages** : 5 % du panier ; elle forme la réserve privée, qui finance les prêts aux sociétés (`REGLES_DU_JEU.md`, « Ménages et commerçants »).
- **Financement privé (R3)** : dossier de l'investisseur, décision un mois plus tard ; prêt sur 36 mois à mensualité fixe ; trésorerie protégée ; remboursement anticipé décidé par la société (la moitié du bénéfice après impôt) ; agrandissements avec provision de 10 %.
- **Faillites et friches** : rachat des stocks à 50 %, reprise à 40 % du coût.
- **Dividende** de 25 % et distribution exceptionnelle (R1) ; Participations publiques et répartition annuelle de l'excédent de l'État (50 % dividende, 30 % expansion, 20 % réserve).
- **BTP** : capital exigé (10 % du plafond de la classe, caution de 5 %) pour monter d'une classe et répondre à un appel d'offres.
- **Or et épargne apportée** par actif à l'arrivée (colons 300, migrants 100, contractuels rien).
- **Négociants** : code présent, fonction en pause (`MERCHANTS.negociants: false`).

## Ce que l'auteur a déjà demandé pour cette mise à jour

- Le prêt d'un ranch privé (particularité provisoire du lot R5) est remplacé par le modèle du capital.
- Une société qui ne rembourse pas : conversion de sa dette en capital (l'épargne devient actionnaire), ou relance du solde à 8 % à la fin des 3 ans.
- Les négociants : un commerçant qui grandit, affrète un navire entier et achète aux usines ; la taille d'un « navire entier » est le capital qu'il faut (`AUDIT_CHAINE_COMMERCIALE.md`, point 4). Le reste de R12 (prévisions, commandes groupées) est un lot à part.
- Les ateliers à une seule équipe qui passent à 0 quand leurs ventes baissent ; le seuil d'expédition de 1 t qui bloque les petites productions (huile, savon) : à concevoir avec l'échelle des entreprises.
- La vente libre des titres fonciers vient avec le capital (`V3_CHOIX_FONDATEURS.md`, régime foncier).
- Plus tard aussi, la mise à jour de la Société nationale (son stock commercial, le stock de sécurité de la politique commerciale).
- « La mise à jour générale des entreprises et du capital » (`V3_CHOIX_FONDATEURS.md`, BTP) : groupement d'entreprises pour un gros chantier, qualification par marché.

## Périmètre et ordre de travail (l'auteur, 22 novembre)

La mise à jour du capital est **la financiarisation de l'économie**. Rien de cela n'a été fait en v3. Ordre voulu :

1. **Lecture des flux financiers** : mieux voir qui paie qui, où va l'argent.
2. **Bancarisation** : l'épargne se comporte comme une banque. Pas une banque formelle : on modélise son fonctionnement (collecte, prêts, risque, remboursement).
3. **Cession d'entreprises par l'État**, puis **conglomérats**, et la manière dont on modélise l'**obtention des licences**.
4. **Entreprises du BTP** (qualification, groupement, appels d'offres : `V3_CHOIX_FONDATEURS.md`, « À tester en v3, sur le BTP »), une fois les conglomérats faits.
5. **Négociants** (le capital d'un navire entier ; voir plus haut).
6. **Dividende** : déjà fait pour l'essentiel (R1, répartition de l'excédent de l'État) ; à reprendre dans le nouveau modèle seulement.
7. **Districts** en dernier : leurs recettes, services, budget et emprunts sont décrits dans `V3.md` (lot 7) mais n'ont aujourd'hui **aucun effet** (`REGLES_DU_JEU.md`, « Districts »). Ils aideront à la gestion quotidienne, notamment des marchés.

## Ce qui en découle

- **PPP** : possibles une fois tout cela fait. Avec eux apparaissent l'**huilerie moderne** et le **chemin de fer**.
- **Compagnie maritime** : pas maintenant.
- **Réformes** : question politique, mise à jour suivante. Une réforme, c'est le passage d'une manière de fonctionner choisie à une autre.
- **Refonte de l'interface de gestion quotidienne** : après tout cela, quand le public, le privé et la diplomatie auront chacun un début complet. L'espace du Gouverneur est trop touffu et sera refait en entier.

`V3.md` classait l'ouverture de capital, les cessions et les conglomérats en v5 : cette décision les ramène dans la v4.

## Décisions de conception : flux, ménages, épargne-banque (l'auteur, 22 novembre)

**Lecture des flux** : secteur par secteur (qui est endetté, de combien, envers qui). Elle se lit à la **Veille économique**, pas aux Finances : les Finances auront leur propre audit page par page, plus tard.

**Société de distribution, Société de transport et, bientôt, Société d'entreposage** restent des **entreprises publiques**. Seules leurs pages changent : celles des ministères concernés n'apportent rien (une page du Commerce où il suffit d'un bouton pour recapitaliser, une page de la Société de transport qui ne permet rien). Leur suivi vient à la Veille économique, avec celui des autres entreprises publiques. Cela allège les ministères.

**Ménages : une fiche de paie globale** au lieu d'un compte unique qui additionne des choses différentes (épargne, réserve de la dette locale, salaires à dépenser, loyer). Elle montre : le salaire, le salaire global, le salaire net d'impôt (le « salaire à dépenser »), la distribution de ce net sur chaque poste de dépenses, et des notes là où ça coince (revenu insuffisant pour tel poste, tel poste qui prend trop de place, avec la raison).

**L'épargne est la banque** (modélisée, pas une banque formelle). La réserve de la dette locale est remplacée par un modèle **par paliers** :

1. **Épargne de secours** : un nombre de mois de dépenses courantes (ou de salaire) à garder.
2. **Épargne sûre** : seulement les obligations du Trésor et les obligations à court terme des conglomérats, jamais d'une entreprise privée prise seule.
3. **Épargne à risque intermédiaire** : seulement de l'obligataire, pas les bons de trésorerie.
4. **Part variable, superflue** : va n'importe où, avec une préférence pour le capital (participations publiques, participations au capital).

Dépend des conglomérats (étape 3 de l'ordre de travail) pour les obligations de conglomérat ; les paliers du Trésor et des obligations existantes peuvent venir d'abord.

## Décisions de conception : cessions, restructuration (l'auteur, 22 novembre)

**Ce que l'État peut céder** : tout ce qu'il peut faire.
- **Un ou plusieurs sites** : soit un *spin-off* (les sites forment une nouvelle société), soit une vente d'un acteur à un autre.
- **Une entreprise entière** : vente complète.
- **Une part du capital** d'une entreprise, ou d'une entreprise issue d'un spin-off.

**Qui peut acheter** : tout le monde.
- Les **fortunes personnelles**. La liquidité des fondateurs est mise dans **leur conglomérat** ; ce qui s'affiche d'eux est leur **fortune attitrée** (ce qu'ils valent).
- Un **conglomérat** : c'est une entreprise. Un chef d'entreprise qui lance plusieurs entreprises les retrouve sous la même bannière (par exemple une pêcherie et une conserverie) : c'est un conglomérat de fait. Un conglomérat peut racheter des parts.
- **L'épargne** (palier à risque de la banque).
- **États étrangers** : seulement leurs **offres d'achat** sont modélisées pour l'instant. Les investisseurs étrangers viennent avec la diplomatie.

**Comment** : on commence par une **enchère au meilleur offrant**. Une cession est une décision hautement politique : le choix du vainqueur n'est donc pas purement mécanique. Une cession complète suit un **protocole sur 6 mois** (à concevoir ; aucune trace d'une proposition écrite dans les documents). La cession **par règle** (sans micromanagement) viendra après.

**Restructuration** : défaut actuel des techniciens, par exemple trois pêcheries séparées ne peuvent ni monter de niveau ni s'améliorer. Une option de **fusion de trois entités en une seule**, avec des **coûts de capital**, le permet ; c'est elle qui ouvre l'application de nouvelles technologies.

### Protocole d'une cession (l'auteur, 22 novembre)

- **Ministères impliqués** : Finances, Veille économique et le ministère de tutelle de l'entité cédée.
- **Premier mois : annonce et préparation.** Les actifs sont repérés et choisis, l'évaluation est faite ; l'État annonce le projet **dans le mois**. En l'annonçant, il **annonce le prix** et **ouvre les propositions**.
- **Actions** : une entreprise se vend toujours sur la base d'un capital divisé en **100 000 actions au moins** (c'est le nombre minimal d'actions auquel on peut la diviser ; plus est possible).
- **Valorisation** : par le **PER** (rapport cours/bénéfice). L'auteur propose 3 ; le choix revient à la conception, avec la condition qu'il ne soit **pas très élevé**.
- **Deux mois d'offres** : tous les acteurs peuvent proposer.
- **Conclave** : l'État choisit. Une **fiche d'allocation aux Finances** : tel acteur a demandé 10 points du capital, l'État peut lui en donner moins ou autre chose. Puis la cession est libérée.

### Précisions du protocole (l'auteur, 22 novembre)

- **Prix plancher** : l'État ne vend pas sous sa valeur calculée.
- **Fiche d'offre** : elle indique notamment les points demandés (le reste du contenu n'est pas encore tranché).
- **Valeur d'un site en perte** : la valeur comptable des actifs (le PER ne vaut pas sur une perte).
- **Plafond par acheteur** : à expliquer à l'auteur avant décision.
- **Action spécifique** (veto de l'État après la cession) : reportée, pas d'utilité pour le moment.
- Les autres propositions (clauses de la cession, offre d'État étranger, produit de la vente, suivi des participations, cession ratée) ne sont pas encore tranchées.

## Ordre de travail révisé (l'auteur, 22 novembre)

Il faut savoir ce qu'est un conglomérat avant de concevoir les cessions. Nouvel ordre : 1 flux et bancarisation (conçus), **2 introduction au conglomérat**, 3 cessions (et licences), 4 négociants, 5 districts ; le BTP s'insère après les conglomérats comme prévu. Les PPP, les réformes et la refonte de l'interface suivent.

## Produit de la mise à jour (l'auteur, 22 novembre)

Chaque mise à jour apporte de nouveaux produits. Pour celle-ci : le **coton et l'industrie textile**, voisins du cuir déjà présent avec l'élevage.

## Le conglomérat (l'auteur, 22 novembre)

**Naissance.** Un entrepreneur lève de l'argent auprès de la banque d'épargne et lance une entreprise. Quand elle a fini de payer ses arriérés, il peut vouloir s'étendre et investir ailleurs. **Dès qu'il a deux entreprises, il est un conglomérat** : ses entreprises passent à une **caisse commune**.

**À quoi ça sert : l'intégration verticale.**
- **Sauter la marge d'un intermédiaire** : un ranch qui consomme beaucoup de vivres a intérêt à acheter une entreprise vivrière pour ne plus payer ses 15 % de marge ; il a aussi intérêt à acheter un abattoir, ce qui lui crée un débouché pour son bétail.
- **Comptabilité de groupe** : les entreprises du conglomérat se vendent leurs produits **au prix de revient** ; elles peuvent bâtir des entrepôts pour stocker seulement leurs propres produits. **L'impôt est payé à l'échelle du groupe.**
- **Restructurer pour débloquer de la valeur** : par exemple racheter trois fermes de la même case et les fusionner pour monter de niveau (voir « Restructuration »).

**Un poids de management** limite la taille : sans lui, la montée des revenus serait sans fin. Sa forme est à concevoir.

**Le conglomérat agit lui-même sur le marché des titres** : il peut acheter des parts, demander à un autre propriétaire de lui céder un site (« cette ferme, je la veux »), et **ouvrir son propre capital** pour financer un investissement.

**Capital et États étrangers** : l'entrée d'un État étranger au capital d'un conglomérat, **au-delà de 5 %**, doit être validée sur demande du ministère des Finances.

**Noms** : fini les « ferme privée F17 ». Un site porte le **nom de son propriétaire**, le **nom anglais du secteur** et un numéro avec une lettre, par exemple « James Wood 18A », « 18B ».

### Ce que le jeu garde des propriétaires aujourd'hui (vérifié dans le code, 22 novembre)

- Chaque chef a une **fortune**, donnée affichée seulement, tirée au hasard à la création (`sim_labor.js` : 1 500 à 9 500 pour une société privée) ; elle ne bouge pas.
- Ce qu'une société privée verse à ses propriétaires va dans **une caisse unique** de tout le groupe des fondateurs (`state.ownersCash`), pas à un propriétaire précis.
- Après le remboursement du prêt, le journal dit que les propriétaires « peuvent réinvestir l'épargne dans une autre affaire », mais aucune mécanique ne suit.

Des conglomérats distincts, chacun avec sa caisse commune et sa fortune, demandent donc **une caisse par propriétaire**, qui n'existe pas encore.

### Acquis des lots précédents qui touchent le conglomérat (`V3_CHOIX_FONDATEURS.md`, Travaux publics)

- Le BTP est le prototype du conglomérat : une entreprise de travaux peut posséder entrepôts, scieries, coupes de bois, briqueteries et ateliers d'outillage, et bâtir ses propres sources de matières premières comme sites de société privée.
- Dépôts et charrettes propres aux entreprises (facultatifs, politique de gestion des risques) : prévus à la mise à jour des entreprises.
- Groupement de plusieurs entreprises pour un gros chantier (règles jamais définies) ; fusion de deux entreprises, dont les propriétaires deviennent copropriétaires.
- **Le levier de l'État est une règle, pas un clic** : par exemple autoriser ou non une fusion au-delà d'une part de marché. C'est la deuxième borne, à côté du poids de management.
- Aucun code BTP n'est sur `main` : conglomérats d'abord, puis BTP, ne casse rien.

Le **poids de management** n'a jamais été conçu ; aucune règle précise n'existe.

### Précisions (l'auteur, 22 novembre, suite)

- **Valoriser toutes les entreprises du jeu**, publiques comprises : il faut choisir une méthode, et la montrer par un **cadran** (indicateur de valeur) sur la fiche de l'entreprise. Prérequis des cessions et des offres.
- **Trois comportements de conglomérat** :
  1. **Le dominant** : veut être le premier d'un secteur, soit par l'intégration verticale seule (être premier verticalement sur les firmes privées d'une filière), soit par l'intégration horizontale et verticale, pour débloquer de la valeur. Ce sont les deux formats « corrects » d'intégration.
  2. **Le créateur de valeur** : il prend une entité, investit massivement, la rend meilleure, puis la **revend**. Il n'est là que pour maximiser la valeur.
  3. **Le financier** : il ne prend que des **participations minoritaires** et ne veut ni contrôler ni gérer. Il achète dans un spin-off de l'État ou une ouverture de capital.
- **Chaque fondateur a sa caisse personnelle** : la caisse unique de tous les fondateurs (`state.ownersCash`) disparaît.
- **Poids de management** : l'auteur indique l'avoir réglé avec la session R3 ; la piste retenue est celle de cette session (un chef tient compétence + 1 entreprises à pleine efficacité, au-delà chaque entreprise de plus retire quelques pour cent au groupe, compensés par un directeur D par tranche de deux entreprises). À confirmer à la conception.

### Valorisation et intégration par secteur (l'auteur, 22 novembre, dernière série)

- **Un PER par secteur** (pas un PER unique).
- **Le « cadran » dont parlait l'auteur n'est pas un indicateur de valeur : c'est la propension à faire des intégrations, par secteur.** Pour une entreprise qui fait un produit X : quelle est sa propension à acheter en amont et en aval de sa chaîne ? On ne considère que les chaînes d'intégration économique. Elle règle ce que veulent faire les conglomérats dominants.
- **Textile** : ajouter le coton et l'industrie textile à la mise à jour (voir plus haut, « Produit de la mise à jour »). Question ouverte : une vraie chaîne de produits, ou une simple pression supplémentaire sur un bien existant comme le fait *Workers & Resources*.

### Précisions (l'auteur, 22 novembre, fin de série)

- **PER par secteur** : plusieurs PER, un par secteur (confirmé).
- **Propension à intégrer, par paire de maillons** (dirigée, selon l'entreprise que l'on est) : par exemple, une entreprise de calcaire a-t-elle une propension à aller vers le ciment (qui n'existe pas encore) ? Une entreprise d'argile, à acheter une briqueterie ? Une briqueterie, à acheter une entreprise d'argile ? Chaque lien amont ou aval d'une chaîne a son propre nombre.
- **Chaîne du coton** : trois niveaux, comme l'huilerie (noix de palme, huile, savon) : coton, tissu, puis le produit final de la confection (vêtements) au dernier niveau.
- **Tannerie** : retenue, mais la **confection absorbe aussi ses produits** (le cuir) pour éviter les chaînes parasites.
- **Idée notée, pas pour maintenant** : une industrie sucrière (peut-être trop de produits).

## Expansion : tables des PER et des propensions à intégrer (proposition, à corriger par l'auteur)

Méthode de travail voulue par l'auteur : à partir d'un début d'idée, **la discussion étend l'idée en tables complètes** et l'auteur corrige. Ces tables sont donc des propositions, non des décisions. Les secteurs sont ceux du jeu (`GOOD_SECTOR`) plus le textile ; les maillons sont les 16 types de sites de `FACILITIES` plus les sites nouveaux (en italique).

### Table des PER par secteur

PER = valeur ÷ bénéfice annuel. Plus bas : marge mince, peu de barrières. Plus haut : capital lourd, savoir-faire. Jamais très élevé.

| Secteur | Sites | PER |
|---|---|---|
| Agriculture vivrière | Ferme vivrière | 3 |
| Pêche | Pêcherie | 3 |
| Forêts | Exploitation forestière, Charbonnerie, Scierie | 3 |
| Cultures de rente | Palmeraie, *Plantation de coton* | 4 |
| Élevage | Ranch, Abattoir, *Tannerie* | 4 |
| Mines et carrières | Carrière de calcaire, Carrière d'argile, Mine de fer | 5 |
| Industrie de transformation | Huilerie, Savonnerie, Briqueterie, Bas fourneau, Forge | 5 |
| Textile | *Atelier textile (tissage), Confection* | 5 |

Une entreprise en perte ou de moins de 12 mois n'est pas valorisée par le PER mais par la valeur comptable de ses actifs (décidé).

### Chaînes d'intégration (amont → aval)

1. **Bois** : Exploitation forestière → Scierie (planches) ; → Charbonnerie (charbon de bois) ; combustible de la Briqueterie, de l'Huilerie et de la Savonnerie.
2. **Fer** : Mine de fer → Bas fourneau → Forge ; la Charbonnerie alimente le Bas fourneau et la Forge.
3. **Terre** : Carrière d'argile → Briqueterie. Le calcaire n'a pas encore d'aval (*ciment*, produit à créer).
4. **Palme** : Palmeraie → Huilerie → Savonnerie.
5. **Élevage** : Ferme vivrière → Ranch → Abattoir → *Tannerie* (peaux) → *Confection* (cuir).
6. **Coton** : *Plantation de coton* → *Atelier textile* (tissu) → *Confection* (vêtements, niveau final).
7. **Pêche** : aucune chaîne aujourd'hui (*conserverie* à créer).

### Table des propensions à intégrer

Chaque ligne a deux nombres entre 0 et 1 : **vers l'amont** (l'aval veut posséder son fournisseur) et **vers l'aval** (l'amont veut posséder son client). C'est une **appétence de départ** ; la décision réelle la corrige par la marge de l'intermédiaire sauté, la distance (même case, même district), la taille relative des deux et le poids de management.

| Aval ← Amont | Vers l'amont | Vers l'aval | Raison |
|---|---|---|---|
| Scierie ← Exploitation forestière | 0,7 | 0,3 | 1,25 t de bois brut par tonne de planches |
| Charbonnerie ← Exploitation forestière | 0,8 | 0,2 | 6 t de bois par tonne de charbon |
| Briqueterie ← Carrière d'argile | 0,8 | 0,5 | 2 t d'argile par unité, l'argile n'a pas d'autre client |
| Briqueterie ← Exploitation forestière (combustible) | 0,2 | 0,1 | petite part du coût |
| Bas fourneau ← Mine de fer | 0,8 | 0,5 | 2,5 t de minerai par tonne de fer |
| Bas fourneau ← Charbonnerie | 0,6 | 0,3 | 6 t de charbon par tonne de fer |
| Forge ← Bas fourneau | 0,7 | 0,4 | le fer est son intrant principal |
| Forge ← Charbonnerie | 0,2 | 0,1 | petite part du coût |
| Huilerie ← Palmeraie | 0,9 | 0,6 | noix périssables : la distance impose la proximité |
| Savonnerie ← Huilerie | 0,6 | 0,4 | l'huile est son intrant principal |
| Ranch ← Ferme vivrière | 0,6 | 0,2 | les vivres sont l'intrant essentiel, on saute la marge du vivrier |
| Abattoir ← Ranch | 0,7 | 0,6 | le bétail est son seul intrant |
| *Tannerie* ← Abattoir | 0,8 | 0,4 | les peaux n'ont aujourd'hui d'autre sortie que l'export |
| *Confection* ← *Tannerie* | 0,5 | 0,3 | la confection absorbe le cuir |
| *Atelier textile* ← *Plantation de coton* | 0,8 | 0,6 | le coton n'a qu'un client local |
| *Confection* ← *Atelier textile* | 0,7 | 0,5 | le tissu est son intrant principal |
| *Conserverie* ← Pêcherie | 0,6 | 0,5 | à créer ; exemple de l'auteur (pêcherie et conserverie) |
| *Cimenterie* ← Carrière de calcaire | 0,7 | 0,5 | à créer ; exemple de l'auteur |

Un lien sans chaîne réelle (par exemple Pêcherie et Forge) a une propension nulle : le conglomérat s'y étend alors seulement en **diversification**, par le comportement « créateur de valeur » ou « financier ».

### Reste à concevoir

- **L'équilibre du secteur textile** (production, prix, demande des ménages et des pays, part des vêtements dans les biens de consommation) : dernier élément de la mise à jour, auteur 22 novembre.
- Le **poids de management** (piste de la session R3, à confirmer) et le **plafond par acheteur** des cessions.

### Poids de management : validé, et corrigé (l'auteur, 22 novembre)

La piste de la session R3 est validée (un chef tient compétence + 1 entreprises à pleine efficacité, au-delà chaque entreprise de plus retire quelques pour cent au groupe, un directeur D compensant par tranche). **Mais elle compte mal** : un conglomérat peut détenir trois fermes de niveau 5 en G17 et un ranch, ou un abattoir et une tannerie en F18, sans que le simple nombre d'entreprises dise la charge réelle de gestion.

**Règle corrigée : un manager par secteur et un manager par case.** Le poids se compte par secteur d'activité du groupe et par case occupée, pas par entreprise.

### Poids de management : forme retenue (l'auteur, 22 novembre, après la correction)

**Idée de base** : le groupe a des **filiales sectorielles** (une filiale Tannerie, une filiale Vivres), chacune pouvant s'étendre sur **plusieurs cases**, comme dans le public. Un **directeur** (D) dirige la filiale ; chaque **incarnation de la filiale dans une case** a son manager.

**Règle préférée par l'auteur à la place de ce manager de case** : selon le **nombre de Q** (ouvriers qualifiés) débloqués dans une case, il y a **obligation d'avoir un T (technicien) au-dessus d'eux, par case**.
- Les **bonus des Q se dégradent** au fur et à mesure qu'il y en a plus.
- Un **T crée un bonus global** sur la case.
- **Équilibrage** : une meilleure organisation ne doit pas doubler la production.

Le directeur de la filiale sectorielle est dans l'idée de base ; sa place dans la règle préférée est à confirmer. Voir aussi l'encadrement existant : contremaîtres au-delà de 10 N (`FOREMAN`).

### Poids de management : décision finale (l'auteur, 22 novembre)

- **Un D par filiale sectorielle**, toujours : le directeur manage la filiale.
- **Un T par case**, qui remonte les informations au D. Plus de manager d'incarnation de la filiale dans chaque case (trop compliqué, trop cher).
- S'il faut plus de T, on le verra à l'usage.
- Les bonus des Q se dégradent avec leur nombre, et le T crée un bonus global sur la case ; l'équilibrage évite le doublement de la production (voir ci-dessus).

### Poids de management : chiffres validés (l'auteur, 22 novembre)

Règle de départ de `FOREMAN` conservée pour les Q (au-delà de 10 N, un Q encadre 30 N). À calibrer avec l'outil de partie jouée.

| Règle | Valeur |
|---|---|
| Q sans T dans une case | jusqu'à 3 |
| T obligatoire au-delà de 3 Q | 1 T par case, puis 1 T de plus par tranche de 10 Q |
| Bonus de chaque Q quand il y en a beaucoup | bonus × 1 ÷ (1 + 0,08 × (Q − 3)) au-delà de 3 Q |
| Sans le T exigé | −1 % de production par Q en trop, au plus −20 % sur la case |
| Bonus du T | +3 % de production sur tous les sites de la case |
| Plafond d'organisation par case | +8 % au total (Q, T et D ensemble) |
| D par filiale | obligatoire dès 2 cases |
| Bonus du D | +2 % sur toutes les cases de la filiale |
| Sans le D exigé | −5 % par case au-delà de la première, au plus −25 % |
| Salaires | T 250, D 400 par mois |

Le T compte les Q de tous les sites du conglomérat dans la case.

## Reste à concevoir (état au 22 novembre)

Équilibre du secteur textile ; plafond par acheteur des cessions ; protocole détaillé et clauses des cessions ; licences ; méthode précise de valorisation (valeur comptable, PER par secteur) ; caisse personnelle des fondateurs ; ouverture du capital d'un conglomérat ; puis BTP, négociants et districts.

## Mise en vente de licences (l'auteur, 23 novembre)

À ajouter au lot : **l'État peut mettre des licences en vente.** Exemple de l'auteur : pour **booster la production de bois** (et d'autres), il met en vente des **licences forestières**. Les licences s'ajoutent aux cessions comme second moyen de faire entrer le privé dans une activité de l'État ; elles passent par la même idée d'offres et d'allocation (voir « Protocole d'une cession »).

À concevoir : ce qu'une licence donne (zone, durée, quotas, droit d'exploiter), son prix et sa redevance, qui peut l'acheter (fortunes, conglomérats, épargne), et le lien avec les concessions de forêt, de pêcherie et de palmeraie qui existent déjà comme dossiers du joueur (`V3_CHOIX_FONDATEURS.md`, régime des forêts).

## Trois ajouts à la mise à jour (l'auteur, 23 novembre)

1. **Un moteur comportemental des entrepreneurs.** Les décisions d'un entrepreneur (investir, s'étendre, intégrer, vendre) suivent un comportement, pas seulement un signal de marché. Les trois comportements de conglomérat (dominant, créateur de valeur, financier) en sont le début ; à concevoir comme un moteur commun.
2. **Une industrie des produits laitiers**, parce que le lait peut vite être surproduit (il se perd après une semaine ; les ménages n'en achètent que 10 % de leur besoin, `REGLES_DU_JEU.md`, lot R5). Elle donne au lait un débouché qui se conserve : beurre, fromage. À concevoir avec ses prix et son PER.
3. **Les services urbains.** Il n'existe pas d'industrie des services. Des **indépendants** fourniraient des services (à concevoir : lesquels) aux ménages. Le **marché des services** se modélise comme celui des biens, avec la même idée que les biens de consommation : une demande des ménages dans le panier, une offre, un prix.

Ces ajouts élargissent le périmètre : à placer dans l'ordre de travail avec l'équilibre du textile.

## Expansion des trois ajouts (proposition, à corriger par l'auteur)

### 1. Moteur comportemental des entrepreneurs (première version ; voir « Corrections » plus bas)

Tous les entrepreneurs (chefs d'entreprise, fondateurs, commerçants) décident par le même moteur, chaque mois, avec un **profil** qui change le tri des options.

**Ce que chacun a** (une partie existe déjà : compétence 1 à 5, orientation étatisme ↔ anarchisme, fortune ; le reste est nouveau) :
- un **profil de comportement** : bâtisseur (celui d'aujourd'hui : il monte un site quand un signal le décide), dominant, créateur de valeur ou financier ;
- une **aversion au risque** (0 à 1) et un **horizon** (mois) ;
- une **caisse personnelle** (fortune réelle, qui bouge) ;
- l'**orientation politique** existante, qui devient un frein ou un moteur : un chef proche de l'étatisme achète peu les actifs de l'État, un chef proche de l'anarchisme les achète volontiers.

**Les options du mois** : monter un site, agrandir, intégrer (propension × marge sautée), acheter à l'État (cession ou licence), racheter à un autre propriétaire, restructurer, revendre, distribuer, attendre.

**Le tri** : rendement attendu de l'option rapporté au coût du capital (taux du prêt, 6 %) et au PER du secteur, puis filtré par le profil. Dominant : n'accepte que les options qui renforcent sa filière (propension à intégrer). Créateur de valeur : retient celles qu'il peut revendre plus cher que le PER du secteur dans son horizon. Financier : seulement les parts minoritaires. Bâtisseur : seulement ce que le signal demande. L'aversion au risque écarte les options dont la perte possible dépasse sa caisse personnelle. Le poids de management borne le reste.

**Lisible** : chaque décision (et chaque renoncement) laisse sa raison dans le journal de choix, comme les dossiers de l'épargne d'aujourd'hui.

### 2. Industrie des produits laitiers

Le lait (`milk`) est périssable, local et ne se commerce pas ; un ranch en fait 36 l par tête et par mois, un ouvrier tient 20 têtes (720 l) et les ménages n'en veulent que 10 % de leur besoin. La surproduction est donc structurelle.

- **Nouveau site : laiterie** (secteur élevage, PER 4). Chaîne : **Ranch → Laiterie → produits laitiers** (beurre et fromage, un seul bien). Environ 8 litres de lait pour 1 kg.
- **Nouveau bien : produits laitiers** (kg), **conservable, importable et exportable** (contrairement au lait) : c'est ce qui donne au lait un débouché hors des ménages et hors de la semaine. Prix de départ à calibrer (le lait vaut 0,35 le litre, soit environ 2,8 de lait par kg, plus la transformation).
- **Taille** : une équipe de 2 N traite environ 5 000 l par mois (un ranch de 150 têtes), `max` 4 N.
- **Propension à intégrer** : Laiterie ← Ranch **0,8 vers l'amont, 0,6 vers l'aval** (lait périssable : la distance impose la proximité, comme l'huilerie).
- **Demande des ménages** : une part du budget alimentaire, comme `meatShare` et `oilShare` (à calibrer).
- Les pays étrangers l'achètent par la même mécanique que les autres familles (nouvelle famille dans `FOREIGN_FAMILIES`, consommation et importation par pays).

### 3. Les services urbains

Un **service** est un bien qui ne se stocke pas, ne s'importe pas, ne s'exporte pas et se vend **sur place** (même lieu habité ou même district). Il se modélise comme les biens de consommation : une demande des ménages, une offre, un prix.

- **Demande** : le panier a aujourd'hui `mobility: 0` et 35 % de biens. Proposition : **10 % du panier en services**, pris sur les biens (25 % de biens), répartis ci-dessous. Seuls les lieux habités à partir d'un bourg en demandent en volume.
- **Offre** : des **indépendants de service** (statut nouveau, à côté des cultivateurs). Un indépendant sans terre libre, en bourg ou à la capitale, devient prestataire quand la demande n'est pas servie, avec le même signal que les investisseurs ; revenu informel non imposé comme aujourd'hui (`independentIncomeMonth`). Un service ne se stocke pas : une demande non servie dans la semaine est perdue ou se reporte, selon le service.
- **Prix** : il se règle sur l'offre et la demande du lieu, comme celui des biens (lot R10), sans stock.

Tableau remplacé par la décision « un seul marché de services » plus bas :

| Service | Part du panier | Ménages servis par prestataire |
|---|---|---|
| Réparation et petit artisanat (cordonnier, couturier, forgeron de village) | 3 % | 30 |
| Restauration et gargotes | 3 % | 15 |
| Soins et hygiène (barbier, guérisseur, sage-femme) | 2 % | 40 |
| Transport local (portage, charrette de place) | 2 % | 25 |

- **Liens** : les **districts** (marchés, état civil) sont le cadre naturel d'un marché de services ; la **Santé** reste la politique des soins publics, ces prestataires privés s'y ajoutent ; les services entrent dans l'**indice des prix** du panier.

## Corrections et expansion (l'auteur, 24 novembre)

### Moteur comportemental : la forme voulue

Le moteur doit être fait de **fonctions** que le bot appelle seul sur **tous les éléments du jeu**, pour qu'il puisse faire des **propositions spontanées**, **céder des participations**, **augmenter son capital**, acheter, intégrer, redistribuer ou attendre : il **travaille son portefeuille**.

- **Il part de variables existantes** : l'habitat de son groupe (où vivent ses membres, `state` des groupes) et la position de caisse de son groupe, plus ce que le jeu sait déjà de ses entreprises (marges, stocks, signaux).
- **Ordre de décision** : 1) son **comportement** (dominant, créateur de valeur, financier, bâtisseur) et son **appétit de risque** ; 2) son **but** ; 3) selon le but, les **outils** dont il dispose (proposition spontanée, cession de participations, augmentation de capital, rachat, intégration, restructuration, distribution, attente).
- **L'orientation politique est laissée de côté pour le moment** (elle sort de la première version).
- **Question de l'auteur à trancher à la conception** : ce que l'intégration apporte. Distinguer deux apports : **financier** (sauter la marge d'un intermédiaire, garder la valeur dans le groupe, une caisse commune, l'impôt de groupe) et **opérationnel** (sécurité d'approvisionnement, débouché garanti, coordination des stocks, des entrepôts et de la logistique, prix de revient interne). Chaque lien d'une chaîne (table des propensions) a son poids financier et son poids opérationnel ; les enjeux se lisent dans la fiche du groupe.

### Un vrai journal édité (ministère de la Communication)

Le jeu aura un **vrai journal édité**, pas le journal de côté actuel. Il paraît chaque semaine avec **un article par grande décision** : qui a fait quoi (une cession, une acquisition, une augmentation de capital), les records battus, les plaintes de la population. Il est tenu par le ministère de la Communication (fondé par ce lot ; `V3.md` prévoyait seulement le Journal officiel). Les décisions du moteur comportemental y laissent leur raison.

### Industrie et marchés

- **Constat de l'auteur** : plus la partie avance, moins l'industrie recrute. À mesurer.
- **Industrie du meuble** à ajouter à cette mise à jour : la demande industrielle de planches est médiocre ; le meuble en donne une.
- **Biens de consommation** : avec tous les produits nouveaux (vêtements, produits laitiers, meubles, services), le bien générique risque d'être vidé de son sens. À examiner et à redéfinir.

### Services : un seul marché, une demande selon le niveau de vie

- **Pas de division en réparation, restauration, soins et transport** : la division alourdirait les mécaniques, sauf si elle crée une demande propre. Un seul bien, « services urbains ».
- **Demande selon le revenu** : plus on est riche, plus la part du budget en services monte (par exemple 5 % chez les plus pauvres, davantage plus haut). Cela suppose des **niveaux de vie selon les salaires** : pour chaque tranche de salaire, une demande par bien.
- **Offre** : les indépendants de services s'installent en bourg et à la capitale quand la demande n'est pas servie (confirmé).
- **Emploi** : ces emplois donnent un flux qui ne dépend pas seulement de la production industrielle ; **plafond d'environ 30 % du tissu productif**, selon la période.
- **Constat lié** : à l'augmentation de la productivité des agriculteurs, ils auraient dû recevoir 15 à 20 % d'augmentation de revenu que le fonctionnement du jeu ne leur donne pas. Un vrai marché de l'emploi, avec des échelles de salaires, le corrigera.

### Calendrier de l'auteur

La V4 est la dernière mise à jour que l'auteur modélise facilement. La mise à jour **sociale et politique** sera très compliquée ; la mise à jour **technologique** est déjà réglée dans sa base (il restera à connecter). **Le travail d'interface vient après la V4.** Construire soi-même les marchés est fastidieux : les districts reprendront les marchés, la structure et l'imposition.

Voir aussi `docs/V4_PRODUITS_ET_BATIMENTS.md` : récapitulatif des produits, des industries et des bâtiments (23 et 24 novembre).
