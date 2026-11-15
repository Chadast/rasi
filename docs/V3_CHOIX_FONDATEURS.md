# Rasi v3 : design des choix fondateurs, ministère par ministère

Revue faite avec l'auteur à partir du 14 novembre 2026, après le lot 1. Les textes des options promettaient des choses que le jeu ne livrait pas : on reprend chaque ministère, on décide ce que chaque option fait vraiment, puis on code.

**Passage au code** : ordre des lots validé le 15 novembre 2026 (dans `CLAUDE.md`, « Choix fondateurs revus »). Lot 1 (textes honnêtes, régime foncier à l'Intérieur, options sans mécanique retirées) fait le 15 novembre.

## Règles communes

- Le texte d'une option ne promet que ce que le jeu livre.
- Le territoire est présumé vierge : on le colonise, il n'y a pas de population locale sous un État. Pas de « chefs locaux », de « notables locaux » ni de « droit coutumier » autochtones.
- Le mécontentement reste tel quel : il relève de la sociologie (v6 ou v7, après la politique). D'ici là, aucune option ne promet des « habitants plus satisfaits ».
- **L'épargne du pays et les fortunes personnelles ne sont pas la même chose.** L'or et l'épargne du pays (la réserve privée) agissent comme une banque : ils se prêtent (obligations, crédits aux sociétés). Les riches, eux, ont une fortune personnelle en espèces, **non déployée** : elle dort tant que son propriétaire ne l'investit pas lui-même (fonder une société, apporter du capital, garantir un chantier). Elle ne se prête pas. Concerne les propriétaires fondateurs, les chefs d'entreprise, les commerçants, les techniciens d'Irin. L'épargne du pays, elle, n'est au bout du compte que l'argent des salariés. Le modèle complet du capital (fortunes, épargne, banque) est pour la **v4**.
- Simplicité d'abord : après les mises à jour de cohérence du modèle, la v3 sera surtout des correctifs d'interface ; il y a beaucoup d'écrans en double à réduire.

## Gouverneur (validé)

### Rapport à la tutelle : reporté au développement de la diplomatie

D'ici là, la version actuelle reste (dotation et relations), avec un texte qui ne promet que cela. Design retenu pour plus tard :

- **Loyalisme** : la dotation continue après 1864, mais la feuille de route de la commission devient obligatoire. Une échéance manquée coupe une part de la dotation. Bahari passe en priorité pour le commerce.
- **Partenariat** : le fonctionnement actuel.
- **Autonomie prudente** : dotation réduite, feuille de route seulement indicative. Les missions vers les voisins coûtent moins cher, et leurs missions spontanées sont plus fréquentes.

### Administration du territoire : le degré de décentralisation, moteur des districts (lot 7)

| Option | Chef de district | Ce que gère le district | Impôt propre du district |
|---|---|---|---|
| Directe | nommé par le Gouverneur | hôtel de district, état civil, marché | plafond bas |
| Mixte | nommé par le Gouverneur, sur une liste proposée par les habitants | en plus : écoles primaires, dispensaires, routes internes (le partage du lot 7) | plafond moyen |
| Décentralisée (remplace « indirecte ») | élu par les habitants | en plus : routes entre districts, écoles professionnelles | plafond haut |

- L'État garde toujours les ports, la douane, la défense et les relations extérieures.
- La « Gouvernance locale » de l'Intérieur fait doublon : elle est fondue ici ; l'Intérieur aura un autre choix.

### Missions de l'État : qui rend chaque service

| Service | État minimal (privé) | État prestataire (mixte) | État paternaliste (public) |
|---|---|---|---|
| Santé | cliniques privées, payées par les ménages | dispensaires publics à côté de cliniques privées | tout public et gratuit |
| École | écoles privées payantes | écoles publiques et privées | école publique gratuite |
| Logement | l'État prépare les lotissements ; les ménages bâtissent | l'État prépare les lotissements ; les ménages bâtissent | l'État prépare les lotissements ; logement aidé |
| Secours alimentaire | aucun | aucun | l'État achète des vivres pour les ménages qui ont faim |

- Le choix décide qui paie (le Trésor ou les ménages) et qui bâtit (l'État ou des sociétés privées).
- L'État prépare toujours les lotissements, quelle que soit l'option.
- Existe déjà : la santé publique, le logement bâti par les ménages. À construire : cliniques privées, écoles, logement aidé, secours. Calendrier : avec les districts (lot 7), où la consigne place ces services.
- Le transport et la distribution n'en font pas partie (Économie, Commerce).

## Finances (validé)

### L'arsenal fiscal : cinq vrais impôts, chacun avec son taux réglable aux Finances et son plafond

| Impôt | Aujourd'hui | À construire |
|---|---|---|
| Douane | un taux unique | un taux par famille : vivres, bois, matériaux de construction, fer et outils, huile et savon, biens de consommation |
| Capitation | annoncée seulement (taux fixe, sans réglage) | un impôt par tête, perçu sur la population enregistrée par l'état civil (à 10 km de chaque bureau) |
| Impôt sur le revenu | existe (salaires, bénéfices privés) | — |
| Impôt foncier | annoncé seulement (hectares des indépendants) | tous les hectares cultivés (indépendants, fermes, palmeraies, sociétés privées) et les logements, perçu sur les terres cadastrées |
| Impôt sur les sociétés | existe (15 %, réglable) | — |

L'état civil et le cadastre de la feuille de route prennent ainsi un rôle.

### Base fiscale : la doctrine ouvre ou ferme les impôts (une option indisponible n'apparaît pas aux Finances)

| Impôt | Douanes | Capitation | Foncier | Mixte (actuel) |
|---|---|---|---|---|
| Douane par famille | oui, jusqu'à 30 % | oui, jusqu'à 20 % | oui, jusqu'à 20 % | oui, jusqu'à 20 % |
| Capitation | — | oui | — | — |
| Impôt sur le revenu | — | — | — | oui |
| Impôt foncier | — | — | oui | — |
| Impôt sur les sociétés | oui | oui | oui | oui |

À calibrer : en doctrine « Douanes », l'État vit des importations des commerçants (la douane sur ses propres importations lui revient à lui-même).

### Règle d'emprunt : quatre façons de gérer

Solde courant = recettes − fonctionnement − intérêts des obligations − mensualités des prêts.

| | Père de famille | Prudente | Règle d'or (prudente, pour investir) | Agressive |
|---|---|---|---|---|
| Déficit permis | aucun | plafonné | sans limite pour les chantiers, jamais sur le solde courant | sans limite |
| Crédit de trésorerie | indisponible | 1 mois | trous de caisse seulement | 3 mois |
| Obligations | indisponibles | dans le plafond | chantiers seulement | tout déficit ; marché ouvert plus tôt, 1 point plus cher |
| Prêts étrangers (missions « crédit ») | indisponibles | dans le plafond | chantiers seulement | oui |

- Quand l'argent manque : les chantiers s'arrêtent comme aujourd'hui ; le fonctionnement impayé devient un arriéré, avec une alerte.
- **Plafond de la gestion prudente** : à terme, sa base (PIB ou recettes propres) et son taux sont une décision du Conseil, avec la politique. D'ici là : **10 % du PIB sur 12 mois** (déficit total, fonctionnement et chantiers), réglable dans data.js. Le taux lui-même est borné, quelle que soit la base, pour qu'on ne puisse pas écrire 100 % : **au plus 15 % du PIB**, ou **au plus 50 % des recettes propres** (bornes dans data.js). Raison : un État en construction a des recettes propres minuscules. Mesure sur une partie type de 1860-1865 : PIB 100 000 à 165 000 par an, recettes propres environ 16 000 (10 % du PIB), dotation 40 000, chantiers 30 000 à 70 000 par an. Un plafond à 25 % des recettes (4 000 par an) gèlerait tout chantier ; 10 % du PIB (environ 16 000 en 1862) laisse investir et grandit avec le pays.
- La « doctrine de la dette » du lot 8 (amortissement ou roulement) est fondue dans ces quatre règles (proposition faite, sans objection de l'auteur).
- Observation de la mesure : dans une partie sans joueur, avec la règle actuelle (proche de « Agressive »), la dette atteint 243 000 en 1865, environ 150 % du PIB.

## Intérieur (validé)

Trois choix : le statut des arrivants, la politique d'immigration, et le régime foncier venu de l'Agriculture. La « Gouvernance locale » est fondue dans l'administration du territoire (Gouverneur).

### Statut des arrivants : qui a quels droits (validé)

| Droit | Préférence aux fondateurs (actuel) | Égalité | Statut séparé |
|---|---|---|---|
| Emplois | fondateurs d'abord | à proportion des actifs | fondateurs seuls aux postes de l'administration |
| Terre (indépendants) | fondateurs d'abord | à proportion des actifs | réservée aux fondateurs |
| Vote du chef de district (administration décentralisée) | fondateurs et migrants installés | tous les résidents | fondateurs seuls |
| Contractuels devenant migrants (regroupement familial) | au 2e renouvellement (actuel) | au 1er | jamais |
| Fin de contrat | les contractuels peuvent repartir, même avec un emploi ; part qui repart : moyenne | faible | forte |

Les parts de départ en fin de contrat sont à calibrer (data.js).

### Politique d'immigration : un modèle par pays (validé)

Le calcul actuel (navire de Bahari = 50 × attractivité ; « continent » = 2,5 par semaine × attractivité ; Visiwani = quota fixe) ne dépend ni de la population des pays de départ ni de ce qui les pousse à partir. Il est remplacé par :

1. **Un potentiel de départ par pays et par an** = population × taux de départ. Le taux monte avec l'écart de salaire avec Rasi, la guerre (Aarin), la famine. Populations connues (`COUNTRIES`) : Agba 1,8 million, Aarin 1,5 million, Miji 830 000, Visiwani 175 000, Irin 6 millions (Bahari à ajouter). Taux à calibrer (ordre de grandeur : 0,1 % par an).
2. **Rasi capte une part de ce potentiel**, qui monte avec son attractivité (emplois, salaire, logement, sécurité), jusqu'à un plafond (par exemple 20 % des départs d'un pays).
3. **Un curseur d'effort d'attraction par pays** : budget de l'Intérieur (agents recruteurs, passages payés, primes d'installation). Il coûte, il augmente la part captée, son effet est plafonné.
4. **Le chemin compte** : Bahari et Visiwani par navire, dans la limite des quais ; Agba, Aarin, Miji à pied par la frontière nord (avant-poste).
5. **Irin** envoie peu de monde, mais des **techniciens (T, D) riches pour le niveau de Rasi**. À leur arrivée, ils **investissent dans une industrie** : ils fondent une société privée sur leur propre épargne (sans emprunter à la réserve privée), de préférence dans leur métier (fer, forge, ateliers), là où la demande n'est pas servie. Leur épargne est une entrée d'or. Ils arrivent par la terre (frontière nord, avec l'accord de transit si la route traverse un autre pays, comme pour le commerce). Les doctrines qui ferment des secteurs au privé (Économie) limitent où ils peuvent investir.
6. **La politique d'immigration ouvre ou ferme les canaux** :
   - **Choisie** (actuel) : chaque canal s'ouvre ou se ferme à la main, avec son curseur.
   - **Ouverte** : tous les canaux ouverts en permanence, impossibles à fermer ; le curseur ne descend pas sous un minimum.
   - **Qualifiée** : seulement les canaux de gens de métier (colons sélectionnés de Bahari, techniciens sous contrat, Irin) ; les arrivées à pied et les contrats de manœuvres sont fermés ou réduits ; le curseur ne vise que les Q, T et D.
7. **Attractivité par profil (validé)** : aujourd'hui, l'attractivité ne regarde que le salaire d'un manœuvre (N) et le total des postes vacants. Elle se calcule désormais **par pays et par qualification** (N, Q, T, D) :
   - chaque pays a un salaire par qualification (aujourd'hui, un seul chiffre par origine : Bahari 130, Visiwani 80, continent 60 pour un manœuvre) ; Irin et Bahari paient bien leurs T et D, Visiwani a peu de techniciens ;
   - le salaire de Rasi pour un profil est le salaire d'embauche de cette qualification là où des postes sont vacants (ce qu'un arrivant toucherait) ;
   - les emplois comptés sont les postes vacants de cette qualification moins ses chômeurs, pas le total ;
   - le taux de départ d'un profil monte avec son écart de salaire ; la part captée par Rasi monte avec l'attractivité de ce profil (emplois, salaire, logement, sécurité).
   
   Le marché du travail se règle alors par l'immigration : une pénurie de T fait monter le salaire des T (régime des salaires, Économie), qui attire des techniciens d'Irin et de Bahari, jusqu'à ce que les postes soient pourvus ; un chômage de N fait baisser le salaire d'embauche des N, et les arrivées de manœuvres ralentissent. Au barème national, seuls les postes vacants jouent : pour attirer des T, il faut relever le barème. Page de l'Intérieur : un tableau pays × qualification (salaire là-bas, salaire à Rasi, postes vacants, attractivité, arrivées attendues).

### Régime foncier : un seul pour tout le pays (venu de l'Agriculture, validé)

La terre ne concerne pas que l'agriculture : bourgs, entrepôts, ports, mines, impôt foncier et cadastre en dépendent. Le régime foncier passe donc à l'Intérieur, qui tient le cadastre, l'état civil et le statut des arrivants. Le statut dit **qui** a droit à la terre ; le régime dit **comment** on la tient.

Il absorbe l'ancien choix « Terres déjà occupées » : l'indemnité que paie un nouveau site aux occupants (port, entrepôt, carrière, ferme…) découle du régime. Le « droit coutumier » disparaît : le territoire est présumé vierge.

| | Domaine de l'État (actuel) | Baux | Titres de propriété |
|---|---|---|---|
| La terre | est à l'État ; les colons cultivent par permission | l'État loue les parcelles | le cadastre délivre des titres, seulement là où il est passé |
| Un site qui prend une terre occupée | la prend sans indemnité | paie les améliorations du cultivateur (environ 20 par hectare) | rachète la terre (environ 40 par hectare) |
| Récolte des indépendants | inchangée | inchangée | +10 % (on soigne sa terre) |

- L'impôt foncier choisi aux Finances fonctionne sous les trois régimes : les deux choix ne se contredisent pas.
- **À construire** : le cadastre recense un certain nombre de cases par mois autour de son bureau ; sans cela, les titres ne veulent rien dire. La vente libre des titres viendra avec le capital (v4).
- Les lotissements restent toujours préparés par l'État (règle du Gouverneur).

### Où vivent les gens (validé, avant la Santé)

**Constat dans le code** :

- tout le monde est compté à la case du débarquement ; on n'en sort que quand un camp est laissé en hameau (30 % de ses ouvriers restent) ;
- le marché du travail est national : un site regarde seulement s'il existe un lieu habité à moins d'une case ; un hameau de 3 personnes suffit à pourvoir 20 postes, et les ouvriers sortent de la réserve nationale sans bouger de la capitale ;
- les places de logement se bâtissent là où les gens sont comptés, donc surtout à la capitale (1 500 lots, au-delà l'habitat précaire) ;
- les indépendants sont comptés sur les hectares libres de tous les lieux habités, pas là où ils vivent.

Résultat : la carte de population ne montre presque rien, et les fièvres (camps, hameaux) ne touchent personne.

**Le modèle : chacun habite à portée de son travail.**

1. **Une seule règle** : tout actif habite à portée de son emploi, sa case ou les 8 voisines (environ 6 km de marche, comme pour les camps) ; sa famille vit avec lui. Elle vaut pour tous les postes qui ont un lieu : sites, bureaux et postes de police, entrepôts et port (dockers, charretiers), marchés (commerçants), chantiers (le camp).
2. **Les gens suivent l'emploi** : un site recrute d'abord parmi ceux qui habitent à portée ; s'il en manque, il recrute ailleurs et l'ouvrier déménage avec sa famille, vers le bourg ou le hameau le plus proche du site ; s'il n'y en a pas, il s'installe à côté et un **hameau spontané** naît (150 lots). Un site ne pourvoit plus 20 postes avec un hameau de 3 personnes.
3. **Les arrivants passent par le lieu d'arrivée** (port ou poste frontière) : ils s'y logent d'abord, puis partent vers les emplois.
4. **Le logement suit, si l'État est là** : les ménages bâtissent leurs places là où ils habitent (comme aujourd'hui), seulement là où l'État est présent. Un hameau hors de sa présence reste en habitat précaire : mécontentement, puis fièvres quand la Santé reviendra. Étendre la couverture aux hameaux (poste de police, état civil) devient un vrai choix.
5. **Les indépendants cultivent là où ils vivent** : quand la terre libre autour de la capitale est prise, les nouveaux indépendants partent vers les bourgs et les hameaux qui ont de la terre (régime foncier et statut des arrivants s'appliquent).
6. **Un hameau qui grossit demande à devenir un bourg** : à 150 habitants, quand ses lots sont pleins, un dossier de l'Intérieur propose l'urbanisme (lots tracés, 600 places). Le district à 1 000 habitants existe déjà.

**Points tranchés** :

- le déménagement est **immédiat à l'embauche** (la contrainte, c'est le logement) ;
- **personne ne paie** le déménagement (simplicité) ;
- **le chômeur reste où il est quelques semaines** (nombre à calibrer), puis part vers le lieu qui a le plus de postes vacants à portée ;
- seuil du bourg : **150 habitants**, lots pleins.

**À l'écran** : Intérieur › « Où vivent les gens », une ligne par lieu habité (habitants, actifs, emplois à portée, postes vacants, places, habitat précaire, terre libre, arrivées et départs du mois) ; le calque Population de la carte montre la vraie répartition.

**Parties antérieures** : au chargement, les ouvriers de chaque site sont installés au lieu habité le plus proche du site (ou dans un hameau) ; le reste reste à la capitale.

### Douane : par famille (tranché)

Par famille de produits, pour simplifier (parole de l'auteur : les familles servent à garder le modèle simple). L'autre chantier a mis en place, le 14 novembre, une politique commerciale par bien (Commerce › Politique commerciale : douane, régime d'importation, stock de sécurité), déjà plafonnée par la doctrine fiscale . **Fait le 14 novembre (bf38dca)** : la politique commerciale est passée aux six familles (régime, douane, plafond en valeur par mois, stock de sécurité en semaines, par famille). Le régime d'importation sera revu avec le Commerce.

## Travaux publics (validé)

### Le mode d'exécution : la doctrine ouvre ou ferme

- **Régie** (actuel) : le corps de l'État bâtit tout ; pas d'entrepreneurs.
- **Adjudication** : chaque chantier passe par un appel d'offres ; les entreprises de travaux bâtissent ; le corps de chantier n'existe plus.
- **Mixte** : les deux ; pour chaque chantier, on choisit la régie ou l'appel d'offres.
- **Prestations en travail** : chaque actif enregistré par l'état civil doit des journées par an ; le corps est rempli par ces journées, peu ou pas payées, prises à tous les actifs (les indépendants perdent une part de leur récolte, les employeurs une part de leurs ouvriers) ; sans état civil, pas de prestations.

### Cellules de passation de marché

En adjudication (et pour la part adjugée en mixte), les Travaux publics ne gardent pas d'équipes de chantier : ils ont des **cellules de passation de marché**, chacune **1 T et 1 N** (au lieu du seul contremaître). Une cellule prépare l'appel d'offres, choisit l'entreprise et suit le chantier. Nombre de marchés en cours à la fois = nombre de cellules (dans la limite du budget).

### Les entreprises de travaux (BTP)

- **De vraies sociétés privées**, fondées par des fondateurs (sur leur fortune personnelle, ou en empruntant à la réserve privée) ou par des techniciens d'Irin à leur arrivée. Elles apparaissent quand des appels d'offres restent sans réponse.
- **Trois marchés, qui ne sont pas du même niveau, ni en volume ni en type** : bâtiment (bureaux, sièges, entrepôts, ports, sites de production), routes (pistes, routes empierrées), urbanisme (bourgs, lotissements, projets urbains). Chaque entreprise a une **qualification par marché** (classe selon la taille des chantiers qu'elle peut prendre), qui monte avec ses chantiers achevés, son capital et ses techniciens.
- **Des chantiers de plus en plus complexes** : avec la recherche, les nouveaux bâtiments demandent une classe plus haute ; les entreprises doivent suivre.
- **Pour répondre à un appel d'offres** : la qualification du marché et de la classe, un **capital égal à un pourcentage du chantier**, et d'autres conditions (références, techniciens, chantiers déjà en cours) à préciser. L'offre : un prix (coût estimé plus une marge, qui baisse quand les concurrents sont nombreux) et un délai ; pénalités en cas de retard.
- **Financement** : elles empruntent à court terme, **3 à 6 mois selon la durée du chantier**, sur l'épargne du pays.
- **Stocks** : elles peuvent constituer leurs propres stocks de matériaux, pour ne pas dépendre des importations.
- **Construction privée hors logement** : elles bâtissent aussi les sites et agrandissements des sociétés privées (le logement reste aux ménages).
- **Entreprises publiques** : leurs sites et agrandissements passent aussi par les entreprises de travaux, commandés par le ministère des Participations publiques.
- **Stocks nationaux à la demande du privé** : les entreprises peuvent demander à l'État de tenir un stock national d'un bien ; la Société nationale de distribution l'importe alors automatiquement pour tenir ce niveau (lien avec le stock de sécurité par bien de la politique commerciale).

### À tester en v3, sur le BTP (la mise à jour générale des entreprises et du capital reste pour la v4)

- **Groupement** : plusieurs entreprises répondent ensemble à un chantier trop gros pour une seule (règles à définir).
- **Fusion** : deux entreprises fusionnent ; leurs deux propriétaires deviennent copropriétaires.
- **Le BTP, prototype du conglomérat** : une entreprise de travaux peut posséder ses entrepôts, ses scieries, ses coupes de bois, ses briqueteries, ses ateliers d'outillage (intégration de la chaîne).
- **Ses propres dépôts et charrettes** : facultatifs. C'est une bonne politique de gestion des risques (ne pas dépendre des entrepôts et de la Société de transport), que l'entreprise choisit ou non ; on les teste ici sur le BTP.
- **Le droit de bâtir ses propres sources de matières premières** : coupes de bois, scieries, carrières de calcaire, etc., comme sites de société privée, dans les limites des doctrines de l'Économie (sous-sol) et de la terre libre.

### Chiffres des entreprises de travaux (validé)

- **Classes**, dans chacun des trois marchés : classe 1 jusqu'à 5 000 (sites, entrepôts, bureaux) ; classe 2 jusqu'à 20 000 (sièges, tronçons de route, bourgs) ; classe 3 jusqu'à 80 000 (ports) ; classe 4 au-delà.
- **Monter d'une classe** : 3 chantiers livrés à temps dans sa classe, un capital d'au moins 10 % du plafond de la classe visée, et des techniciens (1, 2 puis 4 T).
- **Répondre à un appel d'offres** : un capital d'au moins 10 % du marché, une caution de 5 %, un T par chantier en cours.
- **Prix de l'offre** : coût estimé plus une marge ; 15 % sans concurrent, −2 points par concurrent, jamais sous 5 %.
- **Délai** : de la durée minimale à +30 % selon les ouvriers de l'entreprise ; **pénalité de retard** : 0,1 % du marché par jour, 10 % au plus.
- **Naissance** : un appel d'offres sans réponse pendant 4 semaines fait naître une entreprise de classe 1 dans ce marché, fondée par un fondateur fortuné ou un technicien d'Irin.
- **Ouvriers** : elles embauchent parmi les actifs libres, comme les chantiers privés d'aujourd'hui (correctifs avant la v3, lot 4), mécanisme élargi aux chantiers commandés par d'autres. Avec le nouveau coût des bâtiments, surtout fait de salaires, le BTP devient un gros employeur.
- Tous ces chiffres dans `data.js`, à calibrer.

### Découpage pour le code (validé)

1. **Lot A** : les entreprises de travaux et les appels d'offres de l'État pour le bâtiment ; le choix fondateur du mode d'exécution revient (régie, mixte, adjudication) ; cellules de passation de marché ; paiement des chantiers ; règle automatique par ministère porteur ; reprise après une faillite.
2. **Lot B** : les marchés des routes et de l'urbanisme, les classes et leur montée, les groupements.
3. **Lot C** : les sites des sociétés privées et des entreprises publiques bâtis par le BTP (commandés par les Participations publiques) ; les stocks des entreprises ; les stocks nationaux à leur demande.
4. **Lot D**, à tester : dépôts et charrettes propres, sources de matières premières propres, fusions (prototype du conglomérat).

Les prestations en travail viendront plus tard : elles demandent l'état civil. Ces lots passent juste après le lot 4 des choix fondateurs revus (au lieu de la 15e place).

### Paiement des chantiers (validé)

- **Avance au démarrage** : 10 % du marché, pour acheter les premiers matériaux.
- **Acomptes mensuels selon l'avancement** : le travail fait et les matériaux mis en œuvre dans le mois.
- **Retenue de garantie** : 5 % de chaque acompte, gardés jusqu'à la réception du chantier.
- Le crédit court de l'entreprise (3 à 6 mois) comble l'écart entre ses dépenses et les acomptes. Taux et parts dans data.js.

### Reprendre le chantier d'une entreprise en faillite (validé)

- Le chantier s'arrête et reste en place avec son avancement (comme un chantier suspendu).
- Les matériaux déjà payés par l'État (avance, acomptes) et présents sur le chantier lui appartiennent : ils restent sur place.
- La cellule relance aussitôt, seule, un appel d'offres sur **le reste à faire** ; l'entreprise retenue reprend à l'avancement atteint.
- Le surcoût est payé d'abord par la retenue de garantie, puis par une **caution** exigée pour répondre (un pourcentage du marché, adossé au capital de l'entreprise) ; le reste est à la charge du ministère porteur.
- Sans aucune offre : régie si la doctrine le permet, sinon le chantier attend.
- Le reste de l'entreprise (stocks, dépôts, sites) suit les règles des friches.

### Automatiser : le joueur fixe des règles, les ministères les appliquent (validé)

Tout cela ferait énormément de micromanagement. Principe : le joueur règle une fois, le jeu applique ; le détail reste visible et modifiable.

- **Appels d'offres automatiques** : la cellule publie et attribue seule, selon **la règle du ministère porteur** (chaque ministère a la sienne : moins-disant ; mieux-disant prix et délai ; préférence aux entreprises qui ont déjà livré). Par exemple : le Commerce privilégie le délai pour ses ports, les Travaux publics le prix pour les routes. Toutes ces règles se règlent sur **un seul écran**, aux Travaux publics (maître d'œuvre, qui tient les cellules) : une ligne par ministère porteur. Aucun clic nécessaire ; on peut ouvrir le dossier et annuler une attribution.
- **Mixte** : régie ou appel d'offres selon une règle fixée une fois (par marché, ou selon la taille du chantier), pas chantier par chantier.
- **Entreprises de travaux** : elles répondent, empruntent, stockent, se groupent et fusionnent seules. L'État n'agit que par des règles (par exemple, autoriser ou non une fusion au-delà d'une part du marché).
- **Stocks nationaux** : une demande du privé est acceptée d'office sous un plafond de valeur fixé par le joueur, au-delà elle arrive en dossier.
- **Participations publiques** : les agrandissements utiles arrivent en dossier (un clic), au lieu d'être cherchés site par site.
- Le même principe vaut ailleurs : par exemple, les licences automatiques du Commerce devraient suivre une règle, pas tout accorder.

## Commerce (validé)

### Régime d'importation : comment se décident les licences

La Société nationale de distribution reste la seule importatrice : l'ouverture du régime d'importation est prévue après la v3, une fois le cabotage fait. La politique commerciale par famille (régime, douane, plafond en valeur, stock de sécurité) reste le levier de tous les jours.

- **Par règle** (remplace « Licences automatiques », qui accordaient tout sans règle) : le Commerce accorde seul. Il refuse si le pays a déjà le bien en stock, ou si ses producteurs ont des invendus ou des ouvriers en trop ; il réduit la licence à la place qui reste au port d'arrivée et au vrai besoin mesuré (trois mois de ventes moyennes, pas les pics). Chaque décision est expliquée. Les matériaux des chantiers de l'État passent par les commandes de l'État, pas par les licences des commerçants.
- **Au cas par cas** (actuel) : le joueur décide, avec l'avis de la règle sous les yeux.
- **Contingents** : plus de licences ; chaque famille a un plafond annuel en valeur, obligatoire, et la Société nationale importe seule dans cette limite. L'or est tenu ; risque de pénurie.

### Régime d'exportation

- **Libre** (actuel) : les producteurs vendent eux-mêmes à l'étranger.
- **Taxe à l'export** (milieu) : les producteurs exportent eux-mêmes et paient un **droit de sortie réglable, de 0 à 5 % au plus** (par famille). Pas de patente : ce serait un double impôt. En export libre, pas de droit de sortie.
- **Office de commercialisation** : un vrai organisme (entreprise publique). Il achète toute la production exportable des biens couverts (d'abord l'huile de palme) à un prix au producteur fixé chaque année par une règle (par exemple 85 % du prix mondial moyen des trois dernières années), revend à l'étranger au prix mondial et signe les contrats d'export. Sa marge fait sa caisse et son dividende au Trésor ; les producteurs ne peuvent plus exporter eux-mêmes ; quand le prix mondial baisse, l'office amortit et le producteur garde son prix. Remplace la simple taxe de 15 %. **L'office peut financer seul une mission commerciale** vers un marché pour écouler sa capacité d'export, quand trois conditions sont réunies : la relation avec le pays est haute, sa fiche est connue (pays découvert, étude de marché faite), et Rasi a un envoyé libre.

## Économie (validé)

### Doctrine industrielle : qui décide (fait, en ligne le 14 novembre)

État entrepreneur (vous pilotez), mixte (les entreprises se gèrent seules et grandissent par de nouveaux sites), initiative privée (les sites publics ne grandissent plus).

### Prospection : les anciennes options n'avaient pas de sens

Elles ne faisaient qu'accélérer ou ralentir les équipes de l'État ; aucun prospecteur privé n'existait.

- **Calcaire et argile, faciles à trouver** : plus de prospection en deux étapes. Ils apparaissent dès qu'une case est reconnue, avec leur taille (une seule étape, rapide et bon marché). L'étude détaillée reste pour le fer (et les minerais à venir).
- **Les prospecteurs privés** sont les **techniciens d'Irin** et les **entreprises de travaux** (qui cherchent du calcaire et de l'argile pour leurs propres carrières).
- **La doctrine ouvre ou ferme** :
  - **Service des mines** (actuel) : seulement les équipes de l'État.
  - **Primes** : les équipes de l'État, plus les prospecteurs privés, qui explorent à leurs frais ; l'État paie une prime par gisement confirmé (montant réglé une fois, payé par règle). Les gisements restent à l'État.
  - **Permis de recherche** : les prospecteurs privés achètent un permis sur une zone et explorent à leurs frais ; ils ont la priorité sur ce qu'ils trouvent (ils l'exploitent si le sous-sol le permet, sinon ils le vendent à l'État).

### Gisements : superficie, profondeur, opérateurs, niveaux

- **Un gisement** occupe une case, avec une **superficie** et une **profondeur** : sa réserve (en tonnes) en découle et s'épuise. Calcaire et argile : de grandes réserves.
- **Pour l'exploiter efficacement, il accepte X opérateurs** (selon sa superficie) : entreprise publique, sociétés privées, entreprises de travaux.
- **Un opérateur a au plus Y niveaux** (son site s'agrandit jusqu'à Y ; Y fixé par type de site dans data.js).
- Remplace la règle actuelle (un seul site par gisement, plafonné par la taille du gisement).

### Propriété du sous-sol

- **Domaine de l'État** et **Mixte** (actuel) : inchangés, ils tiennent leurs promesses.
- **Concessions** : comme pour le pétrole, une concession porte sur **N des X places d'opérateur** du gisement, pas sur tout le gisement. Titulaire : d'abord celui qui l'a trouvé avec un permis, sinon la meilleure offre ; durée (par exemple 20 ans) ; redevance de 10 % des ventes ; retirée si elle n'est pas exploitée dans les mois qui suivent ; à la fin, le gisement revient à l'État.

### Régime des salaires (validé, lot 3 de la consigne v3)

Aujourd'hui : un salaire par qualification pour tout le pays (N 100, Q 160, T 250, D 400), indexé chaque janvier à 50 % de la hausse des prix (au plus +5 %, jamais à la baisse) ; les postes vacants ne font pas monter les salaires, le chômage ne les fait pas baisser. Pas d'option « salaire minimum » : l'auteur n'en veut pas (« une calamité »).

| Option | Ce qu'elle fait | Ce qu'elle coûte |
|---|---|---|
| **Barème national** (aujourd'hui, par défaut) | tout le monde paie le barème de l'État | une pénurie de Q ou de T dure : personne ne peut surenchérir ; l'immigration de ces profils ne réagit qu'aux postes vacants |
| **Secteur public au barème** | l'État et ses entreprises publiques paient le barème ; les sociétés privées fixent leurs salaires | le privé débauche chez les entreprises publiques quand il manque de bras |
| **Chaque employeur fixe ses salaires** | l'État garde son barème ; toutes les entreprises (publiques, privées, commerçants) fixent les leurs | l'État doit suivre, sinon ses postes et le corps des ouvriers restent vacants |

Règles des deux options de marché :

1. **La hausse vient de l'employeur qui cherche des bras** : des postes vacants depuis 4 semaines dans une qualification, +1 % de salaire ; depuis 8 semaines, +2 % ; au plus une fois par mois. La hausse vaut pour tous ses ouvriers de cette qualification (on ne paie pas un nouveau plus qu'un ancien), et seulement si sa marge par ouvrier reste positive : pas de spirale, pas de faillite par les salaires. Les gains de productivité (recherche) laissent monter les salaires sans perte, et le salaire réel grandit.
2. **Les chômeurs vont d'abord chez l'employeur qui paie le mieux**, à portée de leur logement.
3. **On ne baisse jamais un salaire en interne : on renvoie et on réembauche.** Quand le chômage d'une qualification dépasse 10 %, le **salaire d'embauche** de cette qualification baisse de 0,5 % par mois. Un employeur en perte depuis 3 mois, qui paie plus de 10 % au-dessus du salaire d'embauche, renvoie une part de ses ouvriers de cette qualification (un quart, à calibrer) et réembauche au salaire d'embauche ; les nouveaux travaillent à 75 % pendant 4 semaines, le groupe renvoyé est mécontent.
4. **Pas de plancher fixé par l'État** : ce qui arrête la baisse, c'est l'immigration (voir « attractivité par profil », Intérieur) ; quand le salaire d'embauche d'un profil approche celui des pays d'origine, les arrivées de ce profil s'arrêtent et les contractuels ne renouvellent pas leur contrat.
5. **L'État et son barème** : curseur aux Finances, indexation de janvier comme aujourd'hui. Si ses postes ou le corps des ouvriers restent vacants parce que les entreprises paient plus, les ministres le recommandent, chiffres à l'appui (écart de salaire, postes vacants, coût d'une hausse).
6. **Recruter est plus facile quand il y a du chômage** : au-delà de 5 % de chômage dans une qualification, un site peut pourvoir jusqu'à 25 % de ses postes maximaux en un mois, au lieu de 10 %. Vaut pour toutes les options.

Chiffres montrés à la cérémonie : chômage et postes vacants par qualification, part des salaires dans les dépenses de l'État et des entreprises, salaire réel.

## Agriculture (validé)

L'Agriculture est le ministère de ce qui se renouvelle : les indépendants qui cultivent, les forêts, les palmeraies, le poisson.

### Ce qui sort de l'Agriculture

Beaucoup de ses anciens choix débordaient sur d'autres ministères :

- **Régime foncier** et **terres déjà occupées** : à l'Intérieur, en un seul régime pour tout le pays (voir Intérieur).
- **Droit coutumier** : supprimé (territoire présumé vierge).
- **Fermes et palmeraies publiques** : elles suivent la doctrine industrielle de l'Économie.
- **Stock de vivres** : Commerce (stock de sécurité par famille). **Secours alimentaire** : missions de l'État (Gouverneur). **Famine** : Santé.

### Concessions des ressources naturelles

Ce qu'était vraiment l'ancien « régime foncier » : quand un investisseur privé demande une palmeraie, un rivage de pêche ou une forêt.

- **Sur dossier** (actuel) : chaque demande est un dossier que vous tranchez.
- **Par règle** : la concession est accordée d'office tant que la case garde assez de ressource (même esprit que les licences du Commerce et les appels d'offres des Travaux publics : moins de micromanagement).
- **Réservées au public** : aucune concession privée.

Point ouvert : une redevance sur ces concessions, comme les 10 % des mines (pas mise, par simplicité).

### Forêts (inchangé, tient ses promesses)

- **Exploitation libre** (actuel).
- **Coupes réglées** : 15 % de bois en moins, la forêt recule deux fois moins vite.
- **Réserves forestières** : un tiers de la forêt de chaque case n'est jamais coupé.

### Forêts : ce qui limite une exploitation (tranché le 15 novembre, en ligne)

Le 15 novembre, le jeu gelait au 1er janvier : rien ne bornait les niveaux d'une exploitation forestière, qui ne prend pas de terre libre. Un **garde-fou provisoire** est en ligne : un site ne grandit plus au-delà des bûcherons que la forêt de sa case nourrit sur une rotation de 30 ans. L'auteur : « c'est assez complexe, il y a des tas de choses qui dépendent de la recherche et de la volonté politique ». La vraie règle reste à concevoir.

**Ce que fait le jeu** :

- une case boisée a 1 750 ha de forêt ; un hectare donne 108 t de bois brut ; un bûcheron coupe 1 ha par an (9 t par mois) ;
- un site part à 10 bûcherons, +5 par niveau (55 au niveau 10) ;
- sans Sylviculture, la forêt recule : à 10 bûcherons, la case dure 175 ans ; à 55, environ 32 ans. Une fois coupée, la case est défrichée et ses hectares deviennent de la terre utile (bourgs, fermes, indépendants) ;
- avec la Sylviculture (recherche), la forêt repousse sur 30 ans et l'effectif est plafonné à ce qu'elle rend : 58 bûcherons pour la case ;
- les améliorations de productivité (haches, débardage par bœufs, coupes réglées) font couper plus d'hectares à chaque bûcheron : avec les trois (+45 %), la même forêt durable n'occupe plus que 40 bûcherons pour le même bois ;
- le choix fondateur des forêts (exploitation libre, coupes réglées, réserves, voir plus haut) : le garde-fou provisoire n'en tient pas compte.

**Les leviers à combiner** :

- **Volonté politique** (choix fondateur des forêts) : défricher pour coloniser, la forêt devenant de la terre utile, ou garder la forêt comme ressource. Proposition : en exploitation libre, la seule borne est la forêt qui reste (on peut raser la case, c'est un choix) ; en coupes réglées, la borne est la coupe durable ; avec les réserves, la borne se calcule sur les deux tiers qu'on peut couper.
- **Recherche** : la Sylviculture fait de la coupe durable la règle, quelle que soit la doctrine ; la productivité donne plus de bois sous le même plafond d'hectares.
- **Concessions** (voir plus haut) : combien d'exploitants une case accepte, sur le modèle des gisements (« X opérateurs, Y niveaux au plus par opérateur », Économie).

**Décisions de l'auteur (15 novembre)** :

1. En exploitation libre, on peut agrandir un site jusqu'à raser la case : **oui** (tant qu'il reste un an de coupe au nouveau niveau). En coupes réglées ou avec la Sylviculture, pas au-delà de la coupe durable ; avec les réserves, sur les deux tiers qu'on peut couper.
2. Un plafond de niveaux par type de site, comme pour les gisements : **oui**, 10 pour chaque type en attendant la calibration (`EXPAND.maxLevelByType`).
3. « Les coupes réglées sont une politique jusque dans le nom » : l'amélioration de recherche devient la **Scie passe-partout** (+10 % de production, mêmes prérequis).

Le garde-fou provisoire est remplacé par cette règle. Les concessions (combien d'exploitants une case accepte) restent à faire avec leur lot.

### Pêche : montrer les chiffres, puis des options qui ont un prix

**Ce que fait le jeu** (chaque case côtière a son propre banc, pas partagé avec les voisines) :

- une case avec un côté sur la mer a 5 km de côte, soit **120 t** de poisson à l'équilibre (240 t avec deux côtés) ;
- le banc se refait de **10 % par mois au plus**, le plus vite quand il est à moitié plein ; prise soutenable : **3 t par mois** par côté de mer ;
- une pêcherie : 450 kg par mois avec 4 pêcheurs, 900 kg avec 8, environ 1,3 t avec les deux améliorations ; une case porte donc environ **6 pêcheries de 4 pêcheurs** (3 pleines) ; le rivage (25 pêcheries par côté) ne limite pas, c'est le poisson ;
- au-dessus de la moitié du banc, les filets rapportent tout ; en dessous, moins (à un quart, la moitié) ; au-delà de 6 t par mois, le banc s'effondre ; un banc vidé met environ 4 ans à revenir à moitié.

**Le défaut des anciennes options** : « Quotas » (jamais sous la moitié du stock) tombe exactement au meilleur niveau et ne coûte rien, alors que le texte annonçait moins de poisson ; « Repos biologique » n'était pas un mois sans pêche mais 8 % de poisson en moins toute l'année.

**Montrer les chiffres** : Agriculture › Pêcheries, un tableau « Bancs de poisson », une ligne par case côtière (stock, équilibre, prise soutenable, prise actuelle, état : sain, surpêché, effondré) ; les repères dans le texte de la cérémonie ; une alerte quand une case pêche plus que sa prise soutenable.

**Les options** :

- **Pêche libre** (actuel) : rien n'est contrôlé, le banc peut s'effondrer.
- **Quotas** : chaque case est limitée à sa prise soutenable, partagée entre ses pêcheries ; il faut des gardes-pêche payés par l'Agriculture (nombre à calibrer) ; les pêcheurs en trop chôment, les effectifs s'ajustent.
- **Repos biologique** : un vrai mois fermé par an (aucune prise ce mois-là) ; le banc se refait 30 % plus vite (environ 3,6 t par mois soutenables par côté au lieu de 3) ; pas de gardes, mais rien n'empêche l'effondrement si l'on surpêche.

**Codé dans le lot 3 (15 novembre 2026)** : un garde-pêche (Q) par case qui pêche ; le quota est tenu à proportion de l'efficacité de l'Agriculture (gardes en poste, budget, bureaux), et sous la moitié du banc il tombe à la moitié de ce que le banc se refait, pour qu'il remonte. Le repos ferme octobre. Calcul refait : avec le repos, le banc se refait de 3,9 t par mois en moyenne, soit environ **4,3 t par mois de pêche** (et non 3,6). Essai sur une case trop pêchée (7,2 t par mois de capacité pour un côté) : en pêche libre le banc s'effondre, avec les quotas il se tient à moitié plein (3 t par mois), avec le repos il s'effondre plus lentement. Voir CLAUDE.md.

### Les indépendants

Les cultivateurs du jeu sont les indépendants : les actifs sans emploi salarié qui habitent la capitale, un bourg ou un hameau ; chacun cultive 1 ha libre et récolte 0,6 t par an ; la famille mange, le surplus se vend. Le statut des arrivants (Intérieur) dit qui peut le devenir, le régime foncier (Intérieur) comment il tient son hectare, l'Agriculture comment on l'aide.

- **Libres** (actuel).
- **Vulgarisation** : un agent qualifié (Q) pour 100 indépendants, payé par l'Agriculture ; la récolte monte de **20 %** (se cumule avec le +10 % des titres de propriété).

Calcul (pour 100 indépendants, par an) : un agent coûte 1 920 ; +10 % de récolte ne rapporterait que 6 t de vivres (environ 1 500), d'où +20 % (environ 3 000) pour que l'option vaille le coup.

Pas de troisième option : coopératives et greniers recouperaient le Commerce.

### Fermes sur le dos d'âne côtier (validé)

Constat (case F16) : une ferme n'est jamais refusée à cause de la forêt (une case boisée garde 30 % de terre utile, 750 ha) ; elle est refusée par le terrain, qui doit être plat (plaine, plateau, vallée du fleuve). Sur la carte de départ, 19 des 92 cases boisées sont sur le dos d'âne côtier (30 à 80 m), comme F16. Des collines se cultivent : **une ferme est autorisée sur le dos d'âne, à 80 % du rendement** (paramètre dans `data.js`). Montagne et col restent fermés aux fermes.

## Relations extérieures (validé)

La tutelle reste chez le Gouverneur, en attente de la diplomatie.

### Orientation (le seul choix fondateur)

Les deux côtés sont traités pareil.

| | Équilibre (actuel) | Vers la mer | Vers le continent |
|---|---|---|---|
| Relations de départ | tous à 50 | Bahari et Visiwani +10, voisins de terre −5 | Agba, Miji, Aarin, Irin +10, la mer −5 |
| Missions vers eux | prix actuel | −25 % | −25 % |
| Visites spontanées | 1,5 par an | plus fréquentes de leur part | plus fréquentes de leur part |
| Bonus de route | aucun | fret maritime −10 % sur leurs routes | droit de transit −5 points |

### Consulats : un outil du ministère, pas une doctrine

C'est la base de la diplomatie, et l'on n'a pas les moyens de changer de doctrine en cours de route : ce n'est donc pas un choix.

- On ouvre un consulat dans un pays pour un **coût d'implantation** (environ 2 000 chez un voisin, 6 000 à Bahari ou Irin, à calibrer).
- Il coûte environ 700 par mois : le consul (D) et **2 assistants (N)**.
- L'un des assistants fait **la navette** autant de fois par an que le trajet le permet (environ 6 fois pour un voisin, 2 à 3 fois pour Bahari ou Irin).
- Une mission vers ce pays devient **une requête** : déposée au ministère, prise par l'assistant à son prochain passage, traitée sur place par le consul ; la réponse revient avec la navette suivante. On ne mobilise plus d'envoyé et on ne paie plus de voyage.
- Le corps diplomatique attend le bâtiment des Relations extérieures (comme aujourd'hui).

### Missions à la demande des ministères : des contrats types (proposition)

Point de départ : la délégation de signature est une bonne idée, mais la négociation est complexe ; et dans les faits, l'auteur signe toujours un contrat **avant** de démarrer une industrie. Plutôt qu'un réglage général de délégation, chaque ministère demande la mission dont il a besoin, avec son mandat, et les Relations extérieures la mènent.

| Contrat | Demandé par | Ce qu'il apporte | Ce qui le distingue |
|---|---|---|---|
| **Liquidités** | Finances | un prêt | montant, taux maximal, garantie (douane ou exportations) : le crédit bilatéral actuel |
| **Débouché** | Économie ou Commerce | un acheteur pour un bien qu'on ne produit pas encore, ou pas assez | préavis = durée du chantier du site + 3 mois, puis montée en charge ; volume calé sur le site prévu |
| **Démarrage** (contrat fondateur industriel) | Économie | de quoi lancer une industrie : l'acheteur, des techniciens détachés par le partenaire pendant 2 à 3 ans, un prêt pour le chantier | remboursé en partie en nature sur la production (comme le contrat mixte actuel) |
| **Recherche scientifique** | Recherche | le partenaire met au point une amélioration chez nous, ou forme nos techniciens | prix et durée ; ses chercheurs viennent (pas besoin de diplômés libres) ; adoption plus rapide |
| **Fournisseur** | Commerce | un approvisionnement régulier | le contrat d'achat actuel |
| **Transit** | Commerce ou Transports | le passage par un pays voisin | l'accord de transit actuel |

D'autres viendront au besoin (main-d'œuvre sous contrat, avec le modèle d'immigration, etc.).

- Le ministère dépose sa demande avec son **mandat** (prix minimal ou maximal, volume, durée, taux…).
- Les Relations extérieures l'envoient quand un envoyé est libre, ou la confient à la navette d'un consulat.
- **Dans le mandat, le ministre signe ; hors du mandat, le dossier vous revient** avec la contre-offre du partenaire. C'est la délégation, cadrée par le besoin.
- Règle d'export à garder en tête : le développement passe par l'exportation ; un mandat « prix au moins égal au prix intérieur » refuserait presque tout au début. Le mandat par défaut d'un débouché : prix au moins égal au coût de revient prévu du site.

### Qui accepte un contrat de démarrage : la carte des intérêts (validé)

Un pays n'aide à lancer une industrie que si c'est son intérêt.

- **Carte des intérêts**, par pays et par bien, tirée de ce que chaque pays achète et vend (`MARKETS`) :
  - **favorable** : il achète le bien et ne le produit pas ; il propose un démarrage (acheteur, techniciens détachés, prêt) ;
  - **neutre** : il ne l'achète ni ne le vend ; au mieux un contrat de vente simple ;
  - **concurrent** : il vend lui-même le bien ; il refuse de lancer l'industrie, sauf s'il est naïf.
  - Sur la carte actuelle : huile de palme, Bahari, Irin et le marché lointain favorables ; fer et outils, Bahari et Irin concurrents ; poisson, Miji partagé (il en achète et en vend) ; bois et calcaire, Visiwani et Miji favorables.
- **Naïveté** (0 à 100, par pays et par bien) : la chance qu'un concurrent accepte quand même. Elle part de la taille du pays (Bahari et Irin environ 10, Miji environ 40, Visiwani, Agba et Aarin environ 60) et baisse à mesure que Rasi exporte ce bien, vers n'importe quel pays (par exemple −2 points par tonne exportée par mois, à calibrer) ; elle ne remonte pas.
- **Le besoin** : un pays qui manque du bien (demande extérieure, guerre d'Aarin) monte d'un cran : un neutre devient favorable, un concurrent est jugé comme un neutre.
- **Repli** : un concurrent qui refuse, ou un neutre, propose un **contrat de vente simple** s'il achète le bien (il achètera ce que Rasi produit, sans l'aider à démarrer) ; sinon il refuse, en disant pourquoi.
- **L'étude de marché révèle** l'intérêt et la naïveté. Sans étude, le ministre répond « intérêts inconnus » et l'étude devient la première étape, comme pour les acheteurs connus des grands programmes. Le ministre s'en sert dans sa réponse à un objectif : « démarrage possible avec Bahari ; Irin refusera, mais achètera ensuite ».

## Recherche (validé)

### Réparer le modèle des programmes (pas un choix)

**Pourquoi l'ancien coût était étrange.** Le coût d'un programme additionnait deux choses : l'effort, plus cher si l'on va plus vite que le rythme normal (urgence), et une équipe unique payée 1 300 par mois pendant toute la durée. Plus court, on paie l'urgence ; plus long, on paie l'équipe plus longtemps. Exemple, la charrue attelée (rythme normal 18 mois) :

| Durée | 6 mois | 12 mois | 18 mois | 24 mois | 36 mois |
|---|---|---|---|---|---|
| Coût | 49 800 | 36 600 | 37 400 | 45 200 | 60 800 |

Le moins cher tombe vers 14 mois. Et un programme n'a qu'une équipe : on ne peut pas en ajouter, et la page ne dit pas que la limite, ce sont les diplômés (D) et techniciens (T) libres.

**Le nouveau modèle** :

- un programme est une quantité de travail ; vous choisissez **le nombre d'équipes** ; chaque équipe coûte environ 2 000 par mois (salaires et essais), calé pour qu'une équipe au rythme normal coûte à peu près ce qu'elle coûte aujourd'hui ;
- 1 équipe : le plus lent et le moins cher ; 2 équipes : 60 % du temps ; 3 équipes : 45 % du temps ;
- **le pourquoi est écrit à l'écran** : au lancement, une ligne par nombre d'équipes (durée, coût, salaires et essais) et la raison : deux équipes ne vont pas deux fois plus vite, elles partagent les mêmes essais et se gênent ; aller plus lentement n'est jamais plus cher ;
- la page montre les diplômés et techniciens libres, le nombre d'équipes possibles, et où en trouver (immigration qualifiée, techniciens d'Irin, contrat de recherche scientifique).

L'apprentissage par la pratique reste.

**Précision de l'auteur (15 novembre 2026)** : on garde les équipes et on ajoute un **rythme**. Une recherche urgente, c'est une prime de stress, des heures supplémentaires et des achats massifs d'outils et de biens de consommation qui auraient dû être étalés : d'où le surcoût. Les essais sont de **vrais biens** (outils, biens de consommation), pris dans les stocks du pays ou importés par la Société nationale ; s'ils manquent, le programme ralentit. Codé dans le lot 2 (voir CLAUDE.md).

### Licences étrangères : abandonnées

L'idée (acheter à l'étranger une amélioration déjà au point) était peu claire. Elle revient sous une forme lisible : le **contrat de recherche scientifique** des Relations extérieures.

### Qui cherche (joue sur le temps d'adoption)

| | Le ministère (actuel) | Les entreprises | Mixte |
|---|---|---|---|
| Qui paie | le ministère de tutelle | chaque entreprise publique met environ 10 % de ses bénéfices dans la recherche de sa filière, seule | les entreprises sur leurs bénéfices, le ministère en plus pour les filières en perte |
| Qui en profite | tous les sites, publics et privés | d'abord les sites de l'entreprise ; les autres après 12 mois (secret de fabrication) | selon qui a cherché |
| Adoption | comme aujourd'hui : 4 semaines de formation, rendement de départ 50 % | plus rapide chez elle : 2 semaines, rendement de départ 75 % (elle a mis au point l'amélioration) | selon qui a cherché |
| Revers | le Trésor paie | moins de dividendes ; les filières en perte (fer, outils, savon) ne cherchent jamais, alors que ce sont elles qui en ont besoin | le Trésor paie les filières en perte |

