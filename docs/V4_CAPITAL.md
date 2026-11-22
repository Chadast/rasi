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

## Périmètre (l'auteur, 22 novembre)

La mise à jour du capital est **la financiarisation de l'économie**. Elle regroupe, parce que rien de cela n'a été fait en v3 :

- une meilleure lecture des flux financiers ;
- les conglomérats ;
- les entreprises du BTP (qualification, groupement, appels d'offres : voir `V3_CHOIX_FONDATEURS.md`, « À tester en v3, sur le BTP ») ;
- les négociants ;
- le dividende ;
- **les districts** : leurs recettes, services, budget et emprunts sont décrits dans `V3.md` (lot 7) mais n'ont aujourd'hui **aucun effet** sur le jeu (`REGLES_DU_JEU.md`, « Districts » : bourg officiel de 1 000 habitants, chef de district, page de l'Intérieur). Ils aideront à la gestion quotidienne, notamment des marchés.

**Les PPP et les autres chantiers de `V3.md` (« Hors v3 » : réformes, cadre et processus des PPP, huilerie moderne, chemin de fer, compagnie maritime) en découlent** : ils viennent après la financiarisation, qui en est la base. `V3.md` classait l'ouverture de capital, les cessions et les conglomérats en v5 ; cette décision les ramène dans la v4.
