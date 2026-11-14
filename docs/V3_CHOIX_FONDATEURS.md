# Rasi v3 : design des choix fondateurs, ministère par ministère

Revue faite avec l'auteur à partir du 14 novembre 2026, après le lot 1. Les textes des options promettaient des choses que le jeu ne livrait pas : on reprend chaque ministère, on décide ce que chaque option fait vraiment, puis on code.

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

Deux choix seulement : la « Gouvernance locale » est fondue dans l'administration du territoire (Gouverneur), et on n'invente pas de troisième choix sans jeu derrière.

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

### Paiement des chantiers (proposition)

- **Avance au démarrage** : 10 % du marché, pour acheter les premiers matériaux.
- **Acomptes mensuels selon l'avancement** : le travail fait et les matériaux mis en œuvre dans le mois.
- **Retenue de garantie** : 5 % de chaque acompte, gardés jusqu'à la réception du chantier.
- Le crédit court de l'entreprise (3 à 6 mois) comble l'écart entre ses dépenses et les acomptes. Taux et parts dans data.js.

### Reprendre le chantier d'une entreprise en faillite (proposition)

- Le chantier s'arrête et reste en place avec son avancement (comme un chantier suspendu).
- Les matériaux déjà payés par l'État (avance, acomptes) et présents sur le chantier lui appartiennent : ils restent sur place.
- La cellule relance aussitôt, seule, un appel d'offres sur **le reste à faire** ; l'entreprise retenue reprend à l'avancement atteint.
- Le surcoût est payé d'abord par la retenue de garantie, puis par une **caution** exigée pour répondre (un pourcentage du marché, adossé au capital de l'entreprise) ; le reste est à la charge du ministère porteur.
- Sans aucune offre : régie si la doctrine le permet, sinon le chantier attend.
- Le reste de l'entreprise (stocks, dépôts, sites) suit les règles des friches.

### Automatiser : le joueur fixe des règles, les ministères les appliquent (proposition)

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

### Gisements : une limite et une capacité

- **Réserve** : chaque gisement a une quantité totale (en tonnes), qui s'épuise ; calcaire et argile, de grandes réserves ; paramètre dans data.js.
- **Capacité d'exploitation** : chaque gisement accepte un nombre maximal d'équipes d'exploitation à la fois (petit, moyen, grand), qui peuvent venir de plusieurs exploitants (entreprise publique, sociétés privées, entreprises de travaux). Remplace le niveau maximal d'un seul site par gisement.
- **Chaque site garde son propre niveau maximal** (à fixer par type de site, dans data.js) : un gisement peut porter plusieurs sites, chacun plafonné.
- **Lots** : un gisement est découpé en lots (chacun avec sa part de réserve et d'équipes).

### Propriété du sous-sol

- **Domaine de l'État** et **Mixte** (actuel) : inchangés, ils tiennent leurs promesses.
- **Concessions** : comme pour le pétrole, une concession porte sur **un lot ou un groupe de lots** du gisement, pas sur tout le gisement. Titulaire : d'abord celui qui l'a trouvé avec un permis, sinon la meilleure offre ; durée (par exemple 20 ans) ; redevance de 10 % des ventes ; retirée si elle n'est pas exploitée dans les mois qui suivent ; à la fin, le gisement revient à l'État.

## Agriculture (à faire)