Chiffres à calibrer.

### Diffusion des améliorations

- **Libre** (actuel) : chaque entreprise adopte et paie.
- **Subventionnée** : le Trésor paie la moitié de l'adoption, pour les entreprises publiques comme pour le privé.
- **D'office** : chaque site public adopte dès qu'une amélioration est au point, s'il a un Q ou un T.

## Santé et Défense (mis de côté pour le moment)

Pas de choix fondateur pour l'instant. Idées gardées pour la reprise :

- **Santé** : elle dépend de « Où vivent les gens » (Intérieur, validé, à coder d’abord). Aujourd'hui les fièvres ne frappent que les camps et les hameaux, où presque personne ne vit, et la capitale n'en a jamais : un choix sanitaire ne changerait presque rien. Une fois la population répartie, le risque de fièvre porterait sur les lieux entassés (habitat précaire de la capitale et des bourgs, camps, hameaux), et trois politiques auraient un sens : les soins (dispensaires), l'hygiène (savon et puits dans l'habitat précaire), les équipes mobiles (un soignant qui suit les camps). Qui soigne (privé, prestataire, public) reste aux missions de l'État (Gouverneur). Plus tard : la quarantaine au port, avec des épidémies apportées par les navires.
- **Défense** : le jeu n'a qu'un avant-poste pour 100 km de frontière ; il faudrait pouvoir bâtir plusieurs postes frontière (environ 10 km chacun), puis choisir comment tenir la frontière (le passage seulement, les passages, frontière gardée), avec la contrebande et les entrées clandestines à construire. Un début de marine : des **garde-côtes** (une chaloupe dans un port, 1 Q et 4 N, environ 25 km de côte) qui font respecter les quotas de pêche de l'Agriculture sur la côte surveillée, puis plus tard la douane en mer. La force armée (milice, troupe permanente, garnison de la tutelle) attendra une menace.

