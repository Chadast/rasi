# Rasi V4 : détail pour le codage (niveaux de vie, recherche, recettes, demande et PIB étrangers, exports)

24 décembre 2026. Rédigé dans Claude Duet (canal « planification et exécution du T4 ») à la demande de Charles, parce que les discussions de codage inventaient faute de détail. Ce fichier ne décide rien : il recopie ce qui a été fixé entre le 10 et le 17 décembre, avec la source de chaque chiffre.

## 0. Règles de lecture pour une instance qui code

1. **Ne rien inventer.** Une valeur marquée [NT] n'est pas fixée : la demander à Charles, ne pas la remplir.
2. **Marques.**
   - [D] décidé ou validé par Charles (date).
   - [P] proposé par Claude dans la conception, non contredit, corrigeable.
   - [NT] non tranché.
   - [!] contradiction entre deux sources, signalée et non résolue.
3. **Deux horizons à ne pas mélanger.**
   - **V4 (modèle actuel)** : tout ce fichier, sauf mention contraire.
   - **Refonte future** (fil concept, `docs/REFONTE_CONCEPT.md`) : arbres par systèmes de production, quatre niveaux d'entreprise, formel et informel. Rien de cela ne se code dans la V4 (règle de Charles, 14 déc. 16h39 : séparer les retouches du modèle actuel et la refonte, sinon « Frankenstein »).
