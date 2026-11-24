# V4 : produits, industries et bâtiments (récapitulatif de la discussion du 23 et 24 novembre 2026)

Complète `docs/V4_CAPITAL.md`. Aucun code. **[D]** = décidé par l'auteur ; **[P]** = proposé, à confirmer ; **[?]** = ouvert.

## 1. Règles de conception

- **Aucun bien sans client final** [P, retenu] : ménages, export, État ou construction ; chaque chaîne se teste jusqu'à ce client avant d'ajouter la suivante (leçon des planches, sans retail final et instables).
- Le jeu est volontairement plus lourd en mécanique que *Victoria 3* : micromanagement par couches, sans sur-diplomatie. Beaucoup de lignes est acceptable [D], mais on ne les ajoute pas « à tout va ».
- Un bien par catégorie, pas un par objet [D] (comme « mobilier » au lieu de chaise, sofa, lit).
- Un type de site par culture ou par produit [D] (pas de plantation générique) : plus de diversité.

## 2. Produits de première nécessité : l'état

| Besoin | État |
|---|---|
| Alimentation (vivres, poisson, viande, lait, huile) | fait |
| Logement | fait (briques, bois) ; échelle à venir (section 6) |
| Énergie (cuisine, chauffage) | fait (bois, charbon de bois) |
| Hygiène | savon, eau (puits) ; l'eau deviendra un service des districts |
| Habillement | à faire : textile |
| Éclairage | reporté (huile de palme aux districts) |
| Santé | médicaments à faire (section 5) |
| Sel | **absent du jeu** [P] : conserve le poisson et la viande |
| Boissons | à faire (section 3) |
| Vaisselle | petit bien : poterie d'argile [D] |

## 3. Industrie légère à ajouter

- **Textile** [D] : coton → tissu → vêtements (trois niveaux, comme palme → huile → savon). Tannerie retenue ; la **confection absorbe le cuir** (chaussures, sacs) pour éviter les chaînes parasites [D]. Équilibre du secteur : à faire en dernier.
- **Laiterie** [D] : lait → produits laitiers (beurre, fromage, un seul bien, conservable, exportable). Client : ménages et export.
- **Meubles** [D] : produit de menuiserie au-dessus des planches (donne un client à la demande industrielle de planches). Reste à part des appareils du foyer.
- **Sel et poisson salé** [P] : saline, conserverie ; le poisson salé ou séché devient exportable.
- **Sucre** [D] : canne (pas de betterave : anachronique sous les tropiques) → sucre (luxe et export) → **rhum** [D] ; **mélasse** en complément du fourrage des ranchs (environ 0,4 t par tonne de sucre, 1 kg de mélasse ≈ 1,3 kg de vivres, borné) [?].
- **Boissons** [D] : vin de palme (sève : un palmier saigné ne donne plus de noix, concurrence avec l'huile), bière (vivres), spiritueux importés ; **accises** comme recette de l'État [P].
- **Stimulants** [D] : cola, tabac, café. Cola à la lisière boisée du dos d'âne (agroforesterie), tabac en plaine, café au dos d'âne ou aux cols [P].
- **Cultures de rente** [D, détail P] : palme et palmiste (deux gammes de matière grasse, le palmiste vient avec l'huilerie moderne par PPP), coton, canne, **gomme arabique** pour le plateau, café, **caoutchouc** (cueillette d'abord, plantations ensuite : pneus, câbles, bottes) ; **fruits** : produit d'export simple, sans détail [D].
- **Papier** : lié au journal édité, aux bureaux et aux écoles.
- **Visiwani** ne peut pas vivre que de l'huile de palme : à revoir dans son profil (sucre, café, fruits, palmiste).

## 4. Industrie lourde (peu de lignes)

Jusqu'ici seule l'industrie légère était pensée. Six ou sept lignes [P, validées dans le principe] :

1. **Acier** (haut fourneau avec le charbon minéral, puis aciérie).
2. **Ciment** (aval du calcaire ; client : logement).
3. **Moteurs** : **un seul bien**, dont l'**énergie change avec la technologie** (bois ou charbon pour la vapeur, charbon minéral, pétrole, électricité) [D]. Client : tous les sites mécanisés.
4. **Composants électroniques** (intrant de nombreux biens) [D].
5. **Engrais** (soufre).
6. **Poudre** (soufre ; Défense).
7. Peut-être le **verre** (bouteilles, fenêtres) [?].

**Pétrole : importé uniquement** [D]. **Manque probable** : ni cuivre ni plomb dans la liste des biens (câbles, électricité, électronique) : à vérifier, mine possible au plateau [?].

## 5. Biens durables et santé

- **Mobilité personnelle** [D] : deux industries seulement, **vélo** et **automobile** ; la moto est laissée de côté. Vraie **politique publique par district** : mobilité douce (vélo) ou tout-automobile (routes, carburant, pneus) [P].
- **Équipement du foyer** [D] : une seule ligne, sans détail.
- **Poste récepteur** [D] : un seul bien pour le téléphone et la radio ; pas de télévision dans la période.
- **Médicaments** [D] : trois biens, un par génération (quinine, analgésiques, antibiotiques) ; le savon fait déjà l'antiseptique.
- Les biens durables suivent un **parc par ménage et une diffusion en courbe en S**, avec un prix qui baisse avec le volume [P] ; les classes aisées d'abord.
- **Génération** par recherche ou par date [?]. L'électricité est déjà pensée (chaîne d'infrastructure existante, phase 2.6) : hors de cette discussion.
- Le **télégraphe** réduit le délai d'information (commandes groupées R12, négociants) ; la **radio** étend le journal et le ministère de la Communication [P].

## 6. Ménages, classes et logement

