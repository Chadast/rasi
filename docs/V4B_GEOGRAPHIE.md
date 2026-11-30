# V4B : géographie (décisions de l'auteur, 30 novembre 2026)

Statut : **décisions de l'auteur, aucun code.** La géographie vient après la mise à jour des flux (V4A) et avant le capital (V4C). Le moteur géographique (archive `rasi_geo_moteur.zip`) a été exécuté : la carte convient à l'auteur ; seuls des défauts de détail restent à corriger.

## Nature de la mise à jour

- C'est une **refonte lourde** de la géographie, à faire **à plus long terme**.
- Le jeu actuel est **reconçu autour du moteur** : les lots miniers, les lots de forêt et les règles liées aux cases changent.
- Les calculs passent des cases à des **positions géographiques** ; la case reste une unité de visualisation et d'administration.

## Parties existantes

- Les parties existantes sont **perdues** : l'auteur est le seul joueur, ce n'est pas un problème. Pas de migration de positions à écrire.

## La carte

- Une seule carte, **fixe** : elle n'est pas régénérée à chaque partie. Le moteur est utilisé une fois, hors du jeu, et son résultat est conservé en fichiers de données lus par le jeu.
- Grille de 400 × 400 points de 250 m (160 000 points) ; cases de 5 km (20 × 20).
- Les fichiers produits sont à rendre compacts (aujourd'hui 2 à 3 Mo chacun).
- Le moteur ne tourne que pour refaire la carte.

## Distance

- Tout point A et B est relié au **réseau routier**. La distance est le **chemin le plus court sur ce réseau** (pas un ratio de route).
- Une seule fonction de distance pour tout le jeu (prix corrigé du transport, bourse, contrats entre districts), avec **mémoire des distances** recalculées seulement quand une route change.

## Districts

- Un district est borné par le versant principal d'un cours d'eau de plus de 100 m de lit (voir `V4_FLUX.md`).
- Le carré de 5 × 5 actuel est remplacé : une mise à jour dédiée est à venir sur ce point.
- Les versants des cours d'eau sont à exporter du moteur.

## Concessions

- Fini la concession par case : **concession exclusive par lot de 1 km²** (4 × 4 points de 250 m, environ 10 000 lots sur la carte).
- Des concessions plus larges sont possibles, toujours par **lots de 1 km² contigus**.

## Supabase

- **Dans les fichiers du jeu** : la carte (identique pour tous, lourde, jamais modifiée).
- **Dans Supabase** : ce qui change (sauvegardes, registre hebdomadaire et mensuel ; plus tard concessions et contrats).
- Le jeu n'appelle Supabase que pour le variable.

## Placement automatique des bâtiments

Le joueur ne pose pas les bâtiments : le jeu les place.

1. Corriger le moteur.
2. Concevoir, bâtiment par bâtiment, **comment il se place** et ce dont il a besoin (forêt, mine, etc.), pour fonder un **arbre de décision** de la pose des routes.
3. Une fois le placement des routes fait, poser les règles de construction **autour des routes**.

## Défauts de détail du moteur à corriger

- Écriture des fichiers sans encodage UTF-8 : plante sous Windows à la dernière étape.
- Orientation : l'image du viewer montre la lagune en bas, les données la placent au nord ; vérifier laquelle est inversée verticalement.
- Quelques erreurs de détail à relever à l'usage.