4. **Rapport à lire avec celui-ci** : `docs/livrables/rapport-integration-v4-et-moteur-economique.md` (état du code, fichiers touchés, ordre d'intégration). Ce fichier-ci ne le répète pas ; il donne le détail chiffré qu'il résume.
5. **Sources.** Les docs complets sont dans `docs/livrables/` : `demande-des-menages-par-etages.md` (rév. 54), `fonctionnement-des-chaines.md` (rév. 102), `economie-unitaire-doc.md`, `economie-unitaire-audit.md`, `tableurs/economie-unitaire.csv`, `modele-chaine.md`, `elagage-des-industries.md`. Les scripts du modèle (Python) sont restés dans le dossier partagé du canal Duet, pas dans le dépôt : les formules ci-dessous en sont recopiées ligne à ligne (`modele_pib_pays.py` version du 17 déc., `calcul_paniers.py`, `marche.py`, `commerce.py` version du 16 déc.).
6. **Unités.** Monnaie du jeu ; salaire N = 100 par mois-homme à Rasi ; sac de vivres = 100 kg ; UC = unité de consommation (actif 1, personne à charge 0,6 ; famille type de 4 personnes = 2,8 UC).
7. **Lecture de la demande de Charles.** « formule … d'exports » est lu comme « formules des prix d'export et des quantités exportées » : la section 5 couvre les deux.

---

## 1. Niveaux de vie

Statut code : rien n'est codé (`data_population.js` garde 200 kg de nourriture par UC en parts fixes et le panier `rent/energy/goods/savings`).

### 1.1 Principe [D, 13 déc. ; moteur du 22 nov. dans `docs/V4_FLUX.md`]

- Chaque foyer remplit d'abord un minimum vital (passe 1), puis monte des étages quand son revenu réel monte (passe 2). Le reste est épargné.
- Étages = les quatre natures du 22 nov. : **vital**, **courant**, **confort**, **affinité** (incompressible là où le lieu le veut).
- Forme économique : dépenses à minimum vital (Stone-Geary) : `q_i = γ_i + (β_i / p_i) × (y − Σ_j p_j γ_j)`. Dans la pratique, le modèle n'estime pas de β : il interpole les quantités entre des points d'ancrage (1.6).
- Le bien générique « biens de consommation » disparaît, éclaté en biens réels [D, 23 nov.].

### 1.2 Tranches de revenu (repères) [P, 13 déc.]

Revenu net par UC et par mois (impôt de 10 % déduit ; le contractuel envoie en plus 30 % au pays).

| Tranche | Revenu net par UC | Qui, au départ | Revenu net du ménage de 4 (2,8 UC), par mois |
|---|---|---|---|
| I | moins de 40 | famille N (32), indépendant | 90 |
| II | 40 à 65 | famille Q (51) | 144 |
| III | 65 à 105 | famille T (80), contractuel seul (76) | 225 |
| IV | 105 et plus | famille D (129), propriétaires | 360 |

Salaires de poste : N 100, Q 160, T 250, D 400.

### 1.3 Échelle continue de 1 à 10 [D, 13 déc.]

| Niveau | Nom | Repère de coût | Logement |
|---|---|---|---|
| moins de 1 | Faim | ne paie pas le panier vital | précaire |
| 1 à 2 | Survie | panier vital = niveau 1 | terre et paille, auto-construction |
| 2 à 4 | Modeste | tranche I = niveau 2 | bois |
| 4 à 6 | Confortable | tranche II = niveau 4 | briques |
| 6 à 8 | Aisé | tranche III = niveau 6 | briques et tôle |
| 8 à 10 | Riche | tranche IV = niveau 8 | ciment |

Note [!] : la table des maisons (1.10) utilise case en banco, banco crépi, briques cuites, briques à étage ; la colonne logement ci-dessus (bois, briques, tôle, ciment) est celle du 13 déc. Les deux n'ont pas été rapprochées.

### 1.4 Panier vital (niveau 1), par UC et par an

| Bien | Quantité | Source |
|---|---|---|
| Vivres | 300 kg | ration doublée [D, 14 déc. 13h35] (150 avant) |
| Poisson frais (côte) | 22 kg | [P] |
| Huile de palme | 7 kg | [P] |
| Sel | 3 kg | [P] |
| Savon | 2,5 kg | [P] |
| Vêtements de cotonnade | 2 tenues | [P] |
| Bois de chauffe | 0,43 t | [P] |
| Poterie | 1 pièce | [P] |
| Logement minimal | 5 par ménage et par mois (soit 5 ÷ 2,8 par UC) | [P] |

Eau : au vital dans les fiches (« oui, puits »), sans prix dans le calcul du coût [NT].

### 1.5 Coût d'un niveau (formule du modèle, fonction `anchors`)

Prix de référence du panier (1.6) ; vivres au prix du jour `pv` (en part de 100 le sac). Marge des commerçants 8 %.

```
c1  = Σ_{b ∈ vital} q_vital(b) × prix(b) / 12 × 1,08  +  5 / 2,8          (par UC et par mois)
c2  = coût mensuel du ménage de la tranche I  / 2,8
c4  = idem tranche II / 2,8 ;  c6 = tranche III / 2,8 ;  c8 = tranche IV / 2,8
c10 = c8² / c6
coût mensuel d'une tranche T = Σ_b q_T(b) × 2,8 / 12 × prix(b) × 1,08          (biens du panier)
                             + logement(T) + services(T) × revenu(T) + durables(T)
   logement(T)  = 10 / 20 / 40 / 70 par ménage et par mois (I / II / III / IV)
   services(T)  = 3 % / 5 % / 8 % / 12 % du revenu net du ménage (90 / 144 / 225 / 360)
   durables(T)  = 1 / 4 / 12 / 30 par ménage et par mois, ajoutés à l'équipement
```

[!] Les lignes « services » et « durables » de ce calcul sont celles du 13 déc. Le 16 déc. [D], la ligne services est remplacée par le calcul transport + marge (1.12) et l'équipement par meubles et appareils (1.9). Le coût des niveaux n'a pas été recalculé avec ces deux remplacements [NT].

### 1.6 Points d'ancrage du ménage côtier (quantités par UC et par an)

Ligne vivres : quantités doublées le 14 déc. [D] (le modèle double toute la ligne : 300 / 290 / 276 / 256). Les prix sont ceux du panier (référence) ; ceux des biens prévus sont à remplacer par le coût des chaînes une fois codées [P].

| Bien | Unité | Prix réf. | Famille | Étage | I | II | III | IV |
|---|---|---|---|---|---|---|---|---|
| Vivres | kg | 1 (100 le sac) | aucune | vital | 300 | 290 | 276 | 256 |
| Poisson frais | kg | 2 | protéines animales | affinité | 22 | 25 | 28 | 30 |
| Poisson salé ou séché | kg | 6 | protéines animales | courant (intérieur), confort (côte) | 0 | 0,5 | 1 | 1 |
| Viande de bœuf | kg | 3,5 | protéines animales | confort | 4 | 8 | 13 | 20 |
| Lait | L | 0,35 | protéines animales | confort | 1 | 5 | 12 | 30 |
| Produits laitiers | kg | 4 | protéines animales | confort | 0 | 0 | 0,5 | 1,5 |
| Huile de palme | kg | 1,7 | aucune | vital | 7 | 8,5 | 10 | 11 |
| Sel | kg | 0,8 | aucune | vital | 3 | 3 | 3,5 | 3,5 |
| Sucre | kg | 3 | aucune | confort | 0,5 | 2 | 5 | 10 |
| Vin de palme | L | 0,2 | boissons | courant | 15 | 25 | 30 | 20 |
| Bière | L | 0,4 | boissons | courant | 0 | 5 | 15 | 25 |
| Rhum | L | 2 | boissons | confort | 0 | 0,5 | 1,5 | 2 |
| Spiritueux importés | L | 5 | boissons | confort | 0 | 0 | 0,3 | 2 |
| Cola | kg | 1,5 | aucune | courant | 1 | 1,5 | 2 | 2 |
| Tabac | kg | 3 | aucune | courant | 0,5 | 1 | 1,5 | 2 |
| Café | kg | 3 | aucune | confort | 0 | 0,2 | 1 | 2,5 |
| Savon | kg | 0,6 | aucune | vital | 2,5 | 2,8 | 3,2 | 3,6 |
| Médicaments | cures | 2 | génération suivante | courant | 0,1 | 0,3 | 0,6 | 1 |
| Vêtements de cotonnade (gamme courante) | tenues | 6 | habillement | vital | 2 | 3 | 4 | 5 |
| Bois de chauffe | t | 8 | énergie | vital | 0,43 | 0,35 | 0,25 | 0,15 |
| Charbon de bois | t | 150 | énergie | confort | 0 | 0,02 | 0,05 | 0,09 |
| Poterie | pièces | 0,5 | aucune | vital | 1 | 1,5 | 2 | 2 |

Lignes retirées le 16 déc. [D] : « Cuir (chaussures, sacs) » (les chaussures n'existent pas, Charles 10h18) et « Étoffes fines importées » (remplacées par la gamme fine, 1.9).

Points qui changent ces lignes :
- Sucre, café et bière passent par les **habitudes** (1.8) [D, 16 déc.]. Le modèle les calcule à part, sans retirer les lignes du panier [!].
- Rhum : Charles, 24 déc. : « le rhum on peut laisser pour le moment » ; sa demande va aux spiritueux importés (élagage du 13 déc.) [!, voir 3.6].
- Médicaments : Charles, 16 déc. 10h18 : « pas de médicaments pour l'instant ». Le modèle les garde dans la demande (rangés en biens de consommation) [!].

**Intérieur** (hors côte) [P] : poisson frais × 0,3 ; poisson salé + 3 kg ; viande + 2 kg (sauf Aarin : 0, ses éleveurs vendent leurs bêtes et boivent le lait) ; vin de palme × 0,6.

**Personne seule** : quantités × 0,7.

### 1.7 Niveau visé, niveau réel, quantités (fonctions `level` et `qty`)

```
y' = 0,9 × revenu net par UC et par mois          (10 % d'épargne de précaution)
si y' < c1 :                 L = y' / c1
si c_a ≤ y' ≤ c_b :          L = a + (b − a) × ln(y'/c_a) / ln(c_b/c_a)      (a, b ∈ {1, 2, 4, 6, 8, 10})
si y' > c10 :                L = 10
```

- Niveau réel : monte vers le visé d'au plus **0,1 par mois** ; si le visé passe dessous, le foyer puise d'abord dans son épargne pour tenir, puis descend d'au plus **0,2 par mois** [D, 13 déc.]. Tant que le réel est sous le visé, la différence va à l'épargne.
- Calcul chaque mois (coût des repères au prix du jour du marché du foyer).

Quantité d'un bien au niveau L :

```
points = {1 : vital, 2 : I, 4 : II, 6 : III, 8 : IV, 10 : max(0 ; IV + (IV − III))}
L ≤ 1 :     q = vital × max(L ; 0,6)
sinon :     interpolation linéaire entre les deux points qui encadrent L ; au-delà de 10, q = point 10
```

Pour un bien absent du vital, `vital = 0`. Plafond au niveau 10 : au-dessus, les quantités ne bougent plus, le reste part en services locaux [P, 16 déc.].

**Substitutions** [P, 13 déc.] : seulement dans une même famille, environ 10 % de la quantité bascule vers le substitut pour 10 % d'écart de prix relatif. Plancher d'affinité : sur la côte, 70 % du poisson de l'ancrage ne bascule jamais. On ne remplace jamais les vivres par de la viande. Familles : protéines animales (poisson frais, salé, viande, lait, produits laitiers) ; boissons (vin de palme, bière, rhum, spiritueux) ; habillement (gamme courante, gamme fine) ; énergie (bois, charbon de bois, charbon minéral à partir du niveau 5).

**Disponibilité** [P] : un produit absent du marché ne se consomme pas ; son budget va d'abord aux substituts de sa famille, sinon à l'épargne, et compte comme **demande non servie**.

**Rampe d'un produit nouveau sur un marché** [P] : sa demande monte de 0 à 100 % en 12 mois.

**Niveau d'entrée** (constaté, pas une règle) : lait vers 1,5 ; bière 2,4 ; café 3,2 ; spiritueux importés 4,8.

Contrôle (salaires actuels, vivres à 134 / 100 / 40 le sac) : famille N 1,5 / 2,4 / 3,9 ; Q 4,5 / 5,0 / 5,7 ; T 6,7 / 7,0 / 7,4 ; D 8,8 / 9,0 / 9,1 ; contractuel seul 6,4 / 6,7 / 7,1. Calculé avec la ration de 150 kg (13 déc.) ; non recalculé à 300 kg [NT].

### 1.8 Habitudes : sucre, café, bière [D sur le principe, 16 déc. ; chiffres P]

```
milieu(année) = milieu_1860 − décalage × min(années depuis 1860 ; 30) / 30
part(L)       = 0 si L ≤ 1, sinon 1 / (1 + e^(−pente × (L − milieu)))
demande       = UC × part(L) × dose(L)          (dose interpolée linéairement entre les niveaux 2, 4, 6, 8, 10 ; bornée à [2 ; 10])
```

| | Sucre | Café | Bière |
|---|---|---|---|
| Milieu en 1860 | 5,0 | 7,5 | 6,0 |
| Décalage sur 30 ans | 1,5 | 2,0 | 1,5 |
| Milieu en 1890 | 3,5 | 5,5 | 4,5 |
| Pente | 1,0 | 1,0 | 1,0 |
| Dose aux niveaux 2 / 4 / 6 / 8 / 10, par an | 3 / 5 / 8 / 12 / 16 kg | 1,5 / 2 / 2,5 / 3,5 / 4,5 kg | 10 / 18 / 28 / 38 / 48 L |

Contrôle zone 1860 → 1890 : sucre 92 → 171 kt, café 17 → 45 kt, bière 257 → 515 M L. Grain de la bière : 0,25 kg par litre, ajouté à la demande de vivres. Café : 0,5 t par ha.

### 1.9 Biens durables : meubles, appareils, gamme fine [D sur les produits, 16 déc. ; chiffres P]

```
part équipée(L) = 0 si L ≤ 1, sinon 1 / (1 + e^(−pente × (L − milieu)))
stock(L)        = part équipée(L) × pièces par ménage équipé(L)           (interpolé entre 2, 4, 6, 8, 10)
achats annuels  = ménages × [ max(0 ; stock(L an prochain) − stock(L)) + stock(L) × croissance de la population + stock(L) / durée de vie ]
ménages         = habitants / 4
```

| | Meubles | Appareils |
|---|---|---|
| Milieu ; pente | 4,5 ; 1,2 | 6,5 ; 1,2 |
| Pièces par ménage équipé, niveaux 2 / 4 / 6 / 8 / 10 | 2 / 4 / 6 / 9 / 12 | 1 / 1,5 / 2,5 / 4 / 6 |
| Durée de vie | 15 ans | 10 ans |
| Prix | 120 la pièce | 200 la pièce |

Part achetée en brut (le ménage ou l'artisan fait l'objet, il ne paie que la matière) : 90 % au niveau 2, 60 % au 4, 30 % au 6, 10 % au 8, 0 au 10. Objet brut = matière du palier 1 : meuble 60 kg, moitié planches (30 kg), moitié bois brut (60 kg de bois, 2 kg par kg de planche) ; appareil 40 kg de fer brut.

Part du budget d'équipement : ameublement 75 / 60 / 48 / 40 / 35 % aux niveaux 2 / 4 / 6 / 8 / 10 ; le reste en appareils.

**Gamme fine** (tenue de fête) [D, 16 déc. : cuir, même cotonnade, jamais abordable ; chiffres P]. Comptée par UC, pas par ménage :

```
x   = (palier de l'industrie − 1) / 9
prix = 28 × (0,83/28)^x + 9 × (2/9)^x + 45 × (1 − 0,2 × x) × salaire N / 100      (tissu + cuir + main-d'œuvre)
r    = revenu par UC et par mois / prix
part équipée = 1 / (1 + e^(−3 × (ln r − ln 1,5)))           (moitié des UC équipées quand le revenu vaut 1,5 fois le prix)
tenues par UC équipée = min(pièces gamme fine(L) ; 3 × r)    (pièces : 0,5 / 1 / 2 / 3 / 4 aux niveaux 2 à 10)
durée de vie 5 ans ; achats comme les meubles, par UC
```

Contrôle : prix 82 au palier 1 (salaire 100), environ 39 au palier 10 ; 3,2 M de tenues en 1860, 5,8 M en 1890.

### 1.10 Logement [P, 16 déc. ; « la répartition du logement j'aime bien », Charles 10h18]

Trois flux : remplacement (durée de vie ; toit végétal refait tous les 3 ans), croissance (un ménage nouveau = une maison), montée en gamme (environ 2 % des ménages par an). Loyer et entretien paient le premier flux ; l'épargne les deux autres. Le foyer change de logement après 12 mois au-dessus du seuil de la bande suivante, et quand une place peut se bâtir.

| Tranche | Maison | Matériaux | Travail | Durée | Coût |
|---|---|---|---|---|---|
| I | case en banco, toit végétal | 30 t de terre, 1,5 t de perches (le toit est ramassé, pas un bien) | 4 mois-homme | 15 ans | 420 |
| II | banco crépi, toit de tôle | terre, 0,6 t de planches, 0,3 t de chaux, 24 tôles | 8 mois-homme | 25 ans | 900 |
| III | briques cuites | 8 000 briques, 1,5 t de chaux, 1,5 t de planches, 36 tôles | 15 mois-homme | 40 ans | 2 600 |
| IV | briques, à étage | 20 000 briques, 4 t de chaux, 4 t de planches, 60 tôles | 30 mois-homme | 60 ans | 5 700 |

Tôle importée (5 kg la feuille). « La paille n'existe pas » comme bien [D, 16 déc.].

### 1.11 Énergie [D sur le principe, 16 déc. ; chiffres P]

- Pouvoir calorifique : bois 15 MJ/kg, charbon de bois 29, charbon minéral 32.
- Cuisine : 11 à 12 MJ par habitant et par jour (0,7 à 0,8 kg de bois), toute l'année = les lignes bois et charbon du panier.
- Harmattan : + 0,3 kg de bois par habitant et par jour pendant 90 jours ; 30 % en décembre, 45 % en janvier, 25 % en février ; pondéré par l'exposition : plateau d'Agba 1 ; Irin 0,9 ; Ugwu 0,8 ; Aarin 0,7 ; Baraka 0,5 ; Miji 0,4 ; Visiwani 0,1 ; Rasi [NT].
- Hiver de Bahari : 0,7 t de bois par habitant et par an, d'octobre à avril (pic en janvier).
- Choix au prix de la chaleur rendue en ville ; charbon minéral pour les ménages à partir du niveau 5 (poêle en fonte).

### 1.12 Services urbains : transport et marge [D, 16 déc. 02h43 : « Remplacer par le calcul »]

```
transport = tonnes à déplacer × distance (km) × 0,7 par t-km           (un charretier ≈ 440 t-km par mois)
marge     = 40 % sur le petit commerce manuel → se comprime vers 10 % avec boutiques, gros et rail
assiette de la marge = tout ce que les villes achètent + environ 1/3 des achats des campagnes
```

Rythme de compression de 40 à 10 % [NT].

### 1.13 Eau [D sur le principe, 16 déc. 10h51 ; chiffres P]

- 15 L par personne et par jour au niveau 2, 40 au niveau 6, 90 au niveau 10.
- Campagne : un puits pour 250 habitants, gardé 30 ans ; 1 500 briques, 0,5 t de chaux, 150 jours de puisatier. Part desservie en S, moitié au niveau 6,5. Sans puits, on puise à la rivière.
- Ville : réseau de fonte, 8 kg par citadin desservi + 7 kg par branchement ; bornes à moitié au niveau 5,5, branchements à moitié au niveau 8,5. Pente des S [NT].

### 1.14 Épargne selon le niveau (modèle des pays, aussi proposé pour Rasi)

```
taux d'épargne(L) = min(0,16 ; max(0 ; 0,02 + 0,016 × (L − 2)))     → 0 à la faim, ≈ 5 % au niveau 4, 8 % au 6, 12 % au 8, 15 % au 10
```

### 1.15 Points non tranchés de la section 1

- Coût des niveaux à refaire avec services = transport + marge, équipement = meubles et appareils, ration de 300 kg.
- Prix de référence des biens prévus (sel 0,8, sucre 3, tenue 6, etc.) à remplacer par le coût des chaînes.
- Logement : colonne de 1.3 contre table de 1.10.
- Eau : prix et place dans le coût du vital.
- Médicaments et rhum : gardés ou non dans la demande.
- Mécontentement lié à une baisse du niveau réel sur un an : proposé, pas décidé.

---

## 2. Arbres de recherche des nouveaux produits

Statut : aucun arbre des nouveaux bâtiments n'est écrit palier par palier. Les arbres des 16 bâtiments existants sont dans `docs/ARBRES_RECHERCHE.md` (validés le 30 nov.) ; deux arbres proposés le 23 déc. (laiterie ELE-04, mine de charbon MIN-05) y figurent « à comparer avec ceux de l'auteur », donc non validés.

### 2.1 Règles communes déjà en vigueur (s'appliquent à tout nouvel arbre)

Source : `docs/ARBRES_RECHERCHE.md` (30 nov.) [D] et économie unitaire (13 déc.) [D].

- 10 paliers ; le palier 1 = ce qu'on sait faire en 1860, il ne se cherche pas.
- Coût et durée : × 1 ; 1,5 ; 2 ; 2,5 ; 3 ; 3,5 ; 4 ; 4,5 ; 5 du palier 2 au palier 10, sur la base de la première recherche de l'arbre.
- Sortes d'effet : rendement (production par ouvrier), intrants (intrant par unité), main-d'œuvre (postes ÷ facteur, production par ouvrier × facteur), élevage, forêt.
- Plancher : au niveau 10, un site garde au moins 15 à 20 personnes ; l'adoption demande un Q ou un T. Contremaîtres jamais à 0 [D, 13 déc.].
- Quatre sortes d'amélioration (`data_research.js`) : machine des Ateliers (une machine par niveau de site, commandée aux Ateliers, jamais à la bourse ni à l'import), outils à main, ouvrage à rebâtir, changement de procédé.
- Part des outils en fin d'arbre plafonnée selon le groupe du bâtiment [D, 13 déc.] : outil-intensifs 30 %, moyens 20 %, peu outillés 10 %. Au départ, 10 à 15 % ; au moins 20 % après 10 recherches (mémoire du canal, 10-13 déc.).
- Pas de demi-choses : ouvriers, bœufs, caisses entiers [D, 10 déc. 23h06].

Groupe d'outils des bâtiments nouveaux : la seule table qui existe est celle du modèle des pays (`TOOLSH`, par secteur) [P] : textile 20 %, champ de coton 10 %, agriculture 30 %, élevage 10 %, pêche 20 %, forêt 30 %, mines 30 %, manufactures 30 %, cultures de rente 10 %. Le rattachement de chaque bâtiment nouveau à un groupe n'est pas décidé [NT].

### 2.2 Ce que chaque arbre doit reproduire

Chaque chaîne a une courbe de productivité du palier 1 au palier 10 (section 3.2). [P, note d'intégration du rapport] : le produit des effets de rendement et de main-d'œuvre des paliers 2 à 10 vaut le multiplicateur m de la chaîne. Les noms et la répartition des recherches entre paliers ne sont pas écrits [NT], sauf ce que liste 2.3.

### 2.3 Ce qui est fixé pour chaque nouvel arbre

| Bâtiment | Fixé | Statut | Source |
|---|---|---|---|
| Coton (ensemble) | trois chaînes de recherche séparées : plantation, filage-tissage, confection | [D, 16 déc. 02h17] | `fonctionnement-des-chaines.md`, mémoire du canal |
| Champ de coton | gains tôt : égreneuse, puis meilleurs rendements ; chaîne de recherche à part de la palmeraie ; fibre 4,5 → 300 kg par ouvrier-mois (× 67) | [P] chiffres | chaînes ; modèle (`COTLV`) |
| Tissage | gains au milieu de l'arbre : rouet, puis métiers et filature ; cotonnade 9 → 110 kg par ouvrier-mois (× 12,2) | [P] | chaînes |
| Confection, gamme courante | gains tardifs et limités : machine à coudre ; 40 → 90 tenues par ouvrier-mois (× 2,25) | [P] | chaînes |
| Confection, gamme fine | arbre « haute couture » séparé de la couture normale, qui gagne au plus 20 % de temps ; jamais de production de masse | [D, 16 déc. 10h39] | chaînes |
| Saline | palier 1 = saumure bouillie au bois (150 kg par ouvrier-mois, 1 kg de bois par kg de sel) ; ensuite marais salants au soleil, sans bois ; 4 t par ouvrier-mois au palier 10 | [P] | chaînes |
| Saloir-fumoir | conservation = série de recherches simples, une technique par palier : séchage, salaison, fumage, conserve au vinaigre, conserve à l'huile, « et ainsi de suite » ; 60 → 400 kg par ouvrier-mois | [D sur la série, idée de Charles 16 déc. ; P chiffres] | chaînes |
| Plantation de canne | 20 ha ; 30 ouvriers au palier 1, 8 au palier 10 ; 35 → 90 t de canne par ha | [P] | chaînes |
| Sucrerie | 14 → 9 t de canne par t de sucre ; 1,5 t de bois par t de sucre au début (baisse non chiffrée [NT]) ; 0,3 → 4 t de sucre par ouvrier-mois | [P] | chaînes |
| Usine de meubles | baisse de la matière par pièce : 60 → 36 kg de planches ; 1,2 → 7 pièces par ouvrier-mois | [D sur le principe « la recherche fait baisser la matière », 16 déc. 09h33 ; P chiffres] | chaînes |
| Usine d'appareils | 40 → 20 kg de fer par pièce ; 0,6 → 9 pièces par ouvrier-mois | idem | chaînes |
| Four à chaux | la cimenterie arrive en seconde gamme par la recherche | [P, élagage] | élagage |
| Laiterie (codée le 22 déc.) | arbre proposé le 23 déc. dans `ARBRES_RECHERCHE.md` | proposé, non validé | `ARBRES_RECHERCHE.md` |
| Mine de charbon (MIN-05) | arbre proposé le 23 déc. | proposé, non validé | `ARBRES_RECHERCHE.md` |
| Tannerie, brasserie, plantation de tabac, caféière, colatiers, cueillette de gomme, poterie | rien | [NT] | — |
| Vin de palme (mode « sève » de la palmeraie), huile de palmiste, savon au palmiste | « En attente » dans `ARBRES_RECHERCHE.md` (PAL-04, distillation) | [NT] | `ARBRES_RECHERCHE.md` |
| Rail entre pays | un arbre de **choix** (qui paie, passage, écartement, contrôle militaire), pas un arbre de recherche | [D sur l'existence, 16 déc. 11h26 et 14h09] | chaînes, « Arbre de choix d'un couloir » |

Formule de la courbe que l'arbre doit suivre, et paramètres : section 3.2.

### 2.4 Ce qui relève de la refonte et ne se code pas en V4

- Arbre découpé en **systèmes de production** (huile : cueillette familiale, presse de village, huilerie d'achat, domaine intégré) et en quatre niveaux d'entreprise (indépendants, petites, moyennes, grands groupes) : `docs/REFONTE_CONCEPT.md`, « Arbre de recherche et passage entre niveaux ». Propositions du 14 déc., non tranchées (quatre tranches de paliers, ou une branche par niveau).
- Transfert de technique par un voisin ou un partenaire : idée de la refonte.

---

## 3. Recettes de production

### 3.1 Règles de prix [D]

| Règle | Valeur | Date |
|---|---|---|
| Prix d'ouverture d'un bien produit dans le pays | coût de production + 20 % | 11 déc. 16h35 |
| Vivres | 100 le sac au départ, glisse vers 40 au palier 10 | 10 déc. 23h06 |
| Huile de palme | 1,8 × le prix des vivres à la tonne (1 800 au départ) | 10 déc. 23h26 |
| Savon | 0,9 × le prix de l'huile (1 620 au départ) | 11 déc. 14h52 |
| Fer | 10 × le prix du charbon de bois (≈ 2 060) | 11 déc. 14h56 |
| Marge d'un étage | 40 % là où le travail est intense, se comprime vers 10 % quand il s'industrialise ; coût + 20 % sans autre précision | 16 déc. |
| Confection (tenues) | marge 8 % au palier 1, 20 % au palier 10 | 16 déc. [P] |
| Un étage seul est rentable dès le lancement | même à 2-3 % | 10 déc. |
| Intrants | au prix local du voisin, jamais à la parité d'import ; pas de contrats de voisinage (le jeu choisit déjà selon la distance) | 11 déc. |

[!] Huile : la règle « 1,8 × vivres » (prix fixe) cohabite avec le prix du modèle des pays « coût de la chaîne au palier et au salaire du pays + 10 % » (941 la tonne à Visiwani en 1860, 991 en 1890), décidé dans la fiche Visiwani du 14 déc. Pour Rasi, la règle du 10 déc. ; pour les pays, celle du 14 déc. Non rapprochées.

### 3.2 Forme commune des courbes (modèle, fonctions `outpw` et `inshare`)

```
production par ouvrier et par mois au palier n = o1 × m^((n − 1) / 9)
part des intrants au palier n                    = i1 + (i10 − i1) × (n − 1) / 9
prix d'un étage = salaire ÷ production par ouvrier ÷ (1 − part des intrants) × (1 + marge)
```

Exception : vivres = courbe de la ferme (3.4).

**Paramètres** (`F`, modèle des pays du 17 déc.) [P, sauf mention] :

| Clé | Bien | Unité | Prix de départ | o1 | m | Intrants i1 → i10 | Secteur |
|---|---|---|---|---|---|---|---|
| food | Vivres | sac | 100 | courbe de la ferme | — | 9 % → 34 % | agriculture |
| cattle | Bœufs | tête | 380 | 0,5 | 2,0 | 20 % → 30 % | élevage |
| fish | Poisson | kg | 2 | 112,5 | 3,3 | 5 % → 20 % | pêche |
| palmOil | Huile de palme | t | 1 800 | 0,075 | 2,85 | 10 % → 37 % | cultures de rente |
| rawWood | Bois brut | t | 12 | 9 | 4,4 | 5 % → 30 % | forêt |
| charcoal | Charbon de bois | t | 206 | 0,94 | 1,9 | 55 % → 60 % | forêt |
| ironOre | Minerai et charbon minéral | t | 40 | 3 | 2,5 | 10 % → 35 % | mines |
| iron | Fer | t | 2 060 | 0,25 | 2,4 | 70 % → 75 % | manufactures |
| tools | Outils | caisse | 45 | 7 | 3,0 | 45 % → 55 % | manufactures |
| soap | Savon | t | 1 620 | 0,4 | 6,7 | 70 % → 75 % | manufactures |
| bricks | Briques | millier | 110 | 4 | 2,7 | 60 % → 65 % | manufactures |
| consumerGoods | Biens de consommation | caisse | 20 | 8 | 3,0 | 40 % → 50 % | manufactures |
| sawnWood | Bois scié | t | 61 | 7,5 | 2,4 | 40 % → 45 % | forêt |
| limestone | Calcaire et chaux | t | 10 | 12 | 2,5 | 5 % → 25 % | mines |
| furniture | Meubles | pièce | 120 | 1,2 | 6,0 | 15 % → 20 % | manufactures |
| appliances | Appareils du foyer | pièce | 200 | 0,6 | 15,0 | 50 % → 35 % | manufactures |
| cotton | Coton égrené (fibre) | t | 34 500 | 0,0045 | 67 | 10 % → 30 % | champ de coton |
| cloth | Cotonnade | t | 70 000 | 0,009 | 12,2 | 55 % → 50 % | textile |
| clothes | Tenues courantes | tenue | 33 | 40 | 2,25 | 40 % → 55 % | textile |
| fineClothes | Tenues fines | tenue | 82 | 2,2 | 1,25 | 30 % → 10 % | textile |
| coal | Charbon minéral (séparé du minerai dans le modèle de marché) | t | 35 | 4 | 2,5 | 10 % → 30 % | mines |

[!] **Deux jeux de multiplicateurs.** Le modèle de marché du 14 déc. (`marche.py`) utilise des courbes plus raides : bœufs × 4, poisson × 8, huile × 3, bois × 6, charbon de bois × 3, minerai × 8, charbon minéral × 8, fer × 40 (ramené à × 8 dans `commerce.py`, 14 déc., « calé sur le rapport fer/grain de l'époque »), outils × 20, savon × 15, briques × 15, biens de consommation × 30, bois scié × 15, calcaire × 8, meubles × 6, appareils × 15, coton × 67, cotonnade × 12,2, tenues × 2,25, tenues fines × 1,25. Le rapport du 24 déc. (§A3) reprend la série raide (« fer × 40… ») comme productivité du travail. Les multiplicateurs de la table ci-dessus viennent de l'économie unitaire du 13 déc. Lequel vaut pour la V4 n'est pas tranché [NT]. Note de Charles (14 déc. 14h04) : la courbe des fermes est « à refaire pour toutes les technologies ».

### 3.3 Recettes : intrants par unité produite [P sauf mention]

| Produit | Intrants par unité | Statut |
|---|---|---|
| Charbon de bois (t) | 6 t de bois brut | code actuel |
| Bois scié (t) | 2 t de bois brut | code actuel ; « fosse de sciage, prix = coût 51 + 20 % » |
| Briques (millier) | 0,75 t de bois (cuisson) ; variante au charbon minéral : 0,35 t | modèle de marché |
| Outils (caisse) | 10 kg de fer (0,010 t) | [D, 11 déc. 14h56] (30 kg avant) |
| Savon (t) | 0,6 t d'huile de palme | code actuel ; savonnerie 1,2 t par mois pour une équipe de 3 [D, 11 déc. 14h51] |
| Fer (t), au charbon de bois | 6 t de charbon de bois + 2,5 t de minerai | code actuel |
| Fer (t), au coke | modèle de marché : 3 t de charbon minéral + 2,5 t de minerai, dès le palier 6 des manufactures ; section mines des chaînes : 2 t de charbon minéral par t de fer | [!] 3 t ou 2 t |
| Meuble (pièce) | planches : 60 kg × (1 − 0,4 × (n − 1)/9), soit 60 → 36 kg | [P] |
| Appareil (pièce) | fer : 40 kg × (1 − 0,5 × (n − 1)/9), soit 40 → 20 kg | [P] |
| Cotonnade (kg) | 1,1 kg de fibre | [P] |
| Fibre (kg) | 3 kg de coton graine, égrené au champ (seule la fibre voyage) | [P] |
| Tenue courante | 0,4 kg de cotonnade | [P] |
| Tenue fine | 0,4 kg de cotonnade + 0,3 kg de cuir | [D, 16 déc. 10h36] |
| Sucre (t) | 14 t de canne (palier 1) → 9 (palier 10) ; 1,5 t de bois au début | [P] |
| Rhum (L), si gardé | 0,4 t de mélasse par t de sucre ≈ 140 L de rhum ; la mélasse compte pour 0 | [P], voir 3.6 |
| Sel (kg), palier 1 | 1 kg de bois (saumure bouillie) ; 0 ensuite (marais salants) | [P] |
| Poisson salé ou fumé (kg) | 3 kg de poisson frais + 0,25 kg de sel (ou du bois pour fumer) | [P] |
| Bière (L) | 0,25 kg de grain | [P] |
| Cuir | peaux (abattoir) + sel ; quantités [NT] | élagage |
| Huile de palme (t) | 6,67 t de noix | palmeraie du jeu |
| Locomotive | 25 t de fer, 2 t de bois scié, 30 caisses d'outils ; 0,9 M t-km par an, 25 ans | [P] |
| Voilier de 400 t | 250 t de bois scié, 15 t de fer, 4 t de toile de coton ; 6 M t-km par an, 25 ans | [P] |
| Vapeur de 1 500 t | 700 t de fer, 60 t de bois scié ; 45 M t-km par an, 30 ans | [P] |
| Chaland de 20 t, wagon | recette du jeu (Ateliers) ; 60 000 t-km par an ; 15 ans (chaland), 20 ans (wagon) | jeu ; usure [P] |
| Puits de village | 1 500 briques, 0,5 t de chaux, 150 jours de puisatier ; 30 ans | [P] |
| Maisons | table 1.10 | [P] |

Consommation de combustible des transports [P] : 50 g de charbon par t-km (locomotive), 15 g (vapeur).

### 3.4 Ferme vivrière et palmeraie [D, 10-13 déc.]

**Ferme vivrière** : 20 ha, plafond légal 60 ha ; prix du sac 100 → 40 ; le « + 1 » est le contremaître, gardé jusqu'au palier 10.

| Palier | Recherche | Personnes | Caisses d'équipement par ha | Bœufs | Coût du sac | Prix du sac | t/ha | Ouvriers pour 20 ha (modèle des pays) |
|---|---|---|---|---|---|---|---|---|
| 1 | sans recherche | 13 + 1 | 0 | 0 | 96,3 | 100 | 0,6 | 12 |
| 2 | semences adaptées | 13 + 1 | 0 | 0 | 82,8 | 90,3 | 0,75 | 13 |
| 3 | charrue attelée | 13 + 1 | 15 | 6 | 73,8 | 81,6 | 0,9 | 14 |
| 4 | rotation et jachère | 13 + 1 | 18 | 6 | 66,9 | 73,7 | 1,1 | 14 |
| 5 | outils attelés | 7 + 1 | 43 | 12 | 59,6 | 66,5 | 1,3 | 12 |
| 6 | fumure | 7 + 1 | 48 | 12 | 51,0 | 60,1 | 1,5 | 10 |
| 7 | sélection des variétés | 7 + 1 | 56 | 14 | 43,3 | 54,3 | 1,8 | 8 |
| 8 | battage à manège | 5 + 1 | 56 | 16 | 36,7 | 49,0 | 2,1 | 6 |
| 9 | petite hydraulique | 5 + 1 | 63 | 18 | 32,1 | 44,3 | 2,5 | 4 |
| 10 | exploitation en blocs | 3 + 1 | 63 | 20 | 26,5 | 40,0 | 2,8 | 3 |

[!] Deux courbes de bras : économie unitaire de Rasi (13 → 7 → 5 → 3, plus le contremaître) et courbe des fermes « 1860 → 1960 » des pays (12, 13, 14, 14, 12, 10, 8, 6, 4, 3), validée le 14 déc. 14h04 pour le modèle des pays. Les t/ha viennent de la seconde. Caisse d'outils : 54 au départ (coût + 20 %), glisse vers 18.

Production de la ferme dans le modèle des pays : `sacs par ouvrier et par mois = 10 × t/ha(n) × 20 / ouvriers pour 20 ha(n) / 12` (interpolation linéaire entre paliers).

**Palmeraie** (48 ha) : 20 + 1 cueilleurs au palier 1 (2,4 ha par cueilleur, régimes 204 la t), 19 + 1 (palier 3, 174), 18 + 1 (palier 5, 151), 14 + 1 (palier 8, 3,4 ha, 125), 12 + 1 (palier 10, 4 ha, 112). Prix des régimes 225 → 123, suit l'huile. Noix par ha et par an (modèle des pays) : `2,75 × (4,6/2,75)^((n − 1)/9)` t.

### 3.5 Équipement et outils (usure)

- Usure des ouvriers : 0,05 caisse par ouvrier et par mois (jeu).
- Équipement des recherches : caisses par niveau de site à l'adoption (arbre complet : ferme 505 + 6 bœufs, palmeraie 483, forêt 236, pêcherie 275, forge 211, charbonnerie 195, bas fourneau 265, briqueterie 168, savonnerie 75, fosse de sciage 243, huilerie 2 000) ; usure 10 % par an (jeu).
- Dans le modèle des pays, outils consommés par un secteur : `prod × prix × part des intrants(n) × part d'outils du secteur × (n − 1)/9 ÷ 45 + prod ÷ production par ouvrier(n) × 0,05` caisses.
- Bœufs : ration 0,2 sac par mois au labour, 380 la tête, 8 ans de vie ; intérêt de 6 % sur le capital immobilisé (méthode de l'économie unitaire).

### 3.6 Chaînes nouvelles : détail chiffré [P sauf mention]

Liste des bâtiments à intégrer : rapport §A2 (16 bâtiments, 3 biens sur bâtiments existants). Ne pas la reprendre ici.

**Coton** (prix au palier, salaire w du pays ; formules du modèle) :

```
xf = (palier du champ − 1)/9 ;  xt = (palier textile − 1)/9
fibre (t)      pc = w / prod_fibre(nf) / (1 − (0,10 + 0,20·xf)) × (1,4 − 0,3·xf)
cotonnade (t)  pw = (1,1·pc + w / prod_cotonnade(nt) / (1 − (0,08 + 0,22·xt))) × (1,4 − 0,3·xt)
tenue          pt = (0,0004·pw + w / prod_tenues(nt) / (1 − (0,05 + 0,10·xt))) × (1,08 + 0,12·xt)
tenue fine     = 0,0004·pw + 9 × (2/9)^xt + w / prod_tenues_fines(nt)
```

| Palier | Fibre par ouvrier-mois | Cotonnade par ouvrier-mois | Tenues par ouvrier-mois | Prix de la tenue | Valeur au champ / tissage / confection |
|---|---|---|---|---|---|
| 1 | 4,5 kg | 9 kg | 40 | 33 | 46 / 39 / 15 % |
| 3 | 13 kg | 9 kg | 41 | 18,7 | 27 / 49 / 24 % |
| 5 | 34 kg | 15 kg | 46 | 10,7 | 19 / 47 / 34 % |
| 7 | 83 kg | 71 kg | 56 | 4,4 | 19 / 22 / 60 % |
| 10 | 300 kg | 110 kg | 90 | 2,6 | 9 / 23 / 68 % |

Champ et tissage : marge 40 % manuels, 10 % mécanisés ; confection 8 → 20 %.

**Sucre** : canne 69 → 9 la tonne ; sucre 1,66 → 0,18 le kg. La canne se gâte en un ou deux jours : sucrerie au bord des champs.

**Rhum** [!] : la note des chaînes du 16 déc. fait de la sucrerie une sucrerie-distillerie (rhum 0,9 → 0,15 le litre) ; l'élagage du 13 déc. met les spiritueux en import en V4 ; Charles, 24 déc. : « le rhum on peut laisser pour le moment ». Lecture du rapport : pas de rhum produit, chiffres en réserve. À confirmer avant de coder [NT].

**Sel** : 0,85 → 0,05 le kg. Clients : ménages (3 à 3,5 kg par UC et par an), saloir, tannerie.

**Poisson** : pêcherie de 8 pêcheurs et 4 pirogues, ≈ 100 kg par ouvrier-mois au palier 1 ; frais à 1,2 le kg au saloir, 2 au marché. Saloir : 6,5 le kg au palier 1. Le poisson frais ne quitte pas la côte ; prix du poisson séché dans le commerce = 1,4 × le prix sortie usine du poisson.

**Meubles et appareils** : 120 et 200 la pièce (1,2 et 2 mois d'un salaire de 100) [D sur « des mois de salaire », 16 déc. 09h46 ; chiffres P]. Au lancement, à Rasi : meuble importé 61 contre 119 fait sur place, appareil 32 contre 115.

**Laiterie** : codée le 22 déc. (v20261394), gardée [D, 24 déc. : « le lait, il fallait servir un débouché au secteur du ranch »]. Elle contredit l'élagage du 13 déc. (laiterie reportée dans l'usine alimentaire d'après la V4) [!, tranché le 24 déc. en faveur du code]. Lait : 8 à 15 L par tête du troupeau tropical de 1860 une fois le veau nourri, contre 36 L par tête et par mois dans le code [P, 13 déc.] ; traite à la demande proposée, pas décidée [NT].

**Brasserie, tabac, café, cola, gomme, poterie, four à chaux, tannerie** : seuls les volumes de demande existent. Il faut leur fiche d'économie unitaire (coût + 20 % au palier 1) avant de les coder [NT].

### 3.7 Partage des terres [D, 16 déc.]

- Chaque hectare de coton ou de canne est pris aux vivres. Plaines : coton ; côtes chaudes : canne.
- Le troupeau suit la demande de viande [D, 16 déc.] : 150 kg de viande par bête ; abattage 10 % du troupeau par an au palier 1 d'élevage, 25 % au palier 10 [P] ; ration de grain par bête 1,2 sac par an (Agba 1,8 ; Aarin semi-extensif 2,4).

---

## 4. Structure de la demande et du PIB des pays étrangers

Modèle de référence : `modele_pib_pays.py` (17 déc.), fonction `run(pays, années depuis 1860)`. Ordre décidé par Charles le 14 déc. : population → niveau de vie → demande → capacité productive → PIB. Huit pays : Visiwani, Agba, Miji, Aarin, Irin, Bahari, Baraka (nation 1, clé `ouest`), Ugwu (nation 2, clé `est`), plus la seconde puissance (Mashakiri, clé `seconde`, 17 déc.).

[NT] Voie d'intégration : tables précalculées 1860-1900 lues par le jeu, ou modèle qui tourne dans le jeu en janvier (rapport §A3). À trancher avant de coder.

### 4.1 Fiche de paramètres par pays (`P`)

| Pays | Pop. 1860 | Croissance de la productivité par an | Part des services | Bœufs par hab. | Propension | Salaire N visé 1860 | Côte | Services exportés (part des importations payée) |
|---|---|---|---|---|---|---|---|---|
| Visiwani | 224 000 | 0,6 % | 4 % | 0,005 | 1,0 | 100 (fixe) | oui | 0 |
| Agba | 1 800 000 | 0,3 % | 6 % | 0,15 | 0,8 | 85 | 0,5 (compté côtier) | 0 |
| Miji | 830 000 | 0,5 % | 18 % | 0,08 | 1,0 | 105 | oui | 20 % |
| Aarin | 1 500 000 | 0,2 % | 3 % | 0,30 | 0,6 | 85 | non | 0 |
| Irin | 4 500 000 | 1,0 % | 22 % | 0,20 | 1,4 | 135 | non | 10 % |
| Bahari | 3 500 000 | 0,9 % | 42 % | 0,15 | 1,4 | 150 | oui | 40 % |
| Baraka | 1 050 000 | 0,4 % | 5 % | 0,20 | 0,8 | 85 | oui | 5 % |
| Ugwu | 860 000 | 0,3 % | 5 % | 0,25 | 0,8 | 80 | oui | 5 % |
| Mashakiri | 2 500 000 | 1,2 % | 38 % | 0,05 | 1,4 | 190 | oui | 40 % |

Population et salaire d'Irin, Bahari, Aarin, Agba corrigés par Charles le 14 déc. (fiches) ; nations 1 et 2 et seconde puissance : réglages de Claude [P]. Les colonnes « part des services » et « propension » sont dans la fiche mais ne servent plus dans le calcul du 17 déc. « Côte » : 0 = pays de l'intérieur (corrections de l'intérieur du panier, 1.6) ; toute autre valeur compte comme côtier.

**Niveau technique par secteur** (bas = palier 2, moyen = 5, avancé = 8 ; « frontière » = 9,5 pour Mashakiri) :

| Pays | Agriculture | Élevage | Pêche | Forêt | Mines | Manufactures | Cultures de rente |
|---|---|---|---|---|---|---|---|
| Visiwani | bas | bas | bas | bas | bas | bas | avancé |
| Agba | bas | bas (+1 : plus intensif) | bas | bas | moyen | bas | bas |
| Miji | bas | bas | moyen | bas | bas | moyen | bas |
| Aarin | moyen | moyen | bas | bas | bas | bas | bas |
| Irin | moyen | moyen | moyen | moyen | moyen | avancé | moyen |
| Bahari | avancé | avancé | avancé | avancé | avancé | avancé | avancé |
| Baraka | bas | bas | moyen | bas | bas | bas | bas |
| Ugwu | bas | bas | moyen | moyen | bas | moyen | bas |
| Mashakiri | moyen | moyen | moyen | bas | avancé | frontière | bas |

```
palier(secteur, année) = min(10 ; palier de départ + croissance de la productivité × 10 × années)
```

Paliers à part :
- Fermes en 1860 (`AGRI0`) [D, 14 déc. 14h04] : Visiwani 2, Aarin 2,5, Agba 3, Miji 5 (charrue en fer), Irin 5, Bahari 6, Baraka 2,5, Ugwu 2,5, Mashakiri 6. Irin avance de 0,06 palier par an (agriculture plus lente que l'industrie) ; les autres au rythme du pays.
- Textile (`TEXTILE`) [P, 16 déc. 13h26] : Visiwani 2, Agba 2, Miji 8, Aarin 2, Irin 4, Bahari 8, Baraka 2, Ugwu 5, Mashakiri 8.
- Champs de coton (`COTLV`) [P] : Visiwani 4, Agba 3, Miji 3, Aarin 4, Irin 5, Bahari 6, Baraka 3, Ugwu 4, Mashakiri 1.

### 4.2 Population et actifs [D, 14 déc.]

```
population(année) = pop_1860 × (1 + g)^années          g = 1,2 % ; Aarin 1,8 % ; Agba 0,8 %
taux d'actifs     = part adulte × (0,95 + taux des femmes) / 2 + part ado × travail des ados
UC par habitant   = actifs + 0,6 × (1 − actifs)
```

| | Adultes (18-64) | Ados (12-17) | Femmes actives | Ados au travail | Taux d'actifs |
|---|---|---|---|---|---|
| Par défaut | 47 % | 13 % | 80 % | 70 % | ≈ 50 % |
| Aarin | 43 % | 14 % | 80 % | 70 % | ≈ 47 % |
| Bahari | 55 % | 11 % | 40 % | 60 % | ≈ 44 % |
| Mashakiri | 53 % | 12 % | 50 % | 60 % | [P] |
| Visiwani | taux fixé à 50 % | | | | |

Visiwani : 20 points d'actifs = travailleurs venus seuls, qui renvoient un quart de leur salaire, soit 10 % du revenu du pays (`REMIT`).

[!] La première version (13 déc.) prenait 30 % d'actifs partout ; remplacée par la formule ci-dessus le 14 déc. Le rapport et la fiche Aarin citent encore 25 %.

### 4.3 Salaire [D, 14 déc. 14h12]

```
salaire N(année) = salaire N visé 1860 × (1 + croissance de la productivité)^années × k
k : recherche par dichotomie sur [0,2 ; 5] (50 tours) telle que bras demandés / actifs = 95 %
Visiwani : k = 1 (salaire du jeu, 100, 105 au plus)
```

Chômage [D, 16 déc. 16h49] : sans débouchés, le salaire reste et des gens perdent leur travail ; ils retournent au champ familial ou à la débrouille, à environ 40 % d'un salaire (sinon la demande s'effondre en chaîne).

### 4.4 Distribution des revenus et des niveaux

```
n̄ = moyenne des paliers des 7 secteurs
f = min(1,3 ; max(0 ; (n̄ − 2) / 6))
parts N/Q/T/D = (82, 11, 5, 2 %) + f × [(55, 27, 12, 6 %) − (82, 11, 5, 2 %)], renormalisées
salaire du groupe i = salaire N × (1 ; 1,6 ; 2,5 ; 4)
revenu par UC du groupe i = salaire_i × actifs × (1 − impôt − droits pris) / UC par habitant × (1 − part renvoyée) × part en emploi
revenu d'un foyer = revenu du groupe × e^(N(−0,06 ; 0,35))         (300 tirages par groupe, loi lognormale)
grain mangé sur place (Aarin) : un foyer N ou Q sur pfarm ajoute 300 × prix des vivres / 12 / 0,9 à son revenu
niveau du foyer = level(revenu, prix des vivres du pays)              (1.5 et 1.7, repères chiffrés avec le prix des vivres du pays)
prix des vivres du pays = courbe de la ferme : 100 ; 90,3 ; 81,6 ; 73,7 ; 66,5 ; 60,1 ; 54,3 ; 49,0 ; 44,3 ; 40,0 (paliers 1 à 10, interpolés)
```

Impôt (`TAXC`, 17 déc., part du revenu) [P] : Agba 7 %, Irin 5 %, Aarin 3 %, Miji 6 %, Visiwani 8 %, Baraka 4 %, Ugwu 3 %, Bahari 8 % (10 % partout avant le 17 déc.). Agba 5 → 7 % et Aarin 2 → 3 % pour payer la paie de l'État.

### 4.5 Demande de chaque foyer

Pour chaque foyer de poids w (part de la population) au niveau L, avec `UC = population × w × UC par habitant` :

```
dépense = (1 − taux d'épargne(L)) × revenu × UC × 12
vivres (sacs)       = Q(Vivres) / 100
poisson (kg frais)  = Q(Poisson frais) + 3 × Q(Poisson salé)
bœufs (têtes)       = Q(Viande) / 150
lait (L)            = Q(Lait)
huile (t)           = Q(Huile) / 1000
savon (t)           = Q(Savon) / 1000
bois brut (t)       = Q(Bois de chauffe)
charbon de bois (t) = Q(Charbon de bois)
biens de conso. (caisses) = [Q(Poterie) × 0,5 + Q(Médicaments) × 2] / 20
tenues courantes    = Q(Vêtements de cotonnade)
tenues fines        = 1.9
meubles, appareils, planches, bois, fer = 1.9 (ménages = population × w / 4)
dépense chiffrée    = (vivres × prix × 100 + poisson × 2 + bœufs × 380 + lait × 0,67 + huile × p_huile + savon × p_savon
                       + bois × 12 + charbon × 206 + biens, tenues, gamme fine, équipement) × 1,08
autres dépenses     = max(0 ; dépense − dépense chiffrée)           → services et biens locaux
Q(b) = UC × qty(ancrage(b), vital(b), L), corrigé pour l'intérieur (1.6)
```

Habitudes (1.8) : calculées dans le modèle mais pas ajoutées à la demande [!, « calcul à part »].

Demande hors ménages :
- Bétail : `troupeau = population × bœufs par habitant` ; grain = troupeau × ration (1,2 ; Agba 1,8 ; Aarin après la guerre 2,4). [!] Décision du 16 déc. : le troupeau doit suivre la demande de viande ; le modèle garde la règle par habitant (2 à 7 fois trop petit sauf à Aarin) [NT sur le codage].
- Chevaux (`HORSE`, sacs de grain par habitant et par an, 1860 → 1890, interpolés sur 30 ans) [P] : Visiwani 0,082 → 0,115 ; Agba 0,115 → 0,110 ; Miji 0,167 → 0,194 ; Aarin 0,296 → 0,268 ; Irin 0,144 → 0,154 ; Bahari 0,142 → 0,140 ; Baraka 0,114 → 0,146 ; Ugwu 0,137 → 0,167. Un cheval au travail mange 12 sacs par an, une jument 4.
- Investissement (4.9) : sites, équipement, cheptel, logement, travaux publics, en matériaux.

### 4.6 Importations et exportations (version des profils, 14 déc.)

Parts importées du profil (`imp`, part de la demande) :

| Pays | Vivres | Bœufs | Poisson | Bois brut | Charbon de bois | Minerai | Briques | Fer | Outils | Savon | Huile | Biens de conso. |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Visiwani | 60 % | 100 % | 20 % | 90 % | 90 % | 90 % | 90 % | 100 % | 100 % | 80 % | 0 | 90 % |
| Agba | 30 % | 20 % (35 % par la règle d'élevage) | 10 % | 30 % | 10 % | 0 | 10 % | 0 | 30 % | 30 % | 50 % | 30 % |
| Miji | 50 % | 30 % | 0 | 40 % | 0 | 90 % | 30 % | 70 % | 20 % | 0 | 50 % | 0 |
| Aarin | 0 | 0 | 70 % | 0 | 50 % | 50 % | 50 % | 90 % | 90 % | 90 % | 100 % | 90 % |
| Irin | 25 % | 20 % | 50 % | 50 % | 50 % | 30 % | 20 % | 0 | 0 | 40 % | 70 % | 0 |
| Bahari | 30 % | 30 % | 0 | 50 % | 30 % | 30 % | 20 % | 0 | 0 | 0 | 90 % | 0 |
| Baraka | 5 % | 20 % | 0 | 20 % | 10 % | 50 % | 10 % | 70 % | 50 % | 30 % | 50 % | 50 % |
| Ugwu | 15 % | 10 % | 0 | 0 | 0 | 50 % | 10 % | 80 % | 60 % | 20 % | 60 % | 60 % |
| Mashakiri | 40 % | 50 % | 0 | 80 % | 60 % | 80 % | 20 % | 30 % | 0 | 0 | 100 % | 0 |

Valeurs par défaut des autres biens : bois scié = part du bois brut ; calcaire = part des briques ; cotonnade, tenues, tenues fines, meubles, appareils = part des biens de conso. ; fibre de coton (`COTIMP`) : Visiwani 0, Agba 30 %, Miji 90 %, Aarin 0, Irin 80 %, Bahari 95 %, Baraka 30 %, Ugwu 0, Mashakiri 97 %.

Poids des exportations (`expw`) : Visiwani huile 1 (+ coton 0,15) ; Agba fer 0,6, minerai 0,4 ; Miji savon 0,3, biens de conso. 0,5, poisson 0,2 ; Aarin vivres 0,4, bœufs 0,5, bois brut 0,1 (+ coton 0,25) ; Irin fer 0,3, outils 0,3, biens de conso. 0,4 ; Bahari outils 0,3, biens de conso. 0,5, savon 0,1, fer 0,1 ; Baraka vivres 0,5, poisson 0,3, bœufs 0,2 ; Ugwu poisson 0,4, bœufs 0,4, bois scié 0,2, savon 0,1 (+ coton 0,1) ; Mashakiri outils 0,6, biens de conso. 0,6, fer 0,1.

Formule des exportations (version des profils) :

```
M  = Σ_k demande_k × part importée_k × prix_k + envois des travailleurs venus seuls
Xg = M × (1 − part des services exportés)                    (les exportations paient les importations)
X_k = Xg × poids_k / Σ poids / prix_k                        (en unités)
Aarin :  bœufs exportés = troupeau × taux de vente (30 %) − bœufs mangés sur place ; le reste de Xg réparti sur les autres poids
Pays à terre limitée (ARABLE) : vivres exportés = récolte possible − demande, si positif (excédent commercial en plus)
Visiwani : huile = 150 000 ha × noix/ha / 6,67 ; exportée = huile − consommation intérieure ; le surplus au-delà des importations part en profits
production_k = demande_k × (1 − part importée_k) + X_k
```

Cette version est remplacée par le commerce effectif (5.3) : « il faut corriger tout par le marché » [D, 14 déc.].

### 4.7 Terre, troupeau, plateau

- **Terre cultivable** (`ARABLE`) [D sur les principes, 14 déc. ; chiffres P] :

| Pays | Surface | Part cultivable | Jachère (ans de repos pour 1 de culture) | Malus | Particularités |
|---|---|---|---|---|---|
| Bahari | 8 Mha | 4,3 % | 0 | 0 | — |
| Irin | 30 Mha | 6 % | 1 | 30 % | trois chaînes de montagnes |
| Miji | 5,5 Mha | 2,45 % | 1 | 0 | bande entre mer et montagnes |
| Baraka | 7 Mha | 10 % | 1 | 0 | large plaine côtière |
| Ugwu | 8,6 Mha | 5,5 % | 1 | 0 | côte étroite et vallées |
| Agba | 9 Mha | 4,5 % | 2 | 0 | plateau : 69,5 % du pays, 15 % cultivable, remis en culture en 10 ans au rythme (t/10)², rendement − 10 %, un an sur deux, sans dépasser un excédent de 10 % |
| Mashakiri | 4 Mha | 6 % | 0 | 0 | — |

```
rendement = 10 × t/ha(palier) × (1 − malus)       (sacs par ha et par an)
récolte possible = [surface × part / (1 + jachère) + champs du plateau / (1 + 1) × (1 − 0,10)] × rendement
part importée de vivres = max(plancher du profil en 1860, sinon 5 % ; 1 − récolte possible / demande)
```

- **Aarin** (`HERD`) [D, 14 déc.] : 5 Mha ; forêts 25 % (coupe en rotation sur 30 ans) ; le reste 40 % parcours, 60 % terre agricole ; bande de front 10 % ; autres usages 6 %. Hectares par tête : `3 × 2^(−(n − 5)/3)` (7,6 au palier 1, 3 au palier 5, 1,5 au palier 8). Guerre 1866-1870 : troupeau − 35 %, production − 25 %. Après 1870 : parcours − 40 %, élevage + 3 paliers (semi-extensif, ration 2,4 sacs), troupeau qui se refait de 5 % par an, taux de vente 30 % (25 % pendant la reconstitution). Les familles paysannes mangent d'abord leur grain (`SELF`).
- **Agba** (`LIVE`) : élevage + 1 palier, ration 1,8, 35 % de la viande importée.
- **Visiwani** (`LAND`) : 150 000 ha de palmiers (60 % de l'île) ; trois transformateurs (domaine intégré 35 %, collectif 40 %, acheteur des petits propriétaires 25 %) [D sur les trois, 14 déc. ; parts P].

### 4.8 Intrants intermédiaires, emploi et PIB

Intrants (ajoutés à la demande, 12 tours de calcul) :

```
outils     += cf. 3.5
planches   += meubles × kg par meuble / 1000 ;  fer += appareils × kg par appareil / 1000 + outils × 0,010
charbon de bois += fer × 6 ;  minerai += fer × 2,5
fibre      += cotonnade × 1,1 ;  cotonnade += (tenues + tenues fines) × 0,0004
bois brut  += charbon × 6 + bois scié × 2 + briques × 0,75 ;  huile += savon × 0,6
```

Emploi :

```
ouvriers_k        = production_k / production par ouvrier_k(palier) / 12
productivité des services locaux (valeur par travailleur et par an) = 100 × 1,3 × 12 × 2,5^((n̄ − 1)/9)
services locaux   = autres dépenses / productivité des services locaux
bâtiment          = épargne × 2/3 / productivité des services locaux     (sans module d'investissement)
                    salaires de l'investissement / (salaire N × 12)      (avec)
État (17 déc.)    = soldats + agents d'administration + agents de services (4.10)
services exportés = M × part des services exportés / productivité des services locaux
bras demandés     = Σ ouvriers + services locaux + bâtiment + État + services exportés
plein emploi : si bras demandés > 95 % des actifs, la demande locale en trop part en importations (on retire des services locaux)
```

PIB :

```
PIB = envois reçus + rente + Σ_k production_k × prix_k × (1 − part des intrants_k)
      + lait × 0,67 × 0,8 + autres dépenses + bâtiment + valeur ajoutée de l'État + M × part des services exportés
```

Prix dans le modèle des pays : constants aux prix de départ de Rasi (table 3.2), sauf vivres (courbe de la ferme), chaîne coton (3.6), huile et savon (coût de la chaîne au palier et au salaire du pays + 10 % ; savon = 0,9 × huile ; prix mondial de l'huile = celui de Visiwani).

### 4.9 Investissement (14 déc.) [P, sauf règle de Charles]

- Épargne : taux selon le niveau (1.14).
- Sites : coût physique de construction au niveau 1, effectif complet (travail à 100 le mois-homme et matériaux aux prix V4 : bois brut 12, bois scié 61, outils 45, briques 110, chaux 10, fer 2 060) ; usure 2,5 % par an ; ferme = 20 ha par niveau ; niveau suivant = coût entier (ferme, palmeraie), moitié ailleurs.
- Règle de Charles (14 déc.) : la marge brute, hors administration et distribution, doit faire au moins 10 à 15 % du coût du site par an [D]. Le coût du site n'est pas tiré de la marge.
- Équipement des recherches selon le palier atteint (3.5) ; cheptel gardé pour refaire le troupeau ; travaux publics = 20 % des impôts ; logement = le reste de l'épargne, au moins un quart.
- Contrôle : investissement 8 % du PIB (Aarin, Visiwani) à 15-17 % (Miji, Irin, Bahari), dont 1 à 2,5 % productif.
- [!] Le modèle met au logement 6 à 8 fois le besoin réel des maisons dans les pays riches ; « où va le reste de l'épargne » [NT, Charles 16 déc. : « on verra ailleurs »].

Coûts des sites chiffrés (14 déc.) : ferme vivrière 5 485 ; palmeraie 12 443 ; exploitation forestière 2 598 ; ranch 4 020 (sans troupeau) ; carrière 2 795. Table complète : `demande-des-menages-par-etages.md`, « Coût de construction des sites ».

### 4.10 État des pays (17 déc.) [P, branché dans le PIB]

| Pays | Armée (% pop.) | Administration (1 agent pour N hab.) | Part de l'administration payée par l'État | Services (1 pour N hab.) |
|---|---|---|---|---|
| Agba | 1,5 | 60 | 50 % | 600 |
| Irin | 1,0 | 80 | 70 % | 400 |
| Aarin | 0,8 | 45 | 30 % | 1 500 |
| Miji | 0,6 | 50 | 60 % | 400 |
| Visiwani | 0,1 | 40 | 80 % | 500 |
| Baraka | 0,8 | 60 | 30 % | 500 |
| Ugwu | 0,7 | 100 | 60 % | 800 |
| Bahari | 1,0 | 120 | 100 % | 200 |

```
paie de l'État = (soldats × 1,1 + agents d'administration × part payée + agents de services × 1,4) × salaire N × 12
droits pris sur les gens = agents d'administration × (1 − part payée) × salaire N × 12
reste du budget (impôt × revenu − paie) → travaux publics et entretien
```

Doctrines, arsenal fiscal, compagnies, dette et crises : `fonctionnement-des-chaines.md`, sections du 17 déc. (non repris ici).

### 4.11 Résultats de contrôle (refonte du 14 déc.)

| Pays | 1860 : salaire / niveau moyen / PIB par hab. / vivres importés | 1890 : salaire / niveau / PIB par hab. / vivres importés |
|---|---|---|
| Visiwani | 100 / 4,2 / 759 / 60 % | 120 / 5,8 / 873 / 60 % |
| Aarin | 54 / 3,7 / 541 / 0 % | 53 / 3,8 / 543 / 0 % |
| Agba | 121 / 6,0 / 829 / 72 % | 107 / 5,7 / 780 / 0 % |
| Miji | 140 / 7,0 / 965 / 52 % | 156 / 7,7 / 1 142 / 57 % |
| Irin (fiche refaite le 14 déc. 17h48 ; la table de synthèse garde 144 / 7,4 / 1 105 et 176 / 8,5 / 1 501) | 146 / 7,3 / 1 120 / 25 % | 179 / 8,5 / 1 535 / 24 % |
| Bahari | 171 / 7,9 / 1 234 / 51 % | 202 / 8,8 / 1 581 / 44 % |
| Baraka | 100 / 4,8 / 673 / 0 % | — |
| Ugwu | 112 / 5,5 / 767 / 15 % | — |

Avant commerce effectif, chômage, État en trois corps et investissement : ces étapes changent les chiffres (exemples : Agba 1860 PIB − 34 % avec 40 % sans travail ; Irin − 11 %). Ce sont des ordres de grandeur pour vérifier un codage, pas des cibles.

### 4.12 Points non tranchés de la section 4

- Voie d'intégration (tables précalculées ou modèle en jeu).
- Troupeau qui suit la viande : décidé, pas dans le modèle.
- Habitudes, gamme fine : calculées à part, pas ajoutées à la demande.
- Taux d'actifs : 30 % (13 déc.) contre ≈ 50 % (14 déc.) dans des textes encore en circulation.
- Agba : incohérence chômage (40 % en 1860) contre plateau en friche.
- Ugwu : vend outils et biens courants moins cher qu'Irin, contraire à son profil ; « son prix de sortie est à revoir ».

---

## 5. Prix d'export, prix d'import et quantités exportées

Trois versions se sont succédé. Seule la troisième est la règle visée ; les deux premières restent comme bouche-trou tant que le commerce effectif n'est pas codé (Charles, 14 déc. : la règle N9-10 « n'était qu'un bouche-trou » ; « il faut corriger tout par le marché »).

### 5.1 Version 1 : formule de Charles (10 déc.) [D sur la formule]

Prix d'import d'un bien à Rasi :
- pays le plus performant sur ce bien ;
- salaires = 100 × 1,5 ;
- site au palier 10 (« techno N9-10 ») ;
- intrants payés à leur coût variable du palier 3, aux mêmes salaires ;
- + 50 % de marge à l'export ;
- puis parité de Rasi : fret et douane de 8 % du jeu.

Résultats (palier 1 de Rasi pour comparer) : fer 1 497 ; savon 2 109 ; outils 70,5 ; briques 64,6 ; argile 8,3 ; charbon de bois 195 ; calcaire 5,9 ; huile 1 908 ; bois scié 33,8 ; bois brut 6,7 ; minerai 30,4 ; vivres 59 / 48 / 39 selon la caisse d'outils (arbre de 14 personnes).

### 5.2 Version 2 : fiche des pays (14 déc.)

```
prix d'import = (salaires de la chaîne × salaire N du pays exportateur ÷ 100 + outils + bœufs + capital) × 1,5
```

Vivres, depuis Bahari : 1860, palier 8 : 16,2 × 1,5 + 11,2 + 5,4 + 3,9 = 44,8, soit 67 avec la marge ; 1890, palier 10 : 9,8 × 1,96 + 8,4 + 5,1 + 3,2 = 36, soit 54.

### 5.3 Version 3 : commerce effectif (14-16 déc.) [D sur le principe ; paramètres P sauf mention]

**Prix sortie usine** d'un bien k dans un pays c (`marche.py`, `commerce.py`) :

```
main-d'œuvre(k, c) = KCAL_k × salaire_c / production par ouvrier_k(palier_c) / (1 − malus_c si vivres)
coût(k, c)         = Σ_g recette_k(g) × prix d'achat_c(g) + main-d'œuvre(k, c)
prix sortie usine  = coût × 1,2
KCAL_k : calage pour qu'à Rasi (salaire 100, palier 1) le prix sortie usine = prix de départ :
   KCAL_k = (prix de départ_k / 1,2 − Σ recette au prix de départ) / (100 / o1_k)       (tenues courantes : KCAL = 1/0,95)
prix d'achat_c(g) = min(prix sortie usine local ; prix rendu le moins cher d'un voisin) ;  prix rendu imposé si le pays n'a pas de gisement
fer : au palier 6 des manufactures, choix du moins cher entre charbon de bois et coke ; briques : bois ou charbon minéral
```

Migrants de la confection à Miji [D, 16 déc. 13h57 ; chiffres P] : coût du travail = 80 % × 1,4 × salaire d'Aarin + 20 % × salaire de Miji.

**Prix rendu** d'un fournisseur j dans le pays c :

```
p(j→c) = [ prix sortie usine(j) × (1,4 si poisson) × 1,08 + fret(j, c) × tonnes par unité × encombrement ] ÷ (1 − pertes)
         × (1 + droit général(c) + surtaxe stratégique(c, k) − marché octroyé(c, j) + refus(c, j, k))
fret(j, c) = (km de terre + km de col) × 0,7 + km de mer × 0,01 × (1 − 0,5 × années/30) + (8 − 2 × années/30 si mer)
```

Le col est compté deux fois (le km de col s'ajoute au km de terre). Mer : 0,01 → 0,005 par t-km et manutention 8 → 6 de 1860 à 1890 ; charrette inchangée.

| Tonnes par unité | vivres 0,1 (sac) ; bœuf 0,3 ; poisson 0,001 ; huile, bois, charbon, minerai, fer, savon, bois scié, calcaire, charbon minéral, fibre, cotonnade 1 ; outils 0,05 ; briques 2,5 (millier) ; biens de conso. 0,03 ; meuble 0,07 ; appareil 0,045 ; tenue 0,0005 ; tenue fine 0,0008 |
|---|---|
| **Encombrement** | charbon de bois 4 ; bois brut 1,5 ; bois scié 1,5 ; biens de conso. 2 ; vivres 1,2 ; bœufs 1 ; briques 1 ; meubles 3 ; fibre 3 ; cotonnade 1,5 ; tenues 2 ; tenues fines 2 ; autres 1 |
| **Pertes** | charbon de bois 20 % ; briques 10 % ; bœufs 5 % |

**Parts de marché** dans le pays c :

```
part(j) = p(j)^−6 / Σ_i p(i)^−6       (le pays lui-même au prix sortie usine local)
```

À prix égal, moitié-moitié ; si l'import coûte 0,8 du local, il prend 79 % ; à 0,5, 98 %.

Corrections, dans l'ordre :
1. Les familles paysannes mangent d'abord leur grain : part locale des vivres ≥ part des actifs aux champs (1860 / 1890) : Baraka 40 / 35 %, Ugwu 35 / 30 %, Visiwani 15 / 12 %, Agba 10 / 34 %, Miji 10 / 5 %, Aarin 56 / 58 %, Irin 16 / 8 %, Bahari 5 / 3 %, Mashakiri 8 / 5 %.
2. La part locale ne dépasse pas ce que le pays tire de sa terre, de sa forêt ou de son sous-sol (`localcap`) : vivres = 1 − part importée calculée par la terre ; bois de feu et charbon de bois : 1 (Visiwani 0,5, le bois de feu ne traverse pas la mer) ; gisements (`DEPOSIT`) : table ci-dessous.
3. Un pays n'exporte un bien que s'il en couvre 90 % de sa demande (vivres, bœufs, bois brut, charbon de bois, bois scié) ou 50 % (le reste).
4. Rasi n'exporte pas par ce calcul : Rasi vend par les contrats du jeu.
5. Régions : Agba côte 40 % (10 km), plateau 60 % (160 km) ; Miji côte et cité 85 % (10 km), vallées 15 % (80 km) ; ce qui arrive par la mer paie ce trajet en plus.

Gisements (part du besoin qu'un pays tire de son sol) :

| Bien | Visiwani | Agba | Miji | Aarin | Irin | Bahari | Baraka | Ugwu | Mashakiri |
|---|---|---|---|---|---|---|---|---|---|
| Charbon minéral | 0,1 | 1 | 0,1 | 0,5 | 0,6 | 1 | 0,2 | 0,3 | 0,3 |
| Minerai de fer | 0,1 | 1 | 0,1 | 0,5 | 0,7 | 0,7 | 0,3 | 0,5 | 0,2 |
| Huile de palme | 1 | 0,5 | 0,5 | 0 | 0,3 | 0,1 | 0,5 | 0,3 | 0 |
| Coton (terres) | 0,6 | 0,7 | 0,1 | 1 | 0,2 | 0,05 | 0,7 | 1 | 0 |
| Poisson | 0,8 | 0,9 | 1 | 0,3 | 0,5 | 1 | 1 | 0,9 | 0,3 |

Raisons d'importer ou non [P, sauf mention] :

| Raison | Valeur |
|---|---|
| Droit général | Bahari 0 ; Miji 5 % ; Visiwani 5 % ; Aarin 10 % ; Irin 10 % ; Agba 20 % ; Baraka 10 % ; Ugwu 10 % ; Mashakiri 5 % ; Rasi 0 |
| Produits stratégiques | Agba : fer, outils, charbon + 40 %, vivres + 30 % ; Irin : fer, outils, biens de conso., savon + 25 % |
| Embargo | Agba–Bahari [D : « Bahari a battu Agba »] |
| Marché octroyé | Bahari à Visiwani − 10 % ; Mashakiri à Miji − 5 % |
| Refus | Miji–Bahari + 60 %, + 150 % sur fer, outils, appareils [D, 16 déc. 13h54 : pas plus de 20 % du commerce de Miji avec Bahari] ; Mashakiri–Bahari + 15 % |

**Capacité des passages** (kt par an, par sens pour une route ; dans les deux sens à la fois pour un port ; 1890 = 1860 × 1,5 pour les routes) :

| Passage | 1860 | 1890 |
|---|---|---|
| Route Aarin–Rasi | 68 | 102 |
| Col Aarin–Irin | 102 | 153 |
| Col Aarin–Miji | 68 | 102 |
| Col Miji–Irin | 306 | 459 |
| Frontière Agba–Aarin | 68 | 102 |
| Col Agba–Irin | 51 | 77 |
| Route Agba–Rasi | 68 | 102 |
| Route Baraka–Agba | 301 | 452 |
| Col Baraka–Irin | 45 | 68 |
| Col Ugwu–Irin | 342 | 513 |
| Port de Visiwani | 250 | 600 |
| Port d'Agba | 600 | 1 200 |
| Port de Miji | 800 | 1 800 |
| Port de Bahari | 4 000 | 8 000 |
| Port de Baraka | 500 | 1 000 |
| Port d'Ugwu | 400 | 900 |
| Port de Mashakiri | 2 000 | 4 000 |

Aarin touche la mer par la route vers Rasi ; Irin par le col vers Miji. Quand un passage déborde, chaque flux qui le traverse est réduit en proportion ; l'importateur refait sur place ce qu'il peut (dans la limite de 2.) et le reste manque. Échelle des ports (P0 à P4) et des douanes : rapport §A3.

Distances entre les cœurs des pays (km de terre, dont km de col, km de mer) : `marche.py` et `commerce.py` (table `KM`), recopiées dans `fonctionnement-des-chaines.md`, « Atlas des couloirs ». Pour Rasi : Visiwani 0 / 0 / 40 ; Aarin 150 / 0 / 0 ; Agba 250 / 0 / 0 ; Miji 0 / 0 / 300 ; Irin 450 / 40 / 0 ; Baraka 0 / 0 / 600 ; Ugwu 0 / 0 / 650 ; Bahari 0 / 0 / 2 200 ; Mashakiri 0 / 0 / 3 700.

Le marché lointain est retiré [D, 15 déc. 16h12 : « béquille qui ne sert plus »].

### 5.4 Quantités exportées dans le commerce effectif (16 déc.) [P sur les règles]

```
flux(c ← j, k) = demande_c(k) × part_c(j, k) × tonnes par unité × facteur de capacité
exportations_j(k) = Σ_c flux(c ← j, k) / tonnes par unité
production_j(k)   = demande_j(k) × part locale_j(k) + exportations_j(k) × xs_j
```

- Sans débouché, on ne produit pas.
- Les importations se paient par les ventes : si les ventes ne suffisent pas, on importe moins (facteur commun r sur les importations hors vivres) et on refait sur place, dans la limite de la terre, du gisement ou du climat ; le reste manque.
- Quand les voisins veulent plus que ce que les bras peuvent faire (bras demandés > 95,5 % des actifs), on garde le salaire et on vend moins : xs, cherché par dichotomie (6 tours), tel que le salaire ne baisse pas de plus de 3 %.
- Boucle : PIB → demande → commerce → PIB, deux tours.
- Bornes : bœufs exportés ≤ croît du troupeau moins la viande mangée ; vivres exportés ≤ récolte possible moins la part locale de la demande.

### 5.5 Prix d'import à Rasi dans la version 3

Le prix d'import d'un bien à Rasi est le **prix rendu le moins cher** venant d'un voisin (5.3), droits de Rasi compris (0 aujourd'hui). Table de contrôle au lancement (Rasi palier 1, salaire 100), calculée avant le retrait du marché lointain : vivres 100 contre 62 ; bœuf 380 contre 163 (Aarin) ; huile 1 800 contre 836 (Visiwani) ; biens de conso. 20 contre 4,5 (Bahari) ; fer 2 060 contre 294 ; outils 23,8 contre 8,5 ; savon 926 contre 771 ; briques 110 contre 98. Au lancement, Rasi tient par ses leviers : port, routes, droits, produits stratégiques.

### 5.6 Points non tranchés de la section 5

- Quelle version coder tant que le modèle des pays n'est pas dans le jeu (1, 2 ou 3).
- Prix du fer « en révision avec Duet » (rapport §A4).
- Courbe de productivité (3.2) : les prix sortie usine en dépendent directement.
- Prix de sortie d'Ugwu trop bas pour les outils et les biens courants.
- Table « niveau de chaque pays par métier » pour le prix d'import et la technique des partenaires de PPP : proposée (note capital §6), pas faite.