- **Biens de consommation : on les éclate** [D]. Plus de bien générique ; vidage à planifier : panier des ménages, familles des pays étrangers (consommation, importation, Visiwani, Miji et marché lointain qui le vendent), consommation de l'administration, indice des prix, réserve stratégique, marché de départ, bien d'essai de la recherche. Pas de « divers », ni ustensiles ni bougies ni quincaillerie [D].
- **Catégories de besoin avec 2 ou 3 gammes** [D] : protéines animales (poisson, produits laitiers et poisson salé, viande), boissons (eau, vin de palme et bière, spiritueux importés), habillement (cotonnade, cuir, étoffes fines importées), logement, mobilier (simple, fin importé), matières grasses (huile rouge, palmiste). Les luxes sont **importés** [D].
- **Demande par niveau de revenu** [D] : courbes de budget par tranche de salaire (les repères N 100, Q 160, T 250, D 400 existent) ; les services passent de 5 % chez les plus pauvres à davantage plus haut.
- **Services** [D] : un seul bien « services urbains », ne se stocke ni ne s'importe, vendu sur place ; offert par des indépendants installés en bourg et à la capitale quand la demande n'est pas servie ; au plus environ 30 % du tissu productif selon la période.
- **Logement** [D, détail P] : bois → briques → ciment → béton armé (acier), la **tôle** entre les deux. Le bois devient un produit de chauffage et d'habitat des pauvres et d'ameublement : sa **demande recule** avec l'avancée du jeu, ce qui est voulu ; il reste un produit d'export.
- **Marché de l'emploi** : échelles de salaires ; corrige le gain de productivité des agriculteurs qui ne leur arrivait pas.

## 7. Bâtiments : gammes, reconstruction, coûts

- **Un bâtiment artisanal ne peut pas monter indéfiniment** [D] : plafond de **5 niveaux, ou moins** pour certains. Il faut qu'à ce plafond certains bâtiments ne puissent **jamais adopter une technologie de façon viable** [D]. Table des plafonds par bâtiment : à faire [P] (vers 3 pour les métiers à petite échelle naturelle : huilerie, abattoir, moulin à sucre, marais salants ; 5 ailleurs).
- **Adoption** : la règle actuelle (un site de 10 ouvriers N ou moins garde sa vieille technique) reste. Le maximum d'ouvriers vaut le maximum du niveau 1 multiplié par `1 + 0,5 × (niveau − 1)` : 5,5 au niveau 10 (huilerie 4 → 22).
- **Coûts fixes** [D] : monter de niveau ou adopter une technologie augmente la production par travailleur, mais le bâtiment a besoin de **beaucoup plus de volume** pour couvrir ses coûts fixes. Volume de rentabilité = coût fixe ÷ marge par unité [P].
- **Reconstruire plutôt que monter** [D] : on reconstruit quand le marché s'étend, que la demande est là, qu'une technologie est disponible, et surtout quand l'**espace manque** (case saturée : lagon de 750 ha, plusieurs fermes). Le chantier est court car l'économie s'est approfondie. Reconstruire = arrêter son site et bâtir sur place, ou acquérir un autre site.
- **Gammes** : changement de **procédé** (autre bâtiment) ; une seule gamme au départ pour la plupart des chaînes, une seconde là où la technique change vraiment (huilerie, scierie, forge, fer, textile, sucre, pêche) [P]. Exemples : scieurs de long → scierie mécanique ; bas fourneau → haut fourneau → aciérie ; huilerie de base → industrielle (palmiste, PPP) ; savonnerie à l'huile rouge → au palmiste ; forge au charbon de bois → au charbon minéral [D].
- **Ancien site** [D] : démolir, vendre, ou céder le foncier (le foncier est dans le portefeuille ; vente libre des titres).
- **Prix variables** [D] : la démolition à prix fixe (300) et la mise à jour technologique à prix fixe sont des erreurs ; coût calculé avec les matériaux au prix du marché, la main-d'œuvre et le niveau du site ; récupération de matériaux à la démolition [P].
- **Fusion de sites contigus** [D] (pas de géographie 3D pour l'instant ; contraintes plus tard). Les **carnets de commandes** fusionnent et les contrats se transfèrent.
- **Contrats de fourniture** [D, dans la V4] : bien, quantité mensuelle, prix (fixe ou indexé), durée, pénalité ; stabilisent les lignes et les flux ; ce que signe d'abord un négociant avant de racheter un producteur.
- **Lobby** [P] : une entreprise peut demander à l'État un partenariat ou un contrat en garantissant sa capacité d'expansion (proposition spontanée du moteur comportemental).

## 8. Les trois bandes

| Bande | Production |
|---|---|
| Côte | poisson, huile, un peu de bois, logistique d'import-export, canne |
| Centre (plaine) | ranch, coton, agricole, industrie légère |
| Plateau | mines lourdes (fer, soufre, charbon minéral), gomme arabique, un peu de bois |

Le plateau existe déjà ; le développement part du sud. Vivrier du plateau : malus de rendement par case de 10 à 20 % [D]. Trois styles d'élevage, avec la question des éleveurs qui traversent la frontière : plus tard.

## 9. À faire ensuite : les tables de recherche

- Table **dense** [D], pas des tables collées l'une à l'autre comme dans *Victoria* : jusqu'à **environ 500 déblocages** est acceptable, le joueur n'a pas à tout débloquer.
- Le **ministère de la Recherche est autonome**, de même que les **ministères industriels** : ils lancent leurs propres programmes de recherche. L'État peut aussi décider d'un programme précis.
- La recherche débloque les gammes de bâtiments, les générations des biens durables et des médicaments, et les adoptions de technologie.
- Ordre de travail de la V4 : voir `V4_CAPITAL.md`. Le travail d'interface vient après la V4 ; la mise à jour sociale et politique après.
