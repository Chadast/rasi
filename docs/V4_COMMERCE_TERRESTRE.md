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

## Propositions de la session maîtresse (à valider)

1. **Poste juxtaposé** : un par pays voisin (Agba, Aarin, Miji), bâti face à lui (projet du Commerce, douane de la Défense) ; il demande un accord avec le pays (Relations extérieures) ; il ouvre la route de ce pays ; il a un entrepôt de **transit** (mêmes surestaries que le port, saisie à 6 mois).
2. **De l'autre côté**, des caravanes étrangères apportent les importations au poste et y prennent les exportations ; leur fret est payé par l'acheteur, comme sur mer. De ce côté-ci, les charrettes de Rasi font le reste.
3. **Débit d'une route** : un nombre de tonnes par semaine, comme le quai d'un port.
4. **Ce qui voyage par terre** : le coût du transport fait le tri (biens chers et légers, bétail sur pied ; le bois brut ou le calcaire restent sur la mer), sans interdiction.
5. **Acteurs** : la centrale d'export livre ses contrats terrestres au poste du pays ; la Société d'importation importe par lui.
6. **Guerre d'Aarin** : ferme sa route certains mois (règle actuelle), le poste le dit.
7. **Immigration à pied et réfugiés d'Aarin** : inchangés (ils passent par les postes, avec ou sans poste juxtaposé).
8. **Ancienne partie** (choix de la session maîtresse, l'auteur ne rejoue pas les anciennes parties) : dans une partie où l'avant-poste ouvre déjà des routes, un poste juxtaposé est créé à côté de lui pour le pays qu'il regarde.
