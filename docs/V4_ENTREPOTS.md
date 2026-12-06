# V4 : les entités et leurs entrepôts (conception, 6 décembre 2026)

Statut : **conception, aucun code** (sauf les entrepôts des centrales, correction D de V4A-1c, à coder quand la règle d'attribution est fixée).

## Constat (code de 44c469d)

Presque tout le monde stocke dans les mêmes entrepôts publics, avec un registre de propriété (`snd.stock`, `z.paid`, invendu des producteurs, `w.reserve`) ; rien n'empêche un autre chemin d'y prendre (`freeStock` ne retire que les chantiers). Le port se remplit parce que chacun y laisse sa marchandise (partie de test, janvier 1862 : 253 t de bois brut, dont la plus grande part à la Société).

## Décisions de l'auteur (6 décembre)

« Si tout le monde a des entrepôts, le port ne devrait plus se remplir. » Les **entrepôts publics partagés disparaissent** : chaque entrepôt a un propriétaire.

| Entité | Son entrepôt |
|---|---|
| Producteurs | le **stockage de leur site** ; sa capacité croît de **25 % de la capacité initiale par niveau** (60 t au niveau 1, 75 t au niveau 2, 90 t au niveau 3…) |
| Société d'importation (SI) | **ses entrepôts personnels** ; elle ne se sert des entrepôts du port **qu'au démarrage** |
| Réserve nationale (RN) | ses entrepôts de réserve seulement |
| Centrale d'achat public (CAP) | son entrepôt, à la capitale |
| Centrale d'export (CE) | son entrepôt près du port ; **conditions pour étendre sa capacité à définir** |
| Centrale de ville (CV) | des entrepôts dans sa case |
| Chantiers | un stock de chantier sur le site |
| Bâtiments publics (et recherche) | **aucun stock** : ils consomment en flux tendu et la CAP les livre depuis ses entrepôts |
| Société de transport (ST) | la centrale de transport |
| Commerçants, ménages | inchangés (boutique ; rien) |
| Port | zone de transit (5 niveaux d'entrepôt par quai, surestaries, saisie à 6 mois : `V4_PORTS.md`) |
| Postes frontière | plus tard, avec le commerce terrestre avec le nord |

Surplus des producteurs (l'auteur) : « ils virent et ne surproduisent pas » : un site plein licencie et produit moins, rien ne part ailleurs (correction 2 de V4A-1c). « Plus tard, les groupes pourront faire des entrepôts. » La mention « entrepôts publics de la case » était une erreur de l'auteur.

## Questions ouvertes

1. À la mise à jour, à qui va chaque entrepôt public existant (proposition : celui de la capitale à la CAP, ceux du port et des docks à la SI, ceux de collecte et de distribution à la CV de leur case) ? Le stock qui s'y trouve suit son propriétaire.
2. Les conditions d'extension d'un entrepôt (CE d'abord) : qui décide, qui paie, quel déclencheur (taux de remplissage pendant N semaines) : sujet « règles pour construire plus d'entrepôts ».
