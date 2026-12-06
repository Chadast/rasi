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

## Attribution des entrepôts existants (choix de la session maîtresse)

L'auteur, 6 décembre : « je ne rejoue pas les parties anciennes, sinon pour tester ; fais tes choix sur la partie de 1870 ». Une ancienne partie doit toujours se charger, mais l'attribution n'a pas besoin d'être fine.
- **Maintenant (correction D, centrales)** : l'entrepôt public de la capitale devient celui de la CAP (dans une partie neuve, le premier entrepôt bâti à la capitale en 1860). La CE prend un entrepôt annexe des docks s'il y en a un ; sinon elle passe par le port en transit et son entrepôt est mis en chantier (Commerce) à son premier contrat d'export. La marchandise d'un autre propriétaire qui se trouve dans un entrepôt attribué reste à son propriétaire et part au plus tôt (transport payé par lui).
- **Lot SI et réserve** : les autres entrepôts publics vont à la SI (ceux du port et des docks, et ceux qui gardent son stock) ; **lot CV** : ceux de collecte et de distribution d'une case passent à la CV de cette case.

## Questions ouvertes

1. Les conditions d'extension d'un entrepôt (CE d'abord) : qui décide, qui paie, quel déclencheur (taux de remplissage pendant N semaines) : sujet « règles pour construire plus d'entrepôts ».
