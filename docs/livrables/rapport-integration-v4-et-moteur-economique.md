# Rasi : rapport d'intégration de la V4 (hors géographie) et du moteur économique

24 décembre 2026. Rédigé dans Claude Duet (canal « planification et exécution du T4 »), à la demande de Charles. Aucun code n'est touché par ce rapport.

## 0. Comment lire ce rapport

**Objet.** Pour chaque concept qui reste à mettre dans le jeu, ce rapport dit : ce que c'est, comment et pourquoi il a été conçu, où il en est dans le code, puis tout ce qu'il faut pour l'intégrer (données, formules, arbres de recherche, fichiers touchés, sauvegarde, interface, dépendances).

**Ce que veut dire « moteur économique ».** Lecture retenue : la conception économique faite dans Claude Duet du 10 au 17 décembre, dont les livrables sont sur la branche `conception-refonte`, dossier `docs/livrables/` :

| Livrable | Contenu |
|---|---|
| `fiches-de-decision.md` | comportement des sites par catégorie, crédit par horizon |
| `economie-unitaire-doc.md`, `economie-unitaire-audit.md`, `tableurs/economie-unitaire.csv` | coût et prix de chaque bien, sept défauts corrigés |
| `demande-des-menages-par-etages.md` | panier à étages, niveau de vie de 1 à 10, modèle des pays, commerce |
| `elagage-des-industries.md` | les industries gardées pour la V4 |
| `fonctionnement-des-chaines.md` | chaînes coton, sucre, sel, poisson, logement, services, équipement, énergie, habitudes, eau, armée, Ateliers, mines, nations 1 et 2, couloirs, ports, douanes, États, fiscalité, dette, seconde puissance, trame |

S'y ajoute la note du projet claude.ai `claude/capital-comptes-dette-ppp-rasi.md` (nuit du 23 au 24 décembre) pour le volet capital.

