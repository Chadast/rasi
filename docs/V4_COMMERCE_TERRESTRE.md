# V4 : le commerce terrestre avec le nord (conception, 6 décembre 2026)

Statut : **conception, aucun code.** Partie 1 de la V4, étape logistique (avec les ports et les charrettes).

## Aujourd'hui

- Routes de terre (`ROUTES`, `data_freight_logistique_commerce_prix.js`) : Agba et Aarin (2 semaines, 10 la tonne, vivres), Miji (3 semaines, 10 la tonne, biens de consommation et outils), Irin (4 semaines par le col, 20 la tonne, fer et outils, accord de transit).
- Seul l'avant-poste nord ouvre ces routes, avec un dépôt de 200 t (`state.border`, `borderDepot`) ; les autres postes frontière ne servent qu'à l'immigration et à la douane (R13b). La guerre d'Aarin ferme sa route certains mois.
- Au-delà de la frontière, tout est abstrait (délai et fret) ; en deçà, les charrettes de Rasi font tout le trajet depuis la côte (le contrat de bois brut de Miji, dans la partie de 1870, n'a jamais rien livré). Avec les charrettes réalistes (≈ 8,9 par jour), environ 90 km de piste coûtent de l'ordre de 95 la tonne entre la côte et la frontière.

## Décisions de l'auteur

- **6 décembre** : « l'avant-poste nord est normalement administratif, et il faut un **poste juxtaposé** pour commercialiser » : l'avant-poste n'ouvre plus de route de commerce ; une route de terre s'ouvre par un poste juxtaposé (les douanes des deux pays au même endroit) face au pays.
- **6 décembre** : « le col n'est pas une contrainte ».
- **6 décembre** : **tout ce qui touche à Irin est suspendu** (« suspends le dev autour d'Irin ») : Irin garde ses règles actuelles ; rien de cette conception ne s'applique à lui.

- **6 décembre, géographie** : Rasi est l'Afrique du Sud, Miji le Zimbabwe, Agba la Namibie, Aarin le Botswana, Irin le pays enclavé au nord ; la chaîne de montagnes occupe les 60 à 80 km, puis vient le plateau (80 à 100 km) : le col ne gêne pas le commerce. La particularité d'Irin est d'être enclavé.
- **6 décembre, validé** : un **accord de commerce** avec le pays (nouvel outil diplomatique) est exigé pour bâtir et faire tourner son poste juxtaposé ; propositions 4 à 8 ci-dessous validées ; pas de débit par route (irréaliste) : la limite est le poste, qui s'agrandit par niveaux ; la route change le coût et la durée, pas le volume. La gestion des ports et des postes par la centrale d'export viendra avec la mise à jour conceptuelle. À la fin de la partie 1 (flux), audit du code mort de la logistique et du commerce.
- **6 décembre, surestaries du poste** : celles du port (2 semaines gratuites, 0,5 par tonne et par semaine, saisie et liquidation à 50 % du prix du marché à 6 mois, le produit revenant au poste).

## Le poste juxtaposé (proposition de la session maîtresse, chiffres de départ)

- Un par pays (Agba, Aarin, Miji), à côté de son poste frontière ; décision du joueur au Commerce ; exige l'accord de commerce.
- Grandit d'un bloc par niveaux (1 à 5) : par niveau, **50 t par semaine** dédouanées (une charrette porte 1 t sur piste : environ deux caravanes de 25 chars), 200 têtes de bétail par semaine, **100 t** d'entrepôt de transit, 1 Q douanier et 4 N manutentionnaires de Rasi. Niveau 1 : 30 t de planches, 20 t de calcaire, 10 t de briques, 6 outils ; chaque niveau en plus : 20 t de planches, 10 t de calcaire, 4 outils.
- Entrepôts dédiés : cour d'arrivée (importations des caravanes, enlevées par les charrettes de Rasi), cour de départ (contrats de la centrale d'export, emportés par les caravanes), enclos (bétail). Le poste n'est le stock de personne. Dédouanement facturé au coût + 10 % ; la douane s'y perçoit. Poste saturé : les caravanes attendent en file de l'autre côté, la fiche le dit.
- Page du poste sur le modèle du port, sur un écran.

## Propositions de la session maîtresse (à valider)

1. **Poste juxtaposé** : un par pays voisin (Agba, Aarin, Miji), bâti face à lui (projet du Commerce, douane de la Défense) ; il demande un accord avec le pays (Relations extérieures) ; il ouvre la route de ce pays ; il a un entrepôt de **transit** (mêmes surestaries que le port, saisie à 6 mois).
2. **De l'autre côté**, des caravanes étrangères apportent les importations au poste et y prennent les exportations ; leur fret est payé par l'acheteur, comme sur mer. De ce côté-ci, les charrettes de Rasi font le reste.
3. **Débit d'une route** : un nombre de tonnes par semaine, comme le quai d'un port.
4. **Ce qui voyage par terre** : le coût du transport fait le tri (biens chers et légers, bétail sur pied ; le bois brut ou le calcaire restent sur la mer), sans interdiction.
5. **Acteurs** : la centrale d'export livre ses contrats terrestres au poste du pays ; la Société d'importation importe par lui.
6. **Guerre d'Aarin** : ferme sa route certains mois (règle actuelle), le poste le dit.
7. **Immigration à pied et réfugiés d'Aarin** : inchangés (ils passent par les postes, avec ou sans poste juxtaposé).
8. **Ancienne partie** (choix de la session maîtresse, l'auteur ne rejoue pas les anciennes parties) : dans une partie où l'avant-poste ouvre déjà des routes, un poste juxtaposé est créé à côté de lui pour le pays qu'il regarde.