## Gouvernement (lot 2 de la consigne v3)

Déjà fait : Participations publiques, répartition annuelle de l'excédent (50 % dividende, 30 % expansion, 20 % réserve), annuaire des personnalités au Conseil.

### Objectifs annuels (validé)

Pour alléger la conduite des chantiers et avoir un gouvernement actif ; c'est aussi ce qui prépare la mise en vie des personnages.

1. **Le 1er octobre, l'écran des objectifs de l'année suivante.** La première fois le 1er octobre 1861 (pour 1862), puis chaque année. La partie se met en pause, comme pour une cérémonie. Avant cette date (la fondation), on lance les chantiers comme aujourd'hui. Pourquoi octobre et pas novembre : il faut trois mois pour commander les matériaux (une cargaison met 4 à 6 semaines à traverser, puis attend le quai), recruter le corps des ouvriers et mener une mission de débouché ; et neuf mois de l'année sont déjà observés, donc les propositions sont réalistes. Dans la vraie vie aussi, le budget se prépare l'été et se présente à l'automne.
2. **Les objectifs.** Chaque ministre propose 2 à 4 objectifs, tirés de ses recommandations (qui calculent déjà ce qui compte le plus). Vous gardez, retirez, ajustez la cible, ou ajoutez un objectif d'une liste. Chaque objectif a un chiffre que le jeu sait mesurer (exemples : couverture alimentaire à 100 % ; 40 t de bois scié par mois ; quai à 150 t par semaine ; habitat précaire sous 10 % ; solde courant positif). Les échéances de la commission (sièges, cadastre, état civil, dispensaire, avant-poste) y entrent d'office.
3. **La marche à suivre.** Pour chaque objectif retenu, le ministère propose ses étapes : les chantiers (lieu, coût, matériaux, durée) et le reste (licences, missions, effectifs, programmes de recherche). Vous validez, ou vous retirez une ligne.
4. **Le programme de l'année** : les chantiers de tous les ministères, dans l'ordre de priorité de vos objectifs, avec leur coût total face au plafond des Travaux publics de l'année qui vient (estimé). L'écran montre aussi les chantiers de l'année en cours qui seront probablement reportés (coût restant face au plafond restant).
5. **D'octobre à décembre, on prépare** : la Société nationale commande les matériaux des premiers chantiers, le corps des ouvriers recrute ; les chantiers démarrent le 1er janvier.
6. **Pendant l'année** : les chantiers démarrent seuls, dans l'ordre, selon les équipes et le plafond. Seules les exceptions remontent (chantier bloqué, dépassement de coût, urgence) : au parapheur quand il existera, en dossier d'ici là. On peut toujours commander un chantier hors programme : c'est une décision lourde, prise sur le plafond de l'année, et l'écran dit quel chantier prévu passe alors à l'année suivante.
7. **Le plafond bloque** : les chantiers validés qui ne tiennent pas dans l'année passent à l'année suivante, **en tête** de la liste, devant ceux des nouveaux objectifs (ils ont été validés d'abord) ; on peut les réordonner à l'écran d'octobre.
8. **Le 1er janvier, le bilan de l'année close**, avec les rapports annuels : chaque objectif atteint ou manqué, avec la raison (matériaux, ouvriers, plafond, fonds), noté dans la fiche du ministre. Les chantiers réellement reportés passent en tête du programme.
9. **Entreprises publiques** : leur programme d'expansion annuel apparaît sur le même écran, sous les Participations publiques. Les chantiers privés restent à part.
10. **Plus tard (personnages)** : un ministre compétent fera de meilleures propositions (meilleurs lieux, délais justes) ; son orientation colorera ses choix (site public ou licence au privé) ; on pourra remplacer celui qui manque ses objectifs.

### Parapheur du gouverneur (proposition)

- Une seule boîte où se prennent les décisions : dossiers des ministères, licences et concessions hors règle, offres et contre-offres hors mandat, nominations, objectifs annuels, exceptions des chantiers, urgences qui demandent une décision. Dans les ministères, on consulte : la pièce y apparaît en lecture, « en attente au parapheur », avec un lien.
- Trois piles : urgent (échéance cette semaine ou crise), lourd (contrat, prêt, nomination, gros chantier, chantier hors programme), courant ; les 10 premières pièces visibles. Une pièce non signée passe à la semaine suivante, et le problème continue.
- **Délégations, une seule page au parapheur** : licences par règle (Commerce), appels d'offres de chaque ministère porteur (Travaux publics), concessions par règle (Agriculture), mandats des contrats types (Relations extérieures), renouvellement aux mêmes conditions d'un contrat bien livré, petits chantiers sous un montant. Dans la règle, le ministre signe seul ; hors règle, la pièce vient au parapheur. Chaque mois, une ligne « ce que vos ministres ont signé » au Journal officiel. C'est l'écran unique des règles demandé avec les Travaux publics.
- Le programme de chantiers sur 3 mois de la consigne est remplacé par les objectifs annuels.

### Noms par ethnie (proposition)

| Ethnie | Langue des noms | Pays (proposition) |
|---|---|---|
| Adjedji | wolof | les fondateurs |
| Akoni, Alagbede | yoruba | Agba |
| Wavisiwani, Waungwana | swahili | Visiwani, et la côte de Miji |
| Olusho | peul | Aarin (éleveurs de la plaine) |
| Wakulima | xhosa (nom de famille = prénom du père) | les migrants du continent |

Règles : 8 lettres au plus, prénom et nom de la même langue, pas de doublon, jamais un mot déjà utilisé par le jeu (Baraka, Nuru, Bahari…), jamais de noms togolais ; remplacer les noms kényans actuels. Question ouverte : la langue des gens d'Irin et de Bahari.

### Communication (proposition)

Un ministère pour le seul Journal officiel n'aurait rien à faire : le Journal officiel reste chez le Gouverneur, et publie aussi les signatures du parapheur. Le ministère naîtra avec les postes et le télégraphe (la navette des consulats pourrait devenir un service postal).

## Grands programmes nationaux (validé)

Un grand programme est un objectif sur plusieurs années (3 à 5), préparé d'avance, porté par un ministère pilote avec des ministères associés. Il se branche sur les objectifs annuels : une fois adopté, sa tranche de l'année arrive déjà remplie à l'écran du 1er octobre ; le joueur ne fait que la valider. But : lâcher du lest au joueur.

### Lancement et faisabilité

- Le Gouverneur adopte un grand programme **quand il veut** (page « Grands programmes » du Gouverneur, ou à l'écran d'octobre).
- Le ministère pilote fait d'abord l'**étude de faisabilité** (2 à 4 semaines) : plan, coût, durée, conditions, risques.
- **Le démarrage dépend du budget** : si ce qui reste du plafond des Travaux publics de l'année couvre la première tranche, il démarre tout de suite ; sinon il entre au programme de l'année suivante ; ou le joueur relève le plafond, ou finance autrement (prêt, contrat de démarrage).
- Des **points d'arrêt** : si une étape échoue (par exemple pas de fer trouvé), le programme s'arrête avant de dépenser la suite.
- **Règle des 10 niveaux** : un bâtiment est prévu pour 10 niveaux ; au-delà, le ministre compare une extension de 5 places et un bâtiment neuf (voir « Agrandir un site », plus bas), dans les programmes, le programme de l'année et l'expansion des entreprises publiques.

### Projets économiques : le joueur fixe l'objectif, le ministre répond

Le joueur donne le produit, le volume et la date (par exemple « exporter 20 t d'huile de palme par mois en 1865 »). Le ministre répond selon ce que le jeu sait (ressources de la carte, acheteurs connus, ouvriers libres, plafond, durée des chantiers) :

- **faisable tel quel**, avec son plan et son coût ;
- **faisable autrement**, avec une contre-offre (« 15 t en 1865 et 20 t en 1866 pour 11 000 », ou « 20 t en 1865 avec un contrat de démarrage ») ;
- **pas faisable**, avec la raison (pas de gisement connu, pas d'acheteur connu, pas assez de poisson).

Le joueur accepte la contre-offre ou change son objectif. Le ministre construit sa réponse sur le **modèle de filière** : le site qui produit, l'atelier, l'entrepôt sur le chemin, un port qui exporte ce produit, le contrat de débouché (préavis = durée du chantier + 3 mois), la recherche de la filière. **Les acheteurs doivent être connus** : si l'étude de marché du pays visé manque ou a plus de 12 mois, elle devient la première étape du programme.

**La recherche et toute la chaîne dans le plan (validé)** : beaucoup de filières ne sont rentables qu'après une amélioration de la recherche (fer au bas fourneau, outils au fer local, savon : en perte au départ, par choix). Constat de l'auteur, sur une partie « savon » : la charbonnerie produisait plus que la savonnerie n'en prenait, et le surplus de charbon de bois a fini vendu à perte à un voisin. Le ministre le dit et le met dans son plan :

- le **coût de revient prévu** aujourd'hui, face à la parité import et au meilleur acheteur connu, puis avec chaque amélioration de la filière (coût théorique de la Structure des coûts) ;
- s'il faut une amélioration pour être rentable, le **programme de recherche devient une étape du plan** (équipes, rythme, durée, coût), avec un point d'arrêt ; la contre-offre peut décaler la date, ou proposer de produire à perte en attendant, avec la perte chiffrée par mois et qui la paie (avance du Trésor, subvention) ;
- **toute la chaîne est dimensionnée ensemble** : les sites en amont (la charbonnerie d'une savonnerie, par exemple) à la mesure de ce que prend l'aval, pour ne pas devoir brader un surplus à l'étranger ; s'il reste un surplus, le plan dit où il part (ménages, export, et à quel prix face au coût de revient).

Exemples de filières, aux coûts des chantiers de 1860 : huile de palme (3 palmeraies, entrepôt d'export, savonnerie : environ 10 700 ; Bahari, Irin, marché lointain) ; poisson (6 pêcheries, quai sauvage, entrepôt : environ 13 000 ; Visiwani, Miji) ; bois (exploitation forestière, 2 fosses de sciage, entrepôt : environ 8 400) ; calcaire (carrière, entrepôt : environ 8 100) ; fer du nord (prospection avec point d'arrêt, piste du col, mine, charbonneries, bas fourneau, forge, contrat de démarrage : environ 40 000, en perte au départ).

### Catalogue des autres projets (préparés d'avance)

| Projet | Pilote | Ce qu'il vise | Ce qu'il bâtit ou fait | Coût indicatif (1860) |
|---|---|---|---|---|
| **Prospection du pays** | Économie | connaître le sous-sol | campagnes de reconnaissance sur les 280 cases de terre, puis études détaillées des indices de fer | environ 7 000 de frais et 21 000 de salaires des équipes, plus 1 500 à 2  500 par étude ; 1 an avec 3 équipes |
| **Présence de l'État** | Intérieur | une part de la population couverte (par exemple 90 %) | le moins de postes possible pour couvrir le plus de monde : un poste de police seulement dans un bourg ou là où il couvre au moins environ 300 habitants à 5 km (un poste coûte environ 10 800 par an) ; un état civil pour 2 500 habitants ; coût par habitant couvert affiché | environ 700 par poste et 2 200 par état civil, plus le fonctionnement |
| **Bourgs-relais** | Intérieur | un bourg à chaque étape de route (la fin d'un tronçon de 30 km), les futurs districts | urbanisme, entrepôt, marché | environ 14 400 par bourg |
| **Route du nord** | Travaux publics | relier la capitale au col et à la frontière | piste en tronçons de 30 km, puis route empierrée | environ 12 300 par tronçon de piste |
| **Route de la côte** | Travaux publics | relier la capitale, les plages et l'est | 3 tronçons de piste | environ 37 000 |
| **Port est** | Transports | une deuxième porte d'entrée | quai sauvage, port moderne, urbanisme, route vers la plaine | environ 75 000 à 90 000 |
| **Réseau d'entrepôts** | Transports | un entrepôt à chaque bourg et à chaque étape | entrepôts et charrettes | environ 4 800 chacun |
| **Réseau routier d'un district** | selon l'administration du territoire (l'État en directe, le district en mixte ou décentralisée) | relier le bourg à ses hameaux, sites et entrepôts, dans le carré du district (10 km) | pistes | environ 410 par km (environ 16 000 pour 4 branches de 10 km) |
| **Cadastre du pays** | Intérieur | titres et impôt foncier | bureau du cadastre, recensement des cases | environ 3 300, puis le fonctionnement |
| **Fin de l'habitat précaire** | Intérieur | habitat précaire sous 10 % (utile avec l'immigration par pays et les réfugiés) | lotissements, bois pour les places, présence de l'État dans les hameaux | selon l'ampleur |
| **Villages de colons** | Intérieur | l'État installe des colons sur une case avant d'y mettre de l'activité | bourg, piste, poste, terres (avec « Où vivent les gens » et le régime foncier) | selon le lieu |
| **Accueil des réfugiés d'Aarin** (dès 1868) | Intérieur | loger les réfugiés sur le plateau nord | camps, hameaux, bourg, vivres, état civil (à construire, lot 9 de la consigne) | selon le nombre |
| **Ouverture d'un pays** | Relations extérieures | un vrai partenaire commercial | consulat avec navette, étude de marché, accord commercial | implantation et fonctionnement du consulat |
| **Route d'Irin** | Relations extérieures | commercer avec Irin par la terre | accord de transit, piste du col, entrepôt frontière | piste et entrepôt, plus le droit de transit |
| **Programme scientifique** | Recherche | une amélioration clé pour le pays (par exemple la sylviculture) | équipes de recherche, contrat de recherche scientifique | selon le nombre d'équipes |

Plus tard, avec la Santé et les districts : dispensaires de district (environ 3 100 chacun), écoles.

### Suivi et évaluation

1. **La fiche du programme**, trois niveaux d'indicateurs : **réalisations** (chantiers achevés, sites ouverts), **résultats** (production, exportations, couverture, habitants installés), **effets** (or gagné, emplois, recettes, prix ; pour une route : **coûts logistiques évités**, calculés sur les trajets et les tonnages de l'année précédente refaits avec les nouveaux temps de trajet, à 4,2 par charrette et par jour, pour mesurer l'effet de la route sans la hausse du trafic). À l'adoption : le point de départ, la cible, des étapes datées pour chaque année.
2. **Le suivi** : chaque mois, une ligne par programme au Gouverneur (avancement réel face au prévu, coût engagé face au prévu, prochaine étape), avec un tampon vert (à l'heure), orange (moins de 3 mois de retard ou moins de 15 % de dépassement) ou rouge (au-delà) ; chaque trimestre, un rapport du ministre pilote (ce qui avance, ce qui bloque — matériaux, ouvriers, plafond, fonds, débouché — et ce qu'il propose) ; un programme rouge envoie une pièce « programme en difficulté » au parapheur (en dossier d'ici là).
3. **Les revues** (au 1er janvier avec les objectifs annuels, et à mi-parcours) : continuer, ajuster (cible, délai, budget, sur contre-proposition du ministre) ou arrêter.
4. **L'évaluation finale** : cible atteinte, partielle ou manquée ; coût et délai réels face aux prévus ; effets réels face aux promis ; verdict noté dans la fiche du ministre et rangé aux archives du Gouverneur. Plus tard, avec les personnages, l'écart entre promis et livré servira à juger les propositions suivantes du ministre.

## Agrandir un site : le bâtiment et son équipement (validé)

**Constat** : un niveau coûtait 60 % du site × le niveau atteint, en matériaux et en travail, avec la même équipe au plus ; la durée grandissait autant que le coût, et un site n'avait qu'un agrandissement à la fois. Monter une exploitation forestière du niveau 1 au niveau 10 coûtait 27 fois le site (environ 46 000) : des sites neufs bâtis en parallèle allaient plus vite et coûtaient moins cher. Les ministères ne le savaient pas : le programme d'expansion prenait le chantier le moins cher sans regarder la capacité gagnée, et la recommandation « un site peut grandir » ne comparait rien.

**Nouvelle règle** (C = coût d'un site ou d'un entrepôt selon la règle d'avant, gabarit seul) :

1. **Le bâtiment est prévu pour 10 niveaux et coûte cher à lancer**, surtout en salaires (terrasser, ouvrir le front, pistes, camp), avec du bois brut, du bois scié et des outils. Le coût et sa composition dépendent de la nature du site (tableau ci-dessous). Le parc de stockage des sites primaires s'ajoute comme aujourd'hui.
2. **Un niveau** (+50 % de postes ; +300 t pour un entrepôt) **reste un chantier d'agrandissement**, comme aujourd'hui, mais à prix fixe : il ne grandit plus avec le niveau atteint. Il se paie surtout en bois scié, en outils et en salaires : une demande sûre pour les scieurs (environ 9 à 46 t de bois scié par niveau). Un niveau à la fois par site.
3. **Au-delà du niveau 10, une extension de 5 places** : un chantier qui coûte la moitié du bâtiment (matériaux et travail), puis le niveau 11 à son prix ; les niveaux 12 à 15 se paient au prix d'un niveau ; une autre extension mène à 20, et ainsi de suite. Même règle pour les entrepôts et les docks d'un port.
4. **Réglage** : un site monté au niveau 5 (le milieu du bâtiment) coûte au total 60 % de la règle d'avant. Les niveaux 1 et 2 coûtent plus qu'avant (environ 140 à 180 %, le bâtiment est lourd), le niveau 10 environ 25 %. La construction reste une part réelle du PIB, payée en bois scié et en salaires.
5. **Ce qui borne toujours** : le gisement (2, 3 ou 5 niveaux), la forêt et la palmeraie de la case, la terre libre (chaque niveau prend ses hectares comme aujourd'hui), les ouvriers libres, les ventes (ajustement des effectifs). Le plafond de 10 niveaux par type (`EXPAND.maxLevelByType`) devient la taille du bâtiment.
6. **Les ministres comparent les voies** dans toutes leurs propositions (objectifs, grands programmes, recommandations, programme d'expansion) : monter un niveau, bâtir une extension, ou bâtir un site neuf ailleurs (en parallèle, donc plus vite, mais avec une place dans la file des Travaux publics et une case de plus). Ils donnent le coût, la durée, la terre et les places de chantier, et disent pourquoi. Le programme d'expansion classe par coût pour la capacité gagnée.

| Nature | Bâtiment | Composition du bâtiment (en valeur) | Un niveau | Composition d'un niveau (en valeur) |
|---|---|---|---|---|
| Terre (forêt, palmeraie, ferme) | 1,5 × C | 60 % salaires, 15 % bois brut, 10 % bois scié, 15 % outils | 0,68 × C | 40 % salaires (défricher, planter), 30 % bois scié, 30 % outils |
| Carrières et mines (calcaire, argile, fer) | 2,5 × C | 60 % salaires, 15 % bois brut (étais), 15 % bois scié, 10 % outils | 0,43 × C | 30 % salaires (front de taille), 40 % bois scié, 30 % outils |
| Ateliers (fosse de sciage, charbonnerie, briqueterie, bas fourneau, forge, savonnerie) | 3 × C | 45 % salaires, 25 % briques ou calcaire, 20 % bois scié, 10 % outils | 0,3 × C | 10 % salaires, 50 % bois scié (établis, hangars), 40 % outils |
| Pêcheries | 1,5 × C | 40 % salaires, 40 % bois scié (débarcadère, séchoirs), 20 % bois brut | 0,68 × C | 10 % salaires, 60 % bois scié (la barque), 30 % filets et outils |
| Entrepôts et docks | 2 × C | celle du gabarit actuel | 0,7 × C | 15 % salaires, 60 % bois scié (rayonnages, charpente), 25 % briques |

Les multiplicateurs et les compositions sont des réglages par nature dans `data.js`, à ajuster en jouant ; la référence (niveau 5, 60 %) aussi.

Ordres de grandeur, aux prix de 1860 (gabarit seul) :

| Site | Site neuf (avant → après) | Un niveau | Total au niveau 5 (avant → après) | Total au niveau 10 (avant → après) |
|---|---|---|---|---|
| Exploitation forestière | 1 700 → 2 550 | 1 150 | 11 900 → 7 150 | 47 700 → 12 900 |
| Carrière de calcaire | 2 700 → 6 700 | 1 140 | 18 800 → 11 300 | 75 100 → 17 000 |
| Briqueterie | 1 600 → 4 800 | 480 | 11 200 → 6 700 | 44 800 → 9 100 |
| Pêcherie | 720 → 1 100 | 490 | 5 100 → 3 000 | 20 200 → 5 500 |
| Entrepôt | 3 100 → 6 150 | 2 150 | 24 500 → 14 750 | 99 600 → 25 500 |

Mesure (partie de 10 ans sans joueur, sièges et cinq sites publics) : la construction pèse 3,7 % du PIB, dont 80 % de sièges, ports et routes, que cette règle ne touche pas ; elle porte surtout sur ce que bâtit le joueur.

- **Parties antérieures** : les sites et entrepôts existants ne paient rien de plus ; un site ou un entrepôt au-delà du niveau 10 reçoit les extensions qu'il lui faut, déjà payées ; un agrandissement en cours finit à son ancien prix.
- **Doctrine mixte** (tranché par l'auteur, en ligne, commit 5a2f5ac) : les entreprises publiques montent leurs sites de niveau, le moins cher d'abord, et ne bâtissent un site neuf que lorsque tous leurs sites sont plafonnés (niveau maximal, gisement, terre, forêt), programme d'expansion annuel compris ; l'État peut bâtir des sites neufs, mais pas les agrandir.
- **En ligne** (commit 05b3351, version 20261263) : un site au niveau 5 coûte 61 à 65 % de l'ancienne règle aux prix mondiaux (49 à 56 % aux prix intérieurs d'une partie en cours). Choix faits au code : C comprend le parc de stockage des sites primaires ; « briques ou calcaire » : briques en ville (bourg officiel ou capitale), calcaire dans la campagne, selon la case, entrepôts et docks compris (corrigé par l'auteur le 15 novembre 2026) ; une extension n'entre au programme d'expansion que sur un bâtiment plein, comptée avec le niveau qui la suit.