**Statuts.** ✅ fait dans le code ; 🟡 fait en partie ; ❌ pas dans le code. État du code : `main` au commit `7fd7ae5` (24 décembre, version 20261417 ; audit refait l'après-midi, voir §1.4).

**Marques.** [D] décidé ou validé par Charles. [P] proposé dans la conception, pas contredit, à corriger au besoin. **[Intégration]** : note de ce rapport pour le codage, jamais une décision ; à valider avant de coder.

**Règles du dépôt à respecter pour chaque lot** (CLAUDE.md) : `SAVE_VERSION` qui monte avec une migration jouée une fois et une ligne au journal ; section de `docs/REGLES_DU_JEU.md` mise à jour ; ligne de `docs/BILAN_MAJ.md` ; `docs/CARTE_DU_CODE.md` à jour ; audit de la monnaie exact (aucun paiement sans payeur ni receveur).

## 1. Vue d'ensemble

### 1.1 Migration vers le moteur économique

| # | Concept | État | Où c'est conçu |
|---|---|---|---|
| A1 | Demande des ménages par étages et niveau de vie | ❌ | demande par étages ; chaînes (habitudes, équipement, énergie, eau, services, logement) |
| A2 | Nouvelles chaînes et nouveaux biens (16 bâtiments, 3 biens, importés, services) | ❌ | élagage ; chaînes |
| A3 | Économies étrangères construites par le bas, commerce effectif | ❌ | demande par étages (PIB des pays, commerce) ; chaînes (nations, couloirs, ports, douanes, États, fiscalité, dette) |
| A4 | Prix d'import tirés du pays le plus performant | ❌ | demande par étages ; note capital §6 |
| A5 | Économie unitaire et fiches de décision | 🟡 | économie unitaire ; fiches de décision |

### 1.2 Reste de la V4, hors géographie

| # | Concept | État | Où c'est conçu |
|---|---|---|---|
| B1 | Moteur d'acteur commun | ❌ (remplacé en partie par les catégories du 13 décembre) | `docs/V4_FLUX_VARIABLES.md` §10-11 |
| B2 | Marché interdistrict et contrats de 3 mois et d'un an | 🟡 (repli provisoire) | `docs/V4_FLUX.md` |
| B3 | Quatre comptes de l'État, dette, défaut | ❌ | note capital §1-3 |
| B4 | PPP, centre industriel intégré | ❌ | note capital §5 |
| B5 | Négociants | ❌ (en pause) | `docs/V4_CAPITAL.md`, note capital §8 |
| B6 | Licences mises en vente | ❌ | `docs/V4_CAPITAL.md` |
| B7 | Services urbains (en pause, Charles, 24 décembre) | ⏸ | `docs/V4_CAPITAL.md` ; chaînes |
| B8 | Journal exhaustif | ❌ | `docs/V4_CAPITAL.md` |
| B9 | Patrons, groupes, Épargne populaire, fonds | 🟡 (presque tout fait le 24 décembre) | note capital §4 et §8 |
| B10 | Biens de consommation (volet 4) | ❌ | voir A2 |
| — | Moteur des choix (placement, déplacements), carte réelle | hors périmètre | géographie (`docs/V4B_GEOGRAPHIE.md`) |

### 1.3 Ce qui est déjà fait et sert de base

Fait et en ligne, d'après `docs/BILAN_MAJ.md` et le code : la bourse par district et les centrales (6-7 décembre) ; les catégories calculées des fiches de décision et l'approvisionnement qui en découle (13 décembre) ; l'ouverture à coût + 20 %, les rapports huile 1,8 × vivres, fer 10 × charbon, savon 0,9 × huile, savonnerie à 1,2 t par équipe, fermes et palmeraies refaites en capital contre travail, 10 kg de fer par caisse d'outils (13 décembre) ; poisson et viande périssables (13 décembre) ; laiterie (22 décembre) ; charbon minéral (22 décembre) ; épargne commune et session budgétaire (22 décembre) ; grands programmes (23 décembre) ; participations et société mixte (23 décembre) ; entreprises de travaux, patrons et groupes, sociétés privées (24 décembre).

### 1.4 Audit de l'après-midi du 24 décembre (versions 20261415 à 20261417)

Trois commits sur `main` après ce rapport (`f5a11fc`, `49fbb05`, `7fd7ae5`). Ce qu'ils apportent, et ce que ça change au reste à faire :

| Commit | Ce qui change dans le jeu | Effet sur ce rapport |
|---|---|---|
| `f5a11fc` (11 h 10) | Recherche par équipes (1 D, 2 T, 4 N) et directeur par direction, malus si un T dirige ; sites qui s'équipent seuls quand un an de gain paie le chantier ; page « Fabriquer ce qu'on importe » ; Commerce lu district par district (demande, part servie, prix, pourquoi il manque) ; réserve stratégique qui achète vraiment (5 % au-dessus de la bourse) ; livre de caisse de chaque entreprise publique, port et société | Le premier point du volet capital, « lecture des flux financiers » (`V4_CAPITAL.md`, ordre de travail), est fait. La page « Fabriquer ce qu'on importe » compare au prix d'import : elle prendra les prix de A4 quand ils seront là. |
| `49fbb05` (15 h 28) | Vrai marché du travail : chaque entreprise fixe ses salaires par qualification (± 1 % par mois selon les postes vides et le chômage), plafond à 90 % de ce qu'un ouvrier rapporte, plancher (terre, vivres de la famille, salaire minimum), l'indexation sur les prix disparaît ; le privé s'agrandit dès 80 % d'effectif avant d'ouvrir, n'ouvre plus là où les sites sont vides et va là où sont les chômeurs ; cible de production ou d'emplois proposée à une entreprise publique en doctrine mixte ; conseil « piste d'abord » sur le bon de commande | Le « vrai marché de l'emploi, avec des échelles de salaires » demandé le 24 novembre (`V4_CAPITAL.md`, services ; `V4_PRODUITS_ET_BATIMENTS.md` §6) est fait. A1 se branche dessus (point 5 de son intégration, corrigé). |
| `7fd7ae5` (15 h 34) | Un site neuf n'ouvre plus équipé : il commande ses machines aux Ateliers, le reste vient par la modernisation | Aucun |

Rien de A1 à A5 ni de B1 à B8 n'a bougé : ménages à parts fixes (`data_population.js`), aucun des biens de A2 dans `GOODS`, pays sur `gdpPerCapita1860`, prix d'import fixes, prêt privé unique (`sim_private.js:427`, chantier et fonds de roulement ensemble), appariement interdistrict toujours provisoire (`sim_bourse.js:438`).

---

# Partie A : migration vers le moteur économique

## A1. Demande des ménages par étages et niveau de vie

### Ce que c'est

Chaque foyer remplit d'abord un minimum vital, puis monte des étages quand son revenu réel monte. Les quantités achetées dépendent du niveau de vie du foyer (échelle continue de 1 à 10), de son lieu (côte, intérieur ; bourg ou case) et de la présence du produit sur le marché. Le bien générique « biens de consommation » disparaît, éclaté en biens réels.

### Comment et pourquoi il a été conçu

- Le moteur de sensibilité est décidé le 22 novembre (`docs/V4_FLUX.md`, `V4_FLUX_OBJECTIFS.md`) : catégories, natures, deux passes [D].
- Le 13 décembre, Charles demande de passer tout de suite au revenu et au lieu, avec une fiche par bien [D].
- Raison : le code donne à tout le monde le même panier, riche ou pauvre, côte ou plateau. La productivité ne se transforme pas en bien-être : quand les vivres baissent, rien ne monte. Avec les étages, une famille N libère 36 par mois quand le sac passe de 100 à 40 et monte d'elle-même vers la tranche II.
- Les quatre natures du 22 novembre deviennent les étages : **vital**, **courant**, **confort**, **affinité** (incompressible là où le lieu le veut).
- Les habitudes (sucre, café, bière) et la diffusion des biens durables sont ajoutées le 16 décembre [D] ; la ration de vivres est doublée le 14 décembre (300 kg par UC au vital) [D].

### Ce que fait le code aujourd'hui

`data_population.js`, `HOUSEHOLDS` : 200 kg de nourriture par unité de consommation (UC) et par an, en parts fixes (poisson 12 %, viande 5 %, lait 8 %, produits laitiers 2 %, huile 4 %, le reste en vivres) ; le reste du revenu va en logement 30 %, énergie 20 %, biens 35 %, épargne 15 %. `sim_households.js`, `households()` applique ces parts à chaque groupe. Indice des prix sur un panier fixe (`cpiBasket`).

### Données

**Tranches de revenu** (revenu net par UC et par mois, impôt de 10 % et envois du contractuel déduits) :

| Tranche | Revenu net par UC | Qui, au départ |
|---|---|---|
| I | moins de 40 | famille N (32), indépendant |
| II | 40 à 65 | famille Q (51) |
| III | 65 à 105 | famille T (80), contractuel seul (76) |
| IV | 105 et plus | famille D (129), propriétaires |

**Niveau de vie** : les tranches deviennent des repères d'une échelle continue.

| Niveau | Nom | Repère | Logement |
|---|---|---|---|
| moins de 1 | Faim | ne paie pas le panier vital | précaire |
| 1 à 2 | Survie | panier vital au niveau 1 | terre et paille |
| 2 à 4 | Modeste | tranche I au niveau 2 | bois |
| 4 à 6 | Confortable | tranche II au niveau 4 | briques |
| 6 à 8 | Aisé | tranche III au niveau 6 | briques et tôle |
| 8 à 10 | Riche | tranche IV au niveau 8 | ciment |

**Panier vital** (par UC et par an) [P, ration doublée D] : vivres 300 kg, poisson frais 22 kg (côte), huile 7 kg, sel 3 kg, savon 2,5 kg, 2 tenues de cotonnade, bois de chauffe 0,43 t, 1 poterie, plus l'entretien du logement.

**Points d'ancrage, ménage côtier** (quantités par UC et par an ; × 0,7 pour une personne seule). Les vivres de cette table sont à doubler (décision du 14 décembre).

| Bien | Unité | Prix de référence | I | II | III | IV |
|---|---|---|---|---|---|---|
| Vivres | kg | 1 | 150 | 145 | 138 | 128 |
| Poisson frais | kg | 2 | 22 | 25 | 28 | 30 |
| Poisson salé ou séché | kg | 6 | 0 | 0,5 | 1 | 1 |
| Viande de bœuf | kg | 3,5 | 4 | 8 | 13 | 20 |
| Lait | L | 0,35 | 1 | 5 | 12 | 30 |
| Produits laitiers | kg | 4 | 0 | 0 | 0,5 | 1,5 |
| Huile de palme | kg | 1,7 | 7 | 8,5 | 10 | 11 |
| Sel | kg | 0,8 | 3 | 3 | 3,5 | 3,5 |
| Sucre | kg | 3 | 0,5 | 2 | 5 | 10 |
| Vin de palme | L | 0,2 | 15 | 25 | 30 | 20 |
| Bière | L | 0,4 | 0 | 5 | 15 | 25 |
| Rhum (laissé pour le moment : sa demande va aux spiritueux importés) | L | 2 | 0 | 0,5 | 1,5 | 2 |
| Spiritueux importés | L | 5 | 0 | 0 | 0,3 | 2 |
| Cola | kg | 1,5 | 1 | 1,5 | 2 | 2 |
| Tabac | kg | 3 | 0,5 | 1 | 1,5 | 2 |
| Café | kg | 3 | 0 | 0,2 | 1 | 2,5 |
| Savon | kg | 0,6 | 2,5 | 2,8 | 3,2 | 3,6 |
| Médicaments | cures | 2 | 0,1 | 0,3 | 0,6 | 1 |
| Vêtements de cotonnade | tenues | 6 | 2 | 3 | 4 | 5 |
| Bois de chauffe | t | 8 | 0,43 | 0,35 | 0,25 | 0,15 |
| Charbon de bois | t | 150 | 0 | 0,02 | 0,05 | 0,09 |
| Poterie | pièces | 0,5 | 1 | 1,5 | 2 | 2 |

À l'intérieur : poisson frais à 30 % de la côte, poisson salé + 3 kg, viande + 2 kg, vin de palme à 60 %. Les prix des biens prévus sont des prix de référence, remplacés par le coût des chaînes une fois codées (A2).

Corrections du 16 décembre [D] : les chaussures sortent du panier ; la ligne « cuir » et la ligne « étoffes fines importées » sont remplacées par la **gamme fine de vêtements** (A2) ; sucre, café et bière passent par les **habitudes** (plus bas) ; la ligne services passe par le calcul **transport et marge** (A1, services) ; l'équipement du foyer passe par **meubles et appareils** (A2).

**Budget d'un ménage de quatre personnes, par mois** (vivres à 100 le sac, marge des commerçants de 8 %) :

| Poste | I (N) | II (Q) | III (T) | IV (D) |
|---|---|---|---|---|
| Revenu net | 90 | 144 | 225 | 360 |
| Alimentaire | 56,5 | 63,2 | 72,2 | 83,7 |
| Boissons et stimulants | 1,6 | 3,5 | 6,8 | 11,3 |
| Hygiène et santé | 0,4 | 0,6 | 0,8 | 1 |
| Habillement | 3 | 5,3 | 9,1 | 15,6 |
| Énergie | 0,9 | 1,5 | 2,4 | 3,7 |
| Logement | 10 | 20 | 40 | 70 |
| Équipement du foyer | 1,1 | 4,2 | 12,3 | 30,3 |
| Services urbains | 2,7 | 7,2 | 18 | 43,2 |
| Reste (épargne) | 13,9 | 38,6 | 63,5 | 101,3 |

### Formules

**Système à minimum vital (Stone-Geary)**, forme générale du panier :

```
q_i = γ_i + (β_i / p_i) × (y − Σ_j p_j γ_j)
```

γ_i est le minimum vital du bien i, β_i sa part du revenu restant, y le revenu.

**Coût de chaque niveau.** On chiffre au prix du jour, logement et services compris : le panier vital (niveau 1), puis les tranches I à IV (niveaux 2, 4, 6, 8). Niveau 10 : c10 = c8² / c6. Entre deux repères, interpolation sur les logarithmes. Coût du vital par UC et par mois (script `modele_pib_pays.py`, `anchors`) : somme des quantités vitales × prix ÷ 12 × 1,08, plus 5 ÷ 2,8 pour le logement.

**Niveau visé** (fonction `level` du modèle) : on prend 90 % du revenu net par UC (10 % d'épargne de précaution), y' = 0,9 y.

```
si y' < c1 :            L = y' / c1
si c_a ≤ y' ≤ c_b :     L = a + (b − a) × ln(y' / c_a) / ln(c_b / c_a)
au-delà de c10 :        L = 10
```

**Niveau réel** : il monte vers le visé d'au plus 0,1 par mois. Quand le visé passe dessous, le foyer puise d'abord dans son épargne ; une fois l'épargne vide, il descend d'au plus 0,2 par mois. Tant que le réel est sous le visé, la différence va à l'épargne.

**Quantité d'un bien au niveau L** (fonction `qty`) : interpolation linéaire entre les points {1 : vital, 2 : I, 4 : II, 6 : III, 8 : IV, 10 : IV + (IV − III)}. Sous le niveau 1 : vital × max(L ; 0,6).

**Substitutions** : seulement dans une même famille de biens, selon le prix relatif ; environ 10 % de la quantité bascule vers le substitut pour 10 % d'écart de prix. Un bien d'affinité garde un plancher : sur la côte, 70 % du poisson de l'ancrage ne bascule jamais. On ne remplace jamais les vivres par de la viande. Familles : protéines animales (poisson frais, poisson salé, viande, lait, produits laitiers), boissons (vin de palme, bière, rhum, spiritueux), habillement (gamme courante, gamme fine), énergie (bois, charbon de bois, charbon minéral à partir du niveau 5).

**Disponibilité** : un produit absent du marché ne se consomme pas ; son budget va d'abord aux substituts de sa famille, sinon à l'épargne, et compte comme **demande non servie** (signal pour les investisseurs).

**Habitude d'un produit nouveau sur un marché** : sa demande monte de 0 à 100 % en 12 mois.

**Habitudes (sucre, café, bière)** [D, chiffres P] : une part des ménages prend l'habitude, en S sur le niveau de vie, et cette part s'étend avec les années même à revenu égal.

```
part(L) = 1 / (1 + e^(−s × (L − milieu)))
```

| | Sucre | Café | Bière |
|---|---|---|---|
| Milieu de la S en 1860 → 1890 | 5 → 3,5 | 7,5 → 5,5 | 6 → 4,5 |
| Pente s | 1,0 | 1,0 | 1,0 |
| Dose par consommateur et par an, niveaux 2 / 4 / 6 / 8 / 10 | 3 / 5 / 8 / 12 / 16 kg | 1,5 / 2 / 2,5 / 3,5 / 4,5 kg | 10 / 18 / 28 / 38 / 48 L |

**Biens durables** (meubles, appareils, gamme fine) : le ménage possède un stock.

```
part équipée(L) = 1 / (1 + e^(−s × (L − milieu)))
stock(L)        = part équipée(L) × pièces par ménage équipé(L)
achats de l'année = ménages × [ max(0 ; stock(L an prochain) − stock(L)) + stock(L) × croissance de la population + stock(L) / durée de vie ]
```

| | Meubles | Appareils | Gamme fine |
|---|---|---|---|
| Milieu, pente | 4,5 ; 1,2 | 6,5 ; 1,2 | 6 ; 1,0 |
| Pièces par ménage équipé, niveaux 2 / 4 / 6 / 8 / 10 | 2 / 4 / 6 / 9 / 12 | 1 / 1,5 / 2,5 / 4 / 6 | 0,5 / 1 / 2 / 3 / 4 |
| Durée de vie | 15 ans | 10 ans | 5 ans |

Part achetée en brut (le ménage ou l'artisan du village fait l'objet ; il ne paie que la matière) : 90 % au niveau 2, 60 % au niveau 4, 30 % au niveau 6, 10 % au niveau 8, 0 au niveau 10. Meuble brut : moitié planches, moitié bois brut.

**Énergie** [D sur le principe, chiffres P] : sous les tropiques on brûle surtout pour cuire. Cuisine : 11 à 12 MJ par habitant et par jour (0,7 à 0,8 kg de bois), toute l'année. Harmattan : 0,3 kg de bois en plus par habitant et par jour pendant 90 jours (30 % en décembre, 45 % en janvier, 25 % en février), pondéré par l'exposition (plateau 1 ; Rasi à caler sur la carte). Pouvoir calorifique : bois 15 MJ/kg, charbon de bois 29, charbon minéral 32. Choix du ménage au prix de la chaleur rendue en ville ; charbon minéral à partir du niveau 5 (poêle en fonte).

**Eau** [D sur le principe, chiffres P] : 15 L par personne et par jour au niveau 2, 40 au niveau 6, 90 au niveau 10. Campagne : un puits pour 250 habitants, gardé 30 ans (1 500 briques, 0,5 t de chaux, 150 jours de puisatier) ; part desservie en S, moitié au niveau 6,5. Ville : réseau de fonte, 8 kg par citadin desservi, + 7 kg par branchement ; bornes à moitié au niveau 5,5, branchements à moitié au niveau 8,5. Le jeu a déjà les grandes conduites et le raccordement des bourgs (23 décembre) : la demande d'eau par niveau vient s'y brancher.

**Services urbains** [D, 16 décembre] : la ligne services du panier est remplacée par le calcul **transport + marge**.

```
transport = tonnes à déplacer × distance × 0,7 par t-km   (un charretier fait environ 440 t-km par mois)
marge     = 40 % sur le petit commerce manuel, qui se comprime vers 10 % avec les boutiques, le gros et le rail
assiette  = tout ce que les villes achètent, et environ un tiers des achats des campagnes
```

**Logement** [P] : trois flux, remplacement (durée de vie, toit végétal refait tous les 3 ans), croissance (un ménage nouveau, une maison), montée en gamme (environ 2 % des ménages par an). Le loyer et l'entretien paient le premier flux ; l'épargne paie les deux autres. Le foyer change de logement après 12 mois au-dessus du seuil de la bande suivante, et quand une place peut se bâtir.

| Tranche | Maison | Matériaux | Travail | Durée | Coût |
|---|---|---|---|---|---|
| I | case en banco, toit végétal | 30 t de terre, 1,5 t de perches | 4 mois-homme | 15 ans | 420 |
| II | banco crépi, toit de tôle | terre, 0,6 t de planches, 0,3 t de chaux, 24 tôles | 8 mois-homme | 25 ans | 900 |
| III | briques cuites | 8 000 briques, 1,5 t de chaux, 1,5 t de planches, 36 tôles | 15 mois-homme | 40 ans | 2 600 |
| IV | briques, à étage | 20 000 briques, 4 t de chaux, 4 t de planches, 60 tôles | 30 mois-homme | 60 ans | 5 700 |

### Intégration dans le jeu

**[Intégration]** Proposition à valider :

1. **Données** (`data_population.js`) : remplacer les parts fixes de `HOUSEHOLDS` par `BASKET` (une ligne par bien : famille, étage, quantités vitales et d'ancrage I à IV, biais de lieu, substituts, plancher d'affinité), `LIVING_LEVELS` (repères 1, 2, 4, 6, 8, 10 et logement par bande), `HABITS` et `DURABLES` (milieu, pente, doses ou pièces, durée de vie). Garder les UC (`ucActive` 1, `ucDependent` 0,6).
2. **État** : par groupe et par bourg (unité de calcul du bourg, `V4_FLUX.md`) : `level` (réel), `levelTarget`, `stock` des durables, `habit` par produit et par marché (rampe de 12 mois), `housing` (bande et mois au-dessus du seuil).
3. **Boucle** (`sim_households.js`, `households()`), chaque semaine pour les achats, chaque mois pour les niveaux : coût des repères au prix du jour du marché du bourg ; niveau visé ; niveau réel ; passe 1 (vital, au moins cher, dans l'ordre des catégories) ; passe 2 (étages, interpolés sur le niveau réel) ; substitutions ; ce qui ne trouve pas de produit compte en demande non servie ; le reste à l'épargne. Le système d'achat existant (`shop()` chez les commerçants) reste la voie d'achat.
4. **Indépendants** : ils mangent leur récolte (`kindT` existe déjà) et achètent le reste comme les autres, au niveau que leur revenu en argent permet.
5. **Indice des prix** : `cpiBasket` remplacé par l'indice du coût du niveau de vie (coût d'un repère au prix du jour). Depuis la version 20261416, les salaires ne sont plus indexés (marché du travail, §1.4) : l'indice sert à l'affichage et au plancher des salaires (`familyFood`, les vivres d'une famille, se calcule alors sur le panier vital de A1).
6. **Interface** : niveau de vie moyen par groupe, par district et par bourg ; écart visé / réel ; part en faim ; demande non servie par bien (Économie, et l'Institut des statistiques qui relève déjà tout le pays le même jour).
7. **Mécontentement** : une baisse du niveau réel sur un an peut s'ajouter au chômage, à la faim et à l'habitat précaire [P].
8. **Sauvegarde** : migration qui donne à chaque groupe un niveau réel égal au visé calculé à la première semaine.

**Dépendances.** A1 peut entrer avant A2 : les biens absents passent par la règle de disponibilité (substitut ou épargne, demande non servie). C'est même le signal qui fera naître les chaînes de A2. Mais tant qu'A2 n'est pas là, une part du budget part en épargne : à surveiller sur la Bourse et l'Épargne populaire.

### Points ouverts

- Prix de référence des biens prévus (sel 0,8 le kg, sucre 3, cotonnade 6 la tenue…) : remplacés par le coût des chaînes A2.
- Lait : la demande tombe de 70 L par habitant (code) à 2 à 4 L. Le ranch produit du lait par tête : voir A5 (traite à la demande).
- Plafond au niveau 10 : au-dessus, les quantités ne bougent plus et le reste part en services locaux.

## A2. Nouvelles chaînes et nouveaux biens

### Ce que c'est

La V4 introduit tous les biens de consommation (volet 4 du 10 décembre) [D]. L'élagage du 13 décembre garde 16 bâtiments nouveaux et 3 biens qui passent par un bâtiment existant ; la note des chaînes du 16 décembre en règle le fonctionnement et corrige quatre points de l'élagage.

### Comment et pourquoi il a été conçu

- Règle des 23 et 24 novembre [D] : aucun bien sans client final (ménages, export, État ou construction) ; un bien par catégorie, pas un par objet ; un type de site par culture.
- Quatre critères d'élagage : un client final réel dans les fiches de demande, la profondeur de chaîne, l'intérêt de jeu, la charge de gestion. Ce qui sert l'époque du moteur et de l'électricité est reporté, pas supprimé [D, 13 décembre].
- Les champs ne servaient qu'aux vivres, ce qui n'est pas réel : coton, sucre, sel et poisson s'activent ensemble, avec un partage des terres [D, 16 décembre].

### La liste à intégrer

| Bâtiment | Intrants | Bien | Client final | Bande | Source |
|---|---|---|---|---|---|
| Champ de coton | aucun | coton égrené (fibre) | tissage | plaine | élagage, chaînes |
| Tissage | coton | cotonnade | confection | plaine, bourgs | élagage, chaînes |
| Confection | cotonnade (et cuir pour la gamme fine) | tenues courantes ; tenues fines | ménages (vital ; confort) | bourgs | élagage, chaînes |
| Tannerie | peaux (abattoir), sel | cuir | confection gamme fine, armée (selles) | plaine | élagage, chaînes |
| Usine de meubles | planches | meubles | ménages (durable) | partout | chaînes (remplace la « menuiserie ») |
| Usine d'appareils | fer | appareils du foyer | ménages (durable) | bourgs, capitale | chaînes (remplace l'« atelier d'équipement » unique) |
| Poterie | argile | poterie | ménages (vital) | partout | élagage |
| Saline | eau de mer (bois au palier 1) | sel | ménages, saloir, tannerie | côte | élagage, chaînes |
| Saloir-fumoir | poisson frais, sel ou bois | poisson salé ou fumé | ménages de l'intérieur, export | plage | chaînes (activé le 16 décembre) |
| Plantation de canne | aucun | canne | sucrerie | côte, plaines chaudes | élagage, chaînes |
| Sucrerie | canne, bois | sucre | ménages, export | au bord des champs | élagage, chaînes (rhum laissé pour le moment, Charles, 24 décembre) |
| Brasserie | vivres | bière | ménages, accises | bourgs | élagage |
| Plantation de tabac | aucun | tabac | ménages, accises | plaine | élagage |
| Caféière | aucun | café | ménages, export | dos d'âne, cols | élagage |
| Colatiers | aucun | cola | export d'abord, ménages | lisière boisée du dos d'âne | élagage |
| Cueillette de gomme arabique | aucun | gomme | export | plateau | élagage |
| Four à chaux, puis cimenterie | calcaire, bois | chaux ; ciment (seconde gamme) | logement, construction, puits | plaine | élagage |

| Bien sur un bâtiment existant | Bâtiment | Comment |
|---|---|---|
| Vin de palme | palmeraie | mode « sève » : un palmier saigné ne donne plus de noix |
| Huile de palmiste | huilerie | gamme industrielle (PPP) ; intermédiaire, pas de détail |
| Savon au palmiste | savonnerie | seconde gamme, sur l'huile de palmiste |

Importés seulement : spiritueux, mobilier fin, pétrole, tôle au départ, médicaments au départ. Les étoffes fines importées sont remplacées par la gamme fine (16 décembre).

Produits des Ateliers et Chantiers, côté demande (16 décembre) [P] : chalands et wagons d'après le fret, machines d'après le parc de l'industrie, **locomotives** et **navires** (voilier de 400 t, vapeur de 1 500 t) comme produits nouveaux. Le jeu a déjà les locomotives, wagons et chalands importés ou faits sur commande : reste la demande calculée sur le fret et les navires.

**Écarts entre l'élagage (13 décembre) et le code** :
- La laiterie était reportée dans la future usine alimentaire ; elle est codée depuis le 22 décembre (version 20261394). Elle reste [D, 24 décembre] : elle sert de débouché au lait du ranch. La demande de produits laitiers des ménages de A1 reste petite (seulement III et IV, 1,5 t pour 30 000 habitants) : l'export et les pays (déjà codés le 22 décembre) portent le reste.
- Les Ateliers Karakana Mwinyi sont fondés à Visiwani dans le jeu ; la conception les place à Miji (16 décembre) [P].

### Règles communes des chaînes [D, 16 décembre]

- Chaque étage est un bâtiment qui vend au suivant au prix coût + marge ; un étage seul reste rentable dès le lancement.
- Paliers 1 à 10 : chaque recherche fait monter la production par ouvrier ; le prix baisse au même rythme que le coût.
- Salaire de base 100 par mois-homme.
- Ce qui ne voyage pas reste au champ : la canne se gâte en un ou deux jours (sucrerie au bord des champs) ; le coton est égrené sur place, seule la fibre voyage.
- **Marge et travail** : là où le travail est intense, l'étage prend 40 % de marge ; elle se comprime vers 10 % quand il s'industrialise. Sans autre précision, coût + 20 %.
- Chaque hectare de coton ou de canne est pris aux vivres.

### Données des chaînes

Forme commune des courbes (script `modele_pib_pays.py`, fonctions `outpw` et `inshare`) :

```
production par ouvrier et par mois au palier n = o1 × m^((n − 1) / 9)
part des intrants au palier n                    = i1 + (i10 − i1) × (n − 1) / 9
prix d'un étage = salaire ÷ production par ouvrier ÷ (1 − part des intrants) × (1 + marge)
```

o1 est la production au palier 1, m le multiplicateur du palier 10.

**Coton** [D sur les étages, chiffres P] : 3 kg de coton graine pour 1 kg de fibre ; 1,1 kg de fibre par kg de cotonnade ; 0,4 kg de cotonnade par tenue. Confection : marge 8 % au palier 1, 20 % au palier 10 ; champ et tissage : 40 % tant que manuels, 10 % mécanisés.

| Palier | Fibre par ouvrier-mois | Cotonnade par ouvrier-mois | Tenues par ouvrier-mois | Prix de la tenue | Valeur au champ / tissage / confection |
|---|---|---|---|---|---|
| 1 | 4,5 kg | 9 kg | 40 | 33 | 46 / 39 / 15 % |
| 3 | 13 kg | 9 kg | 41 | 18,7 | 27 / 49 / 24 % |
| 5 | 34 kg | 15 kg | 46 | 10,7 | 19 / 47 / 34 % |
| 7 | 83 kg | 71 kg | 56 | 4,4 | 19 / 22 / 60 % |
| 10 | 300 kg | 110 kg | 90 | 2,6 | 9 / 23 / 68 % |

Gains : égreneuse puis rendements au champ ; rouet, puis métiers et filature au tissage ; machine à coudre à la confection (tardive, limitée).

**Gamme fine** [D] : tenue de fête, 0,4 kg de cotonnade et 0,3 kg de cuir ; environ 9 fois le temps de base ; arbre « haute couture » à part, qui gagne au plus 20 % de temps ; jamais abordable (environ 80 → 40) ; 0,5 à 4 tenues par adulte équipé, gardées 5 ans.

**Sucre** [P] : canne sur 20 ha, 30 ouvriers au palier 1, 8 au palier 10, 35 à 90 t de canne par ha ; la tonne de canne passe de 69 à 9. Sucrerie : 14 t de canne par t de sucre au palier 1, 9 au palier 10 ; 1,5 t de bois par t de sucre au début ; 0,3 à 4 t de sucre par ouvrier-mois ; le sucre passe de 1,66 à 0,18 le kg. Rhum (laissé pour le moment, Charles, 24 décembre ; chiffres gardés en réserve) : 0,4 t de mélasse par t de sucre, environ 140 L de rhum ; 0,9 le litre au palier 1, 0,15 au palier 10.

**Sel** [P] : palier 1, saumure bouillie au bois, 150 kg par ouvrier-mois et 1 kg de bois par kg de sel (0,85 le kg) ; ensuite marais salants au soleil, plus de bois, jusqu'à 4 t par ouvrier-mois au palier 10 (0,05 le kg). Clients : ménages (3 à 3,5 kg par UC et par an), saloir (0,25 kg par kg de poisson salé), tannerie.

**Poisson** [P] : pêcherie, 8 pêcheurs et 4 pirogues, environ 100 kg par ouvrier-mois au palier 1 (1,2 le kg au saloir, 2 au marché). Saloir-fumoir : 3 kg de frais pour 1 kg de salé ou fumé, 0,25 kg de sel ou du bois ; 60 kg par ouvrier-mois au palier 1, 400 au palier 10 ; 6,5 le kg au palier 1. Conservation en série de recherches simples : séchage, salaison, fumage, vinaigre, huile [idée de Charles].

**Meubles et appareils** [D sur les deux produits, chiffres P] :

| | Meuble | Appareil |
|---|---|---|
| Prix | 120 la pièce | 200 la pièce |
| Intrant au palier 1 → 10 | 60 → 36 kg de planches | 40 → 20 kg de fer |
| Pièces par ouvrier et par mois, palier 1 → 10 | 1,2 → 7 | 0,6 → 9 |
| Ce qui le remplace chez les pauvres | planches et bois brut | fer brut |

Au lancement, un meuble importé arrive à 61 contre 119 fait sur place, un appareil à 32 contre 115 : l'usine ne tient que derrière une protection.

**Paramètres des autres biens dans le modèle** (production au palier 1, multiplicateur au palier 10, part des intrants 1 → 10) [P] : bois scié 7,5 t, × 2,4, 40 → 45 % ; calcaire et chaux 12 t, × 2,5, 5 → 25 % ; coton égrené 4,5 kg, × 67, 10 → 30 % ; cotonnade 9 kg, × 12,2, 55 → 50 % ; tenues courantes 40, × 2,25, 40 → 55 % ; tenues fines 2,2, × 1,25, 30 → 10 % ; meubles 1,2, × 6, 15 → 20 % ; appareils 0,6, × 15, 50 → 35 %.

**Brasserie** [P] : 0,25 kg de grain par litre ; le grain de la bière s'ajoute à la demande de vivres. **Café** : 0,5 t par ha [P]. Brasserie, tabac, cola, gomme, poterie et four à chaux n'ont pas encore de chiffres de chaîne détaillés : seuls leurs volumes de demande existent (A1). Il faudra leur fiche d'économie unitaire (coût + 20 % au palier 1) avant de les coder.

### Partage des terres [D, 16 décembre]

Chaque hectare de coton ou de canne est pris aux vivres. Plaines : coton ; côtes chaudes : canne. Pour Rasi, la règle de la terre existe déjà (case de 5 × 5 km, surface utile, fermes de 20 ha, indépendants à 1 ha) : coton et canne deviennent des usages concurrents de la même surface utile. Le troupeau suit la demande de viande [D, 16 décembre].

### Arbres de recherche

Les arbres des 16 bâtiments existants sont dans `docs/ARBRES_RECHERCHE.md` (validés le 30 novembre), plus laiterie et charbon minéral (23 décembre). Leur section « En attente » se débloque avec A2 : vin de palme et alcools (PAL-04), huile de palmiste, céramiques, chaux et ciment, fumoirs et salaisons.

Règles à reprendre pour chaque arbre nouveau (déjà en vigueur) : palier 1 = ce qu'on sait faire en 1860 ; coût et durée × 1 à × 5 du palier 2 au palier 10 ; sortes rendement, intrants, main-d'œuvre ; plancher d'effectif ; quatre sortes d'amélioration (machine des Ateliers, outils à main, ouvrage à rebâtir, changement de procédé, `data_research.js`) ; plafond de la part des outils en fin d'arbre par groupe (30, 20 ou 10 %) [D, 13 décembre].

**[Intégration]** Pour chaque bâtiment nouveau, un arbre de 10 paliers dont l'effet cumulé reproduit le multiplicateur de la chaîne. Exemple de calibrage : si une chaîne passe de o1 à o1 × m, le produit des effets de rendement et de main-d'œuvre des paliers 2 à 10 vaut m. Pièces des arbres déjà nommées dans la conception :

| Arbre | Ce que la conception en dit |
|---|---|
| Champ de coton | gains tôt : égreneuse, puis meilleurs rendements ; palier à part de la palmeraie |
| Tissage | gains au milieu : rouet, puis métiers et filature |
| Confection | gains tardifs et limités : machine à coudre ; arbre haute couture à part, plafonné à 20 % de temps |
| Saline | bois au palier 1, marais salants ensuite |
| Saloir | séchage, salaison, fumage, vinaigre, huile, une technique par palier |
| Sucrerie | moins de canne par t de sucre (14 → 9), moins de bois |
| Meubles, appareils | baisse de la matière par pièce (60 → 36 kg, 40 → 20 kg) |
| Four à chaux | cimenterie en seconde gamme par la recherche |

### Intégration dans le jeu

**[Intégration]**

1. **Biens** (`data_production.js`, `GOODS`) : une entrée par bien, avec unité, poids (`tons`), prix de référence ou d'import (A4), drapeaux (`perishable` pour la canne, `localOnly` le cas échéant). Les biens comptés à l'unité restent indivisibles (règle de Charles) : tenues, meubles, appareils, poteries.
2. **Sites** (`FACILITIES`, `ENTERPRISES`, catalogue des projets dans `data_projets.js`) : un type par bâtiment, avec effectif, coût de construction chiffré comme au 14 décembre (travail et matériaux), bande et terrain.
3. **Catégories des fiches de décision** : chaque nouveau site se range dans les catégories calculées existantes (canne et saloir en périssable ; champs en exclusif de travail ; tissage et sucrerie en gros utilisateurs de matières premières…), sans règle nouvelle.
4. **Bourse** : rien à changer, les biens nouveaux passent par la bourse et les centrales comme les autres.
5. **Commerçants** : les spécialités de `MERCHANTS.specialties` reçoivent les biens nouveaux (vivres, biens, matériaux).
6. **« Biens de consommation » génériques** : à vider partout où ils servent (panier, pays étrangers, Visiwani, Miji, administration). Décision de novembre [D] ; le moment est à choisir.
7. **Accises** sur bière et tabac : recette de l'État [P].
8. **Sauvegarde** : nouveaux biens à zéro, aucun site existant à transformer.

## A3. Économies étrangères construites par le bas

### Ce que c'est

Chaque pays voisin se construit comme Rasi : population → niveau de vie → demande → capacité productive → PIB. Le commerce entre pays se joue au prix rendu (coût local, fret, droits) à travers des passages qui ont une capacité. Le marché décide de ce que chaque pays vend et achète ; les profils écrits à la main lui cèdent [D, 14 décembre].

### Comment et pourquoi il a été conçu

- Le code fait une règle de trois : population × PIB par habitant de 1860 × indice de productivité, réparti par poids fixes (`data_diplomatie_exterieur.js`, `gdpPerCapita1860`).
- Charles (14 décembre) : « le modèle pour construire le PIB d'un pays » doit partir de la terre ; « il faut corriger tout par le marché ». Le marché lointain, « béquille qui ne sert plus », est retiré le 15 décembre [D].
- Le 16 et le 17 décembre : commerce effectif, douanes et ports à la taille réelle, chômage, État en trois corps, arsenal fiscal, compagnies, seconde puissance, budget global et crises de la dette [D sur les choix, chiffres P].
- Diagnostic de Charles (17 décembre) : faible fiscalité, faible productivité et potentiel bloqué par la logistique ; les trois se tiennent.

### Les étapes du modèle (pays par pays, chaque année)

1. **Population** : population de 1860, croissance 1,2 % par an (Aarin 1,8 %, Agba 0,8 %).
2. **Actifs** [D, 14 décembre] : adultes (hommes 95 %, femmes 80 %) et adolescents (70 %). Formule du modèle : `actifs = part adulte × (0,95 + part des femmes) / 2 + part ado × travail des ados`. Environ 50 % de la population ; Aarin 47 %, Bahari 44 %, Visiwani 50 %.
3. **Salaire** [D] : calculé, c'est celui où les bras demandés par la consommation des ménages valent 95 % des actifs (recherche par dichotomie, fonction `solve`). Visiwani garde 100.
4. **Mélange N/Q/T/D** selon le niveau technique moyen n : f = min(1,3 ; max(0 ; (n − 2) / 6)) ; parts de 82/11/5/2 % (bas) vers 55/27/12/6 % (avancé) ; salaires 1 / 1,6 / 2,5 / 4 ; chaque groupe en loi lognormale (écart 0,35). Chaque foyer est placé sur l'échelle 1 à 10 avec le prix des vivres du pays (A1).
5. **Demande** : le panier de A1 par bande de niveau, plus 1,2 sac par bœuf et par an (1,8 à Agba, 2,4 à Aarin après la guerre), plus le grain des chevaux.
6. **Capacité productive** : production = besoin × (1 − part importée) + exportations, avec la terre et les gisements comme plafonds. Productivité par secteur selon le palier du pays.
7. **Emploi** : travailleurs nécessaires = production ÷ rendement au palier, plus services locaux, construction, État, services exportés.
8. **Chômage** [D, 16 décembre] : sans débouchés, le salaire reste et des gens perdent leur travail ; ils retournent au champ familial à environ 40 % d'un salaire.
9. **PIB** : somme des valeurs ajoutées (biens, lait, services locaux, construction, impôts, services exportés).
10. **Investissement** : épargne selon le niveau de vie (`srate(L) = min(0,16 ; max(0 ; 0,02 + 0,016 × (L − 2)))`, soit rien à la faim, 5 % au niveau 4, 8 % au niveau 6, 12 % au niveau 8, 15 % au niveau 10) ; sites, équipement des recherches, cheptel, travaux publics, logement.

**Palier des fermes** [D, 14 décembre] : Aarin et Visiwani 2, Agba 3, Irin 4, Miji 5 (charrue en fer), Bahari 6. Courbe de la ferme :

| Palier | t/ha | Ouvriers pour 20 ha | Prix du sac |
|---|---|---|---|
| 1 | 0,6 | 12 | 100 |
| 2 | 0,75 | 13 | 90,3 |
| 3 | 0,9 | 14 | 81,6 |
| 4 | 1,1 | 14 | 73,7 |
| 5 | 1,3 | 12 | 66,5 |
| 6 | 1,5 | 10 | 60,1 |
| 7 | 1,8 | 8 | 54,3 |
| 8 | 2,1 | 6 | 49,0 |
| 9 | 2,5 | 4 | 44,3 |
| 10 | 2,8 | 3 | 40,0 |

**Productivité du travail du palier 1 au palier 10** [P] : fer × 40, biens de consommation × 30, outils × 20, briques, planches et savon × 15, mines × 8, poisson × 8, bois × 6, bœufs × 4, palmeraie × 3.

### Commerce

**Prix rendu** d'un fournisseur j dans le pays c (fonction `shares` de `commerce.py`) :

```
p(j→c) = [ prix sortie usine(j) × (1,4 si poisson séché) × (1 + 8 %) + fret(j, c) × poids ] ÷ (1 − pertes)
         × (1 + droit général(c) + surtaxe stratégique(c, bien) − octroi(c, j) + refus(c, j))
```

**Parts de marché** (sensibilité au prix K = 6) :

```
part(j) = p(j)^−6 / Σ_k p(k)^−6
```

À prix égal, moitié-moitié ; si l'import coûte 0,8 du local, il prend 79 % ; à 0,5, 98 %. Les familles paysannes mangent d'abord leur grain (plancher de part locale). Un pays ne produit pas au-delà de sa terre ou de ses gisements. Un pays n'exporte que s'il couvre 90 % de sa demande (biens de la terre) ou 50 % (mines).

**Fret** : charrette 0,7 par t-km, col compté double ; mer 0,01 par t-km plus 8 de manutention en 1860. 6 000 km de mer : 68 la tonne en 1860, 36 en 1890. Pertes : charbon de bois 20 %, briques 10 %, bœufs 5 %.

**Raisons d'importer ou non** [P] : droits (Bahari 0, Miji 5 %, Visiwani 5 %, Aarin 10 %, Irin 10 %, Agba 20 %, nations 1 et 2 10 %) ; produits stratégiques (Agba fer, outils, charbon + 40 %, vivres + 30 % ; Irin fabriqués + 25 %) ; embargo Agba–Bahari ; marché octroyé (Bahari 10 % à Visiwani) ; Miji ne fait pas plus de 20 % de son commerce avec Bahari (surtaxe de 60 %, 150 % sur fer, outils et appareils) [D].

**Capacité des passages** : la plus petite de trois limites, voie, pâture, douane.

| Débit d'une voie en plaine, kt par an | 1 voie | 2 × 1 | 2 × 2 |
|---|---|---|---|
| Piste battue | 34 | 114 | 216 |
| Route empierrée | 91 | 304 | 577 |

Relief : × 0,85 en collines, 0,6 au col bas, 0,45 au col volcanique, 0,4 en cordillère. Pâture : piste plafonnée à 68 kt en savane sèche, 136 en savane humide ; empierrée 182 et 364. Relais tous les 25 km : + 100 charrettes par jour par niveau (33 kt sur piste, 67 sur empierrée), 438 t de grain par an et par niveau.

**Ports** (échelle du 17 décembre) [P] :

| Niveau | Unité | Débit par unité et par an | Manutention par t | Pertes |
|---|---|---|---|---|
| P0 plage à pirogues | pirogue de barre, 12 hommes | 1,8 kt (60 par plage) | 8 | 3 % |
| P1 rade et allèges | allège de 25 t, 16 hommes | 12,5 kt | 1,5 | 1 % |
| P2 wharf | grue en tête de wharf, 24 hommes | 30 kt à bras, 80 à vapeur (1880+) | 1,0 / 0,4 | 0,5 % |
| P3 quai maçonné | poste de 100 m, 32 hommes | 45 kt à bras, 120 avec grues | 1,2 / 0,4 | 0 |
| P4 docks et rail (1890+) | poste équipé | 180 kt | 0,4 | 0 |

Fret de mer 1890 : 0,005 par t-km entre deux ports à quai ; + 30 % avec un wharf à un bout ; + 50 % en rade ou plage.

**Douanes** [P] : le guichet (2 commis, 4 gardes, 1 peseur) dédouane 13,5 kt par an sur piste, 28 sur empierrée, 45 au port ; il coûte 3 600 à bâtir. Un guichet qui manque n'arrête pas les charrettes : ce qui dépasse passe sans payer. Droits perçus = tarif × part couverte par les guichets × taux du niveau (D1 40 %, D2 85 %, D3 90 %, D4 95 %).

### État, fiscalité, dette des voisins

- **Trois corps** [P] : armée (part de la population, 1,1 salaire), administration (1 agent pour N habitants, 1 salaire, en partie payé par des droits pris sur les gens), services (1 pour N, 1,4 salaire). Zone en 1860 : 139 000 soldats, 197 000 agents d'administration, 38 000 de services.
- **Orientations** : impôt en part du PIB (Agba 7 %, Irin 5 %, Aarin 3 %, Miji 6 %, Visiwani 8 %, Baraka 4 %, Ugwu 3 %, Bahari 8 %), priorités de dépense, commerce, règle d'acceptation des projets.
- **Arsenal fiscal** : chaque impôt sur une assiette du modèle, avec un rendement (part qui arrive au trésor). Trésor de 1,8 % (Ugwu) à 7,2 % (Visiwani) du PIB en 1860.
- **Budget global et crises** [D, 17 décembre] : Irin, Miji, Ugwu empruntent (finance nationale) ; Baraka par levées religieuses et aide ; Aarin par l'aide ; Agba en nature. Les crises de la dette restent possibles : Ugwu vers 1867, Miji 1868-1869, Irin vers 1876.
- **Compagnies et actifs d'État** : table du 17 décembre ; les actifs d'État servent surtout de garantie.
- **Seconde puissance (Mashakiri)** : pays complet, 2,5 M d'habitants, industrie au palier le plus avancé ; vend outils et fabriqués, pas de poisson [D].
- **Nations 1 et 2 (Baraka, Ugwu)** : dans le modèle depuis le 16 décembre.

### Intégration dans le jeu

**[Intégration]** Deux voies, à choisir :

1. **Tables précalculées** : le modèle Python tourne hors du jeu et produit, pour chaque pays et chaque année de 1860 à 1900, population, salaire, niveau de vie, PIB par secteur, demande et offre par bien, prix sortie usine. Le jeu lit ces tables (comme la décision prise pour la carte : moteur utilisé une fois, résultat conservé en données). Rasi entre dans le commerce par ses propres contrats.
2. **Modèle dans le jeu** : la boucle annuelle tourne en janvier dans `sim_diplomacy.js` ou un fichier nouveau. Plus vivant (les choix de Rasi bougent les voisins), plus lourd (la performance reste « le seul impératif », 13 décembre).

Dans les deux cas : `data_diplomatie_exterieur.js` perd `gdpPerCapita1860`, `productivityGrowth`, `consume` et les parts d'import fixes au profit des fiches pays (territoire, terre, gisements, paliers par secteur, orientations, impôts, passages) ; le marché lointain disparaît des routes ; les voisins vendent ce que le marché leur fait vendre ; Ugwu, Baraka et la seconde puissance entrent dans les routes et la diplomatie.

**Fichiers du modèle** (dossier partagé du canal Duet, `.task-notes`, pas dans le dépôt) : `modele_pib_pays.py` (version `etat/`), `commerce.py` (version `pib/`), `pib_chomage.py`, `ports/echelle.py`, `orient/orient.py`, `fisc/fisc.py`, `fisc/budget.py`, `fisc/compagnies.py`, `seconde/`. À copier dans `outils/` si la voie 1 est retenue.

## A4. Prix d'import tirés du pays le plus performant

### Ce que c'est et pourquoi

Le prix d'import d'un bien est le coût du pays le plus performant qui l'exporte, à son niveau technique et à son salaire, avec une marge d'export de 50 % [D, formule de Charles]. Aujourd'hui les prix mondiaux sont fixes dans `data_production.js` (fer 150, savon 600, outils 25, vivres 134,4), donc l'import écrase le fer, le savon et les outils du pays (note capital §6).

### Formule

```
prix d'import = (salaires de la chaîne × salaire N du pays ÷ 100 + outils + bœufs + capital) × 1,5
```

Vivres, avec Bahari : 1860, palier 8 : (16,2 × 1,5 + 11,2 + 5,4 + 3,9) = 44,8, soit **67** avec la marge ; 1890, palier 10 : (9,8 × 1,96 + 8,4 + 5,1 + 3,2) = 36, soit **54**. Le prix ne s'effondre pas parce que les salaires de l'exportateur montent avec sa productivité.

Le 14 décembre, cette règle est déclarée provisoire face au commerce réel : « il faut corriger tout par le marché ». Une fois A3 en place, le prix d'import d'un bien à Rasi est le **prix rendu le moins cher** venant d'un voisin (sortie usine + fret + 8 %). Rasi au lancement, face à l'import le moins cher :

| Bien | Coût local | Import le moins cher | Rapport |
|---|---|---|---|
| Vivres (sac) | 100 | 62 | 0,62 |
| Bœuf | 380 | 163 (Aarin) | 0,43 |
| Huile de palme | 1 800 | 836 (Visiwani) | 0,46 |
| Biens de consommation | 20 | 4,5 (Bahari) | 0,23 |
| Fer | 2 060 | 294 | 0,14 |
| Outils | 23,8 | 8,5 | 0,36 |
| Savon | 926 | 771 | 0,83 |
| Briques | 110 | 98 | 0,89 |

(Table d'avant le retrait du marché lointain : les vivres et le fer y venaient encore de lui.) Au lancement, Rasi tient par ses leviers : port, routes, droits, produits stratégiques.

### Intégration

**[Intégration]** Une table « niveau de chaque pays par métier » (déjà proposée dans la note capital §6) sert au prix d'import et à la technique des partenaires de PPP. Sans A3 : `importPrice` calculé une fois par an par la formule, sur une table de paliers et de salaires par pays. Avec A3 : prix rendu du modèle. Le prix du fer reste en révision avec Duet.

## A5. Économie unitaire et fiches de décision : ce qui reste

### Fait (13 décembre)

Ouverture à coût + 20 % ; règles de prix (huile 1,8 × vivres, savon 0,9 × huile, fer 10 × charbon) ; savonnerie à 1,2 t par équipe de 3 ; 10 kg de fer par caisse ; ferme et palmeraie en capital contre travail ; catégories calculées (exclusif de travail, matières premières, intrants techniques, troupeau, périssable, flux tendus) avec leurs règles d'approvisionnement ; poisson et viande périssables.

### Reste

| Point | Décision | Dans le code |
|---|---|---|
| Fonds de roulement séparé du prêt de construction | [D] défaut n° 4, « dans le chantier capital » | un seul prêt (`sim_private.js:396`) |
| Crédit par horizon | [P] diagnostic avant tout prêt (crise de trésorerie : oui ; crise de rentabilité : non) ; court terme 3 mois au plus, un mois de coûts ; moyen terme 12 à 24 mois, gagé sur le stock ou l'équipement ; long terme, remboursable en 5 ans avec 10 % de marge (filtre déjà en place) | court et moyen terme absents pour le privé |
| Plafonds de la part des outils en fin d'arbre | [D] 30, 20 ou 10 % selon le groupe | à vérifier site par site après chaque arbre |
| Coût de construction des sites | chiffré le 14 décembre (travail et matériaux) ; « le coût de construction n'est pas le problème » | barème du jeu inchangé ; ferme × 2,4 et palmeraie × 6 dans le chiffrage |
| Recherches sans gain mesurable | 9 sur 18 en forêt, 7 sur 18 au ranch : leur donner un gain (forêt qui se reconstitue, mortalité qui baisse) | à faire |
| Lait du ranch | [P] traite à la demande : le ranch ne trait que ce qui se vend, le reste nourrit les veaux ; 36 L par tête et par mois trop élevés (8 à 15 L réalistes) | lait par tête |
| Troupeau | [D, 16 décembre] il suit la demande de viande | à faire |
| Transport | chantier à part : le charroi coûte environ 15 par tonne pour une demi-journée de piste, la moitié du prix du bois, de l'argile ou du calcaire | à faire (relève en partie de la géographie) |
| Demande d'huile des ménages | à vérifier partout dans le moteur | réglé par A1 |
| Mines trop de personnel | [D, 16 décembre] Agba : environ 2 900 mineurs au lieu de 79 000 dans le modèle des pays ; au jeu, effectif de la mine de fer à revoir | à faire |

---

# Partie B : le reste de la V4, hors géographie

## B1. Moteur d'acteur commun

### Ce que c'est et pourquoi

Le principe central du 28 novembre [D] : chaque acteur passe chaque semaine par la même boucle, observer, projeter (court, moyen, long terme), se fixer un niveau visé par variable, décider ce qu'il doit faire sur le plan contractuel, exécuter. Une décision = le niveau fixé pour une variable et les engagements pris pour l'atteindre. But : remplacer les variables ajoutées au coup par coup par une chaîne nette d'informations.

### Structure décidée (lot 1, `V4_FLUX_VARIABLES.md` §11) [D]

- Horizons : 1 semaine, 6 mois (26 semaines), 1 an (52 semaines). Le moyen terme se révise tous les semestres, le long terme tous les ans.
- Révisions étalées : chaque acteur révise à sa semaine (identifiant modulo 26 ou 52).
- Acteur pilote : l'exploitation forestière.
- Le joueur voit le plan des entreprises publiques (page « Plan de l'acteur »), pas celui des privés.
- Fichiers : `data_decision.js` (horizons, profil de décision par type d'acteur : variables suivies, ce qu'il peut voir, leviers) et `sim_decision.js` (observer, réviser, écart, leviers).
- Plan d'un acteur : `a.plan = { targets, review, hist }`, historique plafonné à 52 valeurs par variable.
- Étape `actorsDecide` dans `tick()` avant `logistics` et `produce`, puis `bourseWeek`. Les leviers ne déplacent aucune monnaie : seule la bourse paie.

### Où en est le code

Les deux fichiers n'existent pas. Le 13 décembre, les catégories calculées des fiches de décision ont donné à chaque site des règles d'approvisionnement, de stock et de prix : elles couvrent une partie du besoin, sans boucle commune ni page de plan. Les patrons (24 décembre) décident chaque mois pour leur groupe ; le site reste géré chaque semaine.

**[Intégration]** La boucle commune peut reprendre les règles par catégorie comme profils de décision au lieu de les réécrire. Objectifs de chaque acteur : `V4_FLUX_OBJECTIFS.md` (commerçants : temps de réassort × 2 ; centrale de ville : stock légal d'un mois ; unités de production : marge sécurisée, pas la pleine capacité ; chantiers : finir à temps au moindre coût).

## B2. Marché interdistrict et contrats longs

**Décidé** (`V4_FLUX.md`) : la bourse de district apparie pendant la semaine ; le week-end, un marché interdistrict reprend les offres non exécutées. Contrat de **3 mois** pour un produit normalement disponible dans le district mais en déficit ; d'**un an** pour un produit absent du district. Les parties peuvent renégocier et prolonger, en le notifiant à la bourse.

**Dans le code** : appariement local puis appariement entre bourses en repli provisoire (`sim_bourse.js:438`) ; engagement par défaut d'un mois, resigné tant que le besoin dure (`data_bourse.js`, `commitMonths: 1`).

**[Intégration]** Passe du week-end séparée dans `bourseWeek()`, durée du contrat selon que le bien est produit ou non dans le district, champ de prolongation sur le contrat.

## B3. Quatre comptes de l'État, dette et défaut

### Ce que c'est et pourquoi

Charles veut que le poids de l'administration se voie, que l'État puisse emprunter pour investir sans supposer qu'il empruntera toujours, et que la dette ait un vrai risque (23-24 décembre). Règle de méthode : une règle doit tenir tout le siècle (vérifiée en 1865, 1885, 1920) [D].

### Décidé

- Quatre comptes : **Courant**, **Services**, **Équipement**, **Imprévus**. Courant et Services sont remplis d'avance (taxes, dette courte, Commission). L'Équipement est ouvert, nourri d'abord par l'emprunt long, puis par les excédents du Courant. Les dividendes vont au Courant.
- Deux sortes d'équipement : projets mineurs et rallonges (compte Équipement) ; grands projets avec leur propre montage.
- La dotation de la Commission sert de tampon : plus grosse au départ, puis un flux annuel, et elle s'arrête un jour.
- Les droits de quai sont le revenu d'une entreprise, pas de l'État.
- Pas de risque de taux : le seul risque est qu'il n'y ait pas assez d'argent dans l'économie pour couvrir l'échéance (arriéré, puis course vers le défaut).
- Pas de plafond en part du PIB ; plafond « en marche arrière ».
- Au défaut, c'est la banque (l'Épargne populaire) qui perd, pas les épargnants.

### Proposé (à confirmer)

| Compte | Ce qu'il paie |
|---|---|
| Courant | ministères, douaniers, troupes, entretien des routes, intérêts, personnel de la Recherche |
| Services | enseignants, soignants, police, juges, état civil, cadastre, bourses, professeurs étrangers, dotation de fonctionnement des districts |
| Équipement | projets mineurs, rallonges, dotation d'investissement des districts, recapitalisations, programmes de recherche, exploration, formation à l'étranger |
| Imprévus | famine, réfugiés, pertes d'une société (avance ; deux ans de suite : restructuration) |

- Dette courte à zéro le 31 décembre.
- Commission : fonds d'établissement de 600 000 en cinq tranches, puis deux parts qui baissent de 1865 à 1885.
- Le Courant paie les intérêts, l'Équipement le capital ; trois mois avant une échéance, une pièce au parapheur (rembourser, refinancer, moitié-moitié).
- Plafond : intérêts ÷ recettes (Commission comprise) ≤ 40 % en 1865, 27 % en 1875, 15 % en 1885, 10 % dès 1900.
- Défaut : l'Équipement complète une levée insuffisante ; vide, arriéré (plus de levée ordinaire, projets mineurs arrêtés) ; à 18 mois, défaut (salaires maintenus, plus de levée, PPP arrêtés, saisie d'une part de la douane) ; sortie avec deux tiers des prêteurs : allonger (3 ans), gager (3 ans), effacer une part (7 ans).

### Intégration

**[Intégration]** `sim_finance.js` et `sim_epargne.js` (levées, `shortDebt`), `sim_session.js` (budgets votés), pages Finances (refaites le 23 décembre). Aujourd'hui, l'État ne peut pas faire défaut sur ses levées : les prêteurs sont toujours payés et ce sont les salaires qui passent en arriérés ; le passage aux quatre comptes inverse cette règle.

## B4. PPP : le centre industriel intégré

### Décidé (24 décembre)

- Le PPP principal est le **centre industriel intégré** : matières premières, usines à deux niveaux, logistique, logements, pour un vrai volume (export ou marché du pays). Par construction, rachat, ou mise à niveau avec intégration des flux et extension.
- Exemples de chaînes : élevage (vivres, ranch, laiterie et abattoir) ; l'argile s'arrête à la briqueterie.
- Une seule caisse, un seul maître d'ouvrage pour toute la pluie de chantiers.
- La société a des actifs qui tournent, donc un revenu pendant les travaux.
- Clauses de transfert de technique ; machines importées tant que Rasi ne sait pas les faire.
- Montage long.

| Qui | Apporte |
|---|---|
| État | cash, et des entreprises publiques entières ou en partie, contre des actions |
| Épargne populaire | prêt et actions |
| Privé local | ses sites contre des actions, ou se fait racheter |
| Étranger | capital et technique, y compris des techniques que Rasi n'a pas |

### Proposé

Montage en 2 à 2,5 ans (études, appel, trois tours de négociation, réunion des fonds, signature avec vote du conseil et accord de la Commission jusqu'en 1885) ; société de projet à la signature ; fonds versés étape par étape ; gains gardés en caisse jusqu'à la fin des travaux ; qui ne verse pas voit sa part fondre ; une part = valeur de l'apport (un site vaut 3 à 5 ans de bénéfices) ; clients pour 60 % du volume avant de signer ; l'étranger installe un niveau 7 à 10, appris en dix ans. Autres PPP possibles : rail, port, fleuve, logements ; jamais une école, un dispensaire ou une route de campagne. Pages des agences au Cabinet (proposition de Charles).

### Dépendances

B3 (compte Équipement et grands projets avec montage propre), B9 (Épargne populaire, patrons), A4 (niveau technique des partenaires), grands programmes (agences, 23 décembre), société mixte (23 décembre).

## B5. Négociants

**Décidé** : supprimés pour la V4A, ils reviennent avec le capital ; « les négociants viennent avec les pages 61 à 80 » (note capital §8). Le négociant a le capital d'un navire entier ; il signe d'abord des contrats de fourniture avant de racheter un producteur (`V4_PRODUITS_ET_BATIMENTS.md` §7). **Dans le code** : fonction en pause (`sim_market.js:433`, `MERCHANTS.negociants`).

## B6. Licences mises en vente

**Décidé** (23 novembre) : l'État peut mettre des licences en vente, par exemple des licences forestières pour pousser la production de bois. **À concevoir** : ce qu'une licence donne (zone, durée, quotas), son prix et sa redevance, qui peut l'acheter, le lien avec les concessions de forêt, de pêcherie et de palmeraie. Le jeu a déjà les concessions de gisements par niveaux (23 décembre), qui peuvent servir de modèle.

## B7. Services urbains

**En pause** (Charles, 24 décembre, 21 h 41). Ce qui suit est gardé pour plus tard.

**Décidé** (24 novembre et 16 décembre) : un seul bien, « services urbains », qui ne se stocke ni ne s'importe ; offert par des **indépendants de service** installés en bourg et à la capitale quand la demande n'est pas servie ; au plus environ 30 % du tissu productif selon la période ; la demande monte avec le revenu (3 % du revenu en tranche I, 12 % en IV ; 4 à 17 % du budget selon la note des chaînes) ; calcul par le transport et la marge (A1). **Dans le code** : absent. **[Intégration]** Un statut d'indépendant de service à côté du cultivateur, alimenté par la demande non servie de A1.

## B8. Journal exhaustif

**Corrigé par Charles** (24 décembre, 21 h 41) : « il faut un journal exhaustif ». Le journal ne se limite plus à un article par grande décision ni à environ 6 articles par semaine. Ce qu'il doit couvrir reste à concevoir.

**Décidé** (24 novembre) : un journal qui paraît chaque semaine, un article par grande décision (cession, acquisition, augmentation de capital, records, plaintes), tenu par un ministère de la Communication. Revue de l'interface (21 décembre) : environ 6 articles par semaine ; textes par assemblage de blocs à variantes (document `claude/moteur-textes-rasi.md`). **Dans le code** : le moteur de textes du parapheur existe (`sim_affaires.js`), pas le journal ; l'ancien Journal officiel est devenu le Registre.

## B9. Patrons, groupes, Épargne populaire et fonds

**Fait** (24 décembre, versions 20261412 à 20261414) : entreprises de travaux ; patrons avec poche, ambition et style ; groupes, rachats, faillites, successions ; Épargne populaire investisseur ; étrangers ; parts de l'État ; découpe ; négociation ; société sans majorité. Le fonds des techniciens et des diplômés existe (`state.vc`).

**Reste** :
- Un T par cellule au-delà de 3 Q (seul point de la section 8 non codé).
- Search funds [D sur l'idée] : un fonds paie un jeune D pendant deux ans au plus pour trouver une société à reprendre, l'achète, le D la dirige et gagne un cinquième des parts s'il réussit ; ils apparaissent quand 30 % d'un site dépassent ce qu'un D épargne en dix ans [P].
- Entreprises informelles et leur progression vers le haut : en pause [D].

## B10. Biens de consommation (volet 4)

Voir A2 : c'est le même travail. Le volet 4 de la V4 et la migration des chaînes du moteur économique se recouvrent.

---

# Partie C : dépendances entre les concepts

Constat technique, pas un ordre imposé :

| Concept | A besoin de | Est attendu par |
|---|---|---|
| A1 ménages par étages | rien (les biens absents passent en demande non servie) | A2 (signal de demande), B7 (services), A3 (même panier pour les voisins) |
| A2 nouvelles chaînes | A1 pour avoir des clients ; prix de référence ou A4 | B10, B4 (centres intégrés), accises |
| A3 voisins par le bas | A1 (panier), A2 (biens du modèle) | A4, PPP étrangers, trame historique |
| A4 prix d'import | table des paliers et salaires, ou A3 | rentabilité de toutes les chaînes de Rasi |
| A5 fonds de roulement, crédit | B3 et Épargne populaire | privé, PPP |
| B1 moteur d'acteur | catégories du 13 décembre | B2, plan des entreprises publiques |
| B3 quatre comptes | session budgétaire (faite) | B4, défaut, grands projets |
| B4 PPP | B3, B9, A4 | centres industriels, rail, ports |

# Partie D : points ouverts et écarts

- **Laiterie** : reportée par l'élagage, codée le 22 décembre ; tranché par Charles le 24 décembre : elle reste, comme débouché du ranch.
- **Rhum** : tranché par Charles le 24 décembre : on le laisse pour le moment. La sucrerie fait le sucre seul (comme dit le 14 décembre) ; les spiritueux restent importés. Les chiffres du rhum de la note des chaînes restent en réserve.
- **Ateliers Karakana Mwinyi** : à Visiwani dans le jeu, à Miji dans la conception.
- **Prix du fer** : anomalie en révision avec Duet.
- **Plafond de dette** en marche arrière et montants de la Commission : à confirmer.
- **Brasserie, tabac, cola, gomme, poterie, four à chaux** : volumes connus, pas d'économie unitaire chiffrée.
- **Agba** : la géographie de sa fiche est à reprendre (population derrière la montagne, cols vers la côte).
- **Construction** : le barème du jeu est 50 à 100 fois trop bon marché pour une route empierrée de couloir ; « corriger les constantes du jeu est une décision à part, pour plus tard ».
- **Livrables sur GitHub** : la copie de `docs/livrables/` date du 17 décembre ; la mise à jour du soir est en pause depuis le 21 décembre.

# Sources

- Branche `conception-refonte`, `docs/livrables/` (copie du 17 décembre) ; le Claude Doc « Rasi V4 : fonctionnement des chaînes » est à la révision 103 au 24 décembre (102 dans la copie), sans changement de fond sur ce qui est repris ici.
- Branche `main` : `docs/V4_FLUX.md`, `V4_FLUX_VARIABLES.md`, `V4_FLUX_OBJECTIFS.md`, `V4_CAPITAL.md`, `V4_PRODUITS_ET_BATIMENTS.md`, `ARBRES_RECHERCHE.md`, `BILAN_MAJ.md`, et le code au commit `999148d`.
- Projet claude.ai « rasi » : `claude/capital-comptes-dette-ppp-rasi.md` (24 décembre, 5 h 55).
- Scripts du modèle des pays : dossier partagé du canal Duet (hors dépôt).
