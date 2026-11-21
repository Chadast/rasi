# Ministère de la Défense : audit et architecture proposée (21 novembre 2026)

Consigne de l'auteur : « Mise à jour du ministère de la Défense », recopiée telle quelle en annexe A. Ce document fait ce qu'elle demande avant tout code : l'audit, puis la séparation entre ce qui est décidé, ce qu'on garde, ce qu'on remplace, ce qu'il faut concevoir et ce qu'il faut te demander. **Rien n'est codé.** Les propositions ci-dessous (chiffres compris) attendent ta validation ; les anciennes idées (archive ChatGPT, notes de la v3) ne sont pas traitées comme des décisions.

## En bref

- Aujourd'hui, la Défense n'est qu'un avant-poste de sept hommes sur la frontière nord. Les trois corps que tu lui rattaches existent à moitié, et chez trois ministères : la douane aux Finances (des postes payés qui ne servent à rien dans le jeu), les gardes-pêche à l'Agriculture, les gardes forestiers nulle part.
- Le recrutement de l'État ne connaît pas de priorité : tous les postes publics se pourvoient à la même proportion. La Défense ne pourrait donc pas arbitrer sans un mécanisme nouveau.
- Proposition : une Défense à quatre corps (Douanes, Gardes-pêche, Gardes forestiers, Troupes), organisés en compagnies et en détachements ; des besoins calculés par le jeu à partir des infrastructures et des politiques (aucune saisie) ; un plafond d'effectifs autorisé par le Gouverneur ; une affectation par ordre de priorité ; un parapheur de documents à traiter, un à la fois.
- Huit questions en partie 6, puis un découpage en six lots de code.

## 1. Ce qui existe (audit de la vraie base)

### 1.1 Les éléments

| Élément | Où dans le code | Ce qu'il fait | Qui recrute, qui paie |
|---|---|---|---|
| **Ministère de la Défense** | `MINISTRY_HQ.hosts.defense = 'interior'`, `peripheral.defense = 'outpost'`, `FOUNDING.onBuilding`, `MINISTRY_OPEX.defense` | Portefeuille de l'Intérieur jusqu'à l'achèvement de l'avant-poste, qui le fonde. Son budget ne couvre que ses bureaux. Plancher de budget 0. Avant-dernier dans la cascade d'arrêt des chantiers (`STOP_ORDER`). Aucun choix fondateur. Recommandations « vide pour l'instant » | — |
| **Avant-poste nord** | `PROJECTS.outpost`, `OFFICE_TYPES.outpost`, `state.border` (sim.js, achèvement du chantier) | Un Q et six N (« miliciens »), 1 200 par mois ; couverture pleine à 5 km, nulle à 10 km. Crée le dépôt frontière (200 t), qui ouvre les routes de terre (Agba, Aarin, Miji) et l'entrée à pied des migrants. Échéance de la commission : an 5 | Postes de la Défense, budget de la Défense |
| **Douane du port** | `OFFICE_TYPES.customs`, `START_OFFICES`, sim.js (vers la ligne 512 : elle suit le port d'arrivée) | Un Q et quatre N, 560 par mois, dès 1860, sans couverture. **Aucun effet** : les droits de douane sont perçus que la douane soit pourvue ou non | Postes et budget des Finances |
| **Postes de police** | `OFFICE_TYPES.police`, `PROJECTS.police` | Un Q et six N, 900 par mois, couverture 5/10 km ; bâtissables librement (bois) | Postes et budget de l'Intérieur |
| **Gardes-pêche** | `FISHING.guardsPerCell`, `adminPosts`, `opexNeed` (`fishGuards`) | Seulement sous quotas : un Q par case qui pêche. Le quota est tenu à proportion de l'efficacité de **toute** l'Agriculture (`efficiency('agriculture')`), pas des gardes | Postes et budget de l'Agriculture (c'est tout son budget de fonctionnement) |
| **Gardes forestiers** | — | N'existent pas. Les réserves forestières et les coupes réglées (choix fondateurs) s'appliquent seules | — |
| **Cantonniers** | `ROAD.pavedUpkeepPerKmMonth` | 4 par km de route empierrée et par mois, sans postes | Budget des Travaux publics (de l'argent, pas des gens) |
| **Recrutement de l'État** | `adminPosts`, `updateLabor` | Tous les postes publics se pourvoient ensemble, avant les sites et le corps des ouvriers, **à la même proportion** : s'il manque 20 % des Q du pays, chaque ministère a 80 % de ses Q. Efficacité d'un ministère = part du budget financée × part des postes pourvus (`efficiency`) | — |
| **Districts** | `state.districts` | Pas encore d'effet sur le jeu | — |

### 1.2 Ce que l'archive ChatGPT avait préparé

Une Défense en trois directions (terre : garnisons, postes frontière « la Défense construit, la douane tient » ; marine : sans navire, qui consomme du bois scié ; air : inactive), un siège « Bureau de la Défense », un corps des douanes aux Finances (1 Q + 4 N), des gardes-pêche et des gardes forestiers à l'Agriculture (1 Q + 2 N). Tout était vide (« Service en préparation »), sans mécanique. Le 21 novembre, tu as retenu une chose de l'archive : **la Défense a son propre siège**, comme la Santé.

### 1.3 Doublons et logiques incompatibles avec tes décisions

1. **Trois employeurs pour une même idée** (un corps en uniforme qui tient un poste) : Finances, Agriculture, Défense. Contraire à la tutelle organique.
2. **Deux masses salariales hors de la Défense** : la douane au budget des Finances, les gardes-pêche à celui de l'Agriculture. Contraire à « pas de seconde masse salariale ».
3. **Pas de priorité dans le recrutement** : la Défense ne peut ni arbitrer ni dire quel besoin reste sans personne.
4. **Des postes sans effet** : la douane coûte 560 par mois et ne change rien.
5. **Un effet sans les gens** : le quota de pêche dépend de l'efficacité de toute l'Agriculture.
6. **Deux « présences de l'État » identiques** : avant-poste et poste de police donnent la même couverture (5/10 km).
7. Notes de la v3 (`V3_CHOIX_FONDATEURS.md`, « Santé et Défense mis de côté ») : plusieurs postes frontière d'environ 10 km chacun, une manière de tenir la frontière, la contrebande, des garde-côtes (une chaloupe, 1 Q + 4 N, environ 25 km de côte). Ce sont des idées, pas des décisions.

## 2. Décisions déjà validées

Tirées de ta consigne (annexe A) et de tes décisions du 21 novembre :

1. **Douanes, gardes forestiers et gardes-pêche sont des corps de la Défense.** Elle recrute, administre, paie, organise en unités, commande et affecte. Les ministères métiers expriment leurs besoins, ils ne sont pas employeurs.
2. **Les besoins de certaines administrations, dont les infrastructures, sont calculés par le jeu.**
3. La Défense **connaît les besoins et ses effectifs, arbitre selon des priorités, affecte, signale ce qui manque, demande au Gouverneur de relever son plafond d'effectifs.**
4. **Salaires au budget de la Défense**, même pour un travail au profit d'un autre ministère.
5. Une hiérarchie (ministère, état-major, corps, régiments, compagnies, détachements et postes) **sans niveau qui n'ait pas de conséquence en jeu** ; commandants (compétence, expérience, loyauté), disponibilité des unités, garnisons, camps, déploiements, logistique, chaîne de commandement.
6. **Couverture navale : deux cases dans toutes les directions, diagonales comprises.** Pas d'aviation.
7. **Demandes entre ministères automatiques**, sans double saisie.
8. **Écran en dossier** administratif, militaire et colonial : le joueur traite un document, puis passe au suivant ; la secrétaire range les documents par priorité ; langage administratif.
9. Le jeu n'est pas déployé : on peut **remplacer** les anciens modules.
10. **La Défense a son propre siège** (décision du 21 novembre sur l'archive) : c'est l'état-major.

## 3. Ce qu'on garde

- **L'avant-poste nord** et tout ce qu'il ouvre : dépôt frontière, routes de terre, entrée à pied des migrants, échéance de l'an 5. Il devient le premier poste frontière (voir 5.1).
- **Le système des bureaux** (`OFFICE_TYPES` : postes et coût par bâtiment) et **celui des chantiers** pour bâtir les postes (catalogue, ministère porteur, file des Travaux publics).
- **Le recrutement de l'État avant les sites** (l'administration puise d'abord) et le **délai de recrutement du corps des ouvriers** (15 % de l'écart par semaine), qu'on réutilise.
- **L'efficacité** (budget × postes pourvus) et **l'effet de la compétence** des responsables (±3 % par point autour de 3, `FOUNDING.ministerEffect`).
- **Les mécaniques de la pêche** (bancs, quota soutenable, repos biologique) et **de la forêt** (coupes réglées, réserves) : seule change la façon dont elles sont tenues.
- **Les camps** (vivres et eau livrés par les flux, fièvres) et **le cache des temps de trajet**, pour les détachements loin des logements.
- **Les dossiers** (accepter, reporter, refuser ; loyauté) et **les personnalités** (`state.people`).
- **La police à l'Intérieur**, sauf avis contraire (question 1).

## 4. Ce qu'on remplace

| Aujourd'hui | Demain |
|---|---|
| Douane du port, bureau des Finances, payée par les Finances | Brigade du corps des Douanes, payée par la Défense ; les Finances expriment le besoin (un poste par port, un par poste frontière) |
| Gardes-pêche : un Q par case, postes et budget de l'Agriculture, quota tenu à l'efficacité de l'Agriculture | Détachements du corps des Gardes-pêche, basés à un port ou une plage, qui couvrent deux cases alentour ; quota tenu dans les cases couvertes, à proportion de l'effectif présent ; l'Agriculture n'a plus de ligne « gardes-pêche » |
| Réserves et coupes réglées appliquées seules | Tenues par les détachements des Gardes forestiers (question 4) |
| Avant-poste : un bureau de la Défense avec « six miliciens », qui fonde la Défense | Poste frontière : une garnison des Troupes et une brigade des Douanes ; la Défense est fondée par son siège (décision du 21 novembre) |
| Recrutement de l'État à proportion égale | Les postes de la Défense se pourvoient dans la limite de son plafond, et la Défense les répartit par priorité entre ses besoins |
| Pages vides de l'archive (Corps des douanes, Gardes-pêche, Gardes forestiers, Garnisons, Postes frontière, Sécurité maritime, Armée de l'air) | Ne sont pas reprises ; remplacées par les pages de la partie 5.7 |

## 5. Ce qu'il faut concevoir (architecture proposée)

### 5.1 L'organisation : trois niveaux qui servent

**Ministère et état-major** (le siège de la Défense) → **quatre corps** → **compagnies** → **détachements** (un détachement tient un poste).

- **Régiments : pas maintenant.** Une frontière de 100 km et quelques ports se tiennent avec une poignée de compagnies ; un régiment n'aurait aucun effet en jeu. Il viendra avec une vraie force armée (menace, guerre d'Aarin).
- **Une compagnie** = les agents d'un corps dans une zone (par défaut, un district ou le pays tant qu'il n'y a pas de district), sous un chef (Q). Elle sert à compter et à commander, pas à jouer.
- **Un détachement** = l'unité qui tient un poste : une équipe de taille fixe par corps (tableau), affectée à un lieu. C'est le niveau qui a un effet.

| Corps | Ce qu'il tient | Détachement (proposé) | D'où vient le besoin | Effet s'il manque des agents |
|---|---|---|---|---|
| **Douanes** | ports, postes frontière | brigade : 1 Q + 4 N (l'actuelle douane du port) ; deux brigades pour un port agrandi (400 t par semaine au lieu de 150) | un port ou un quai achevé, un poste frontière achevé | droits perdus à proportion du manque (question 3) |
| **Gardes-pêche** | la côte | 1 Q + 4 N et une chaloupe (les garde-côtes des notes de la v3) ; base : un port ou une plage de pêcherie ; couvre les cases à deux cases ou moins, diagonales comprises (5 × 5 cases, 25 km) | règle de pêche « quotas » ou « repos biologique » : une base pour couvrir chaque groupe de cases qui pêchent | quota non tenu dans les cases non couvertes ; dans les cases couvertes, tenu à proportion de l'effectif |
| **Gardes forestiers** | les forêts exploitées | 1 Q + 2 N (gabarit de l'archive), même couverture de deux cases autour de leur poste | politique « coupes réglées » ou « réserves » : chaque case qui a une exploitation forestière doit être couverte | dans une case non couverte, la politique ne s'applique pas (question 4) |
| **Troupes** | la frontière | garnison : 1 Q + 6 N (les miliciens de l'avant-poste) | chaque poste frontière achevé | poste frontière à effectif réduit : rien de plus aujourd'hui (entrées clandestines plus tard, question 5) |

Comparaison avec aujourd'hui : la douane garde le même coût (560 par mois par brigade) ; un détachement de gardes-pêche (560 par mois) couvre ce que paieraient aujourd'hui 3 à 5 gardes à un Q par case (480 à 800).

### 5.2 Les besoins : calculés, jamais saisis

- Le jeu connaît déjà chaque infrastructure (ports, quais, postes frontière) et chaque politique (règle de pêche, régime forestier). **Chaque besoin naît tout seul** quand l'infrastructure est achevée ou la politique choisie, et disparaît avec elle.
- Chaque besoin porte le **ministère qui l'exprime** (Finances pour la douane, Agriculture pour la pêche et les forêts, Défense pour les garnisons), le lieu, le détachement demandé et sa priorité. Le ministre métier n'a rien à remplir ; il peut seulement appuyer un besoin non couvert dans une recommandation.

### 5.3 Effectifs : plafond, recrutement, paie

- **Plafond d'effectifs** par qualification (Q, N), autorisé par le Gouverneur. Au départ, il vaut les besoins du moment : rien ne change pour le joueur le premier jour.
- **Recrutement** : la Défense pourvoit ses postes dans la limite du plafond, avec l'administration (avant les sites), au rythme du corps des ouvriers (15 % de l'écart par semaine).
- **Paie** : salaires des agents et entretien des postes et des chaloupes au budget de la Défense, et nulle part ailleurs. Une ligne « Défense » par corps aux Finances.
- **Avant le siège**, la Défense est un portefeuille de l'Intérieur, comme aujourd'hui : ses corps travaillent déjà (la douane existe dès 1860), à l'efficacité de l'hôte.

### 5.4 Arbitrage et affectation

- **Ordre de priorité par défaut** : garnisons des postes frontière ; douane du port d'arrivée ; douane des postes frontière ; douane des autres ports ; gardes-pêche ; gardes forestiers. Le joueur peut le changer (↑ ↓).
- **Affectation automatique** : chaque détachement va au premier besoin non couvert de son corps, dans cet ordre. Un agent d'un corps ne sert pas dans un autre (un douanier ne garde pas une forêt).
- **Déploiement** : un détachement qui change de poste marche (temps de trajet du cache) et n'est pas disponible pendant le trajet.
- **Logement et logistique** : un détachement près d'un lieu habitable y loge, comme les ouvriers des sites ; loin des logements (forêt, frontière), il vit dans un **camp** (vivres et eau par les flux, fièvres, comme les camps de chantier).
- **Besoin non couvert** : tampon « Non couvert » sur le lieu, une ligne au ministère qui l'a exprimé, et, s'il dure (proposé : 8 semaines), une **demande de relèvement du plafond** au Gouverneur, chiffrée (agents, coût par mois, besoins couverts). Accepter relève le plafond ; refuser coûte de la loyauté à la Défense.

### 5.5 Commandement

- **Un commandant par corps** (une personnalité du Conseil : compétence, âge, loyauté, plus l'**expérience**, ses années de commandement). La compétence joue sur l'effet de son corps comme celle d'un ministre (±3 % par point) ; l'expérience ajoute un point de compétence tous les 5 ans, au plus 5 (proposé). La loyauté baisse quand ses demandes sont refusées, comme celle d'un ministère.
- Les chefs de compagnie et de détachement sont les Q de l'unité, sans fiche.
- **Chaîne de commandement** : ministre → commandant du corps → chef de compagnie → chef de détachement ; elle se lit sur la fiche d'un détachement. Pas d'autre effet en jeu pour l'instant.

### 5.6 La mer

- **Couverture navale** : deux cases autour de la base d'un détachement de gardes-pêche, diagonales comprises (décidé). Calque « Défense » de la carte : les cases couvertes par chaque corps.
- **Piraterie** : rien dans le jeu ni dans l'univers ne la porte encore (aucun pays, aucune route, aucun navire pirate). Proposition : la garder pour plus tard (question 6).

### 5.7 L'écran : un dossier, pas un tableau de bord

- **Le parapheur de la secrétaire** (Secrétariat général de la Défense) : les documents à traiter, rangés par priorité ; le joueur en traite un, le suivant s'ouvre. Genres : *Besoin non couvert*, *Proposition d'affectation* (quand deux besoins se disputent les mêmes agents), *Demande de relèvement du plafond* (part chez le Gouverneur), *Nomination d'un commandant*, *État de situation mensuel* (à lire, puis classer).
- **Chaque document** a son en-tête (« Ministère de la Défense — Secrétariat général », numéro, date, objet, de, à), un corps en langage administratif, et les décisions (« Approuvé », « Ajourné », « Rejeté »). Exemple :

  > N° 14 — 3 mars 1862 — Objet : besoin non couvert, douane du quai sauvage de K19.
  > Le ministère des Finances signale que le quai sauvage de K19, achevé le 12 février, n'a pas de brigade des Douanes. Les 9 brigades du corps sont affectées à des besoins de rang supérieur. Droits non perçus estimés : 140 par mois. Je propose de demander au Gouverneur le relèvement du plafond d'une brigade (1 Q, 4 N, 560 par mois).
  > [Approuvé : transmettre au Gouverneur] [Ajourné] [Rejeté]

- **Les pages par direction** (dans la refonte des ministères en données, lot R11 du plan de reprise) : Secrétariat général (parapheur, état des forces : effectifs face au plafond, par corps), Douanes, Gardes-pêche, Gardes forestiers, Troupes (pour chacun : besoins et affectations par lieu, détachements, commandant).

## 6. Questions

1. **La police** reste-t-elle à l'Intérieur (police civile) ou devient-elle une gendarmerie de la Défense ? Je propose : elle reste à l'Intérieur.
2. **Avant le siège de la Défense**, ses corps travaillent-ils sous l'Intérieur (portefeuille, comme aujourd'hui), ou faut-il fonder la Défense dès 1860 avec des bureaux de fortune, comme les Finances ? Je propose : portefeuille de l'Intérieur.
3. **Douane sans douaniers** : un port sans brigade complète perd-il des droits (contrebande) à proportion du manque ? C'est une règle nouvelle ; sans elle, les douaniers ne servent à rien.
4. **Gardes forestiers** : dans une case non gardée, la politique forestière ne s'applique pas (on coupe comme en exploitation libre, et la réserve s'entame). D'accord, et avec la même couverture de deux cases que la marine ?
5. **Postes frontière** : un seul (l'avant-poste) comme aujourd'hui, ou plusieurs (environ un tous les 10 km, idée de la v3) dès ce lot ? Et la contrebande et les entrées clandestines : maintenant ou plus tard ?
6. **Piraterie** : plus tard (proposé), ou maintenant (un risque sur les navires qui arrivent dans un port sans couverture navale, qui demande un acteur pirate dans l'univers) ?
7. **Tailles des détachements** (tableau 5.1) et **entretien d'une chaloupe** (proposé : 2 t de bois scié et 2 caisses d'outils à la construction, 0,05 t de bois scié par mois) : d'accord ?
8. **Plafond d'effectifs** : relevé par dossier au fil de l'année (proposé), ou seulement dans les objectifs annuels du 1er octobre, ou les deux ?

## 7. Découpage pour le code (après le lot R0 et ta validation)

| Lot | Contenu | Dépend de |
|---|---|---|
| D1 | Les quatre corps, les besoins calculés, les détachements ; douane et gardes-pêche déplacés ; paie à la Défense ; parties antérieures (les postes et budgets existants passent à la Défense) | R0, R9 (siège de la Défense) |
| D2 | Plafond, recrutement, priorités, affectation, demandes au Gouverneur, loyauté | D1 |
| D3 | Effets : douane, pêche, forêts (selon les questions 3 et 4) | D2 |
| D4 | Garnisons, postes frontière, déploiements, camps des détachements | D2 |
| D5 | Mer : calque de couverture ; piraterie si retenue | D3 |
| D6 | Le parapheur et les pages en dossier | D2, R11 (ministères en données) |

---

## Annexe A — consigne de l'auteur (21 novembre 2026)

**MISE À JOUR DU MINISTÈRE DE LA DÉFENSE — PROJET RASI**

**1. Objectif.** Reprendre et moderniser intégralement le système du ministère de la Défense dans le jeu RASI. Il ne s'agit pas simplement d'ajouter des fonctionnalités militaires. Il faut concevoir un système cohérent de gestion des forces armées, de leurs personnels, de leur organisation, de leur commandement et de leurs relations avec les autres ministères. Le travail doit s'intégrer à l'architecture existante du jeu et respecter ses mécanismes économiques, administratifs, territoriaux et institutionnels. Le jeu n'étant pas encore déployé auprès d'utilisateurs, il est possible de remplacer directement les anciens modules par une architecture nouvelle et cohérente.

**2. Décisions institutionnelles déjà actées.**

*Tutelle organique.* Les corps spécialisés suivants relèvent organiquement du ministère de la Défense : Douanes ; Gardes forestiers ; Gardes-pêche. Ils sont des corps de la Défense, et non des administrations autonomes des ministères métiers. Leurs ministères utilisateurs expriment leurs besoins opérationnels et leurs besoins en personnel. La Défense reste responsable : du recrutement et de la gestion des personnels ; de leur administration ; de leur rémunération ; de leur organisation en unités ; de leur commandement ; de leurs affectations. Le ministère métier exprime un besoin, mais ne devient pas l'employeur ni l'autorité organique du personnel.

*Gestion des effectifs.* Les besoins en personnel de certaines administrations, notamment les infrastructures, sont calculés automatiquement par les systèmes métiers. La Défense doit ensuite : 1. connaître les besoins exprimés par les différents ministères ; 2. connaître ses effectifs disponibles ; 3. arbitrer les affectations en fonction des priorités ; 4. affecter les personnels disponibles ; 5. identifier les besoins non satisfaits ; 6. demander au Gouverneur l'autorisation d'augmenter son plafond d'effectifs lorsque nécessaire. Les personnels sont administrativement et financièrement rattachés à la Défense. Leurs salaires sont donc supportés par le budget de la Défense, y compris lorsqu'ils travaillent au bénéfice d'un autre ministère. Ne pas créer une seconde masse salariale dans les ministères utilisateurs.

**3. Organisation militaire à concevoir.** Concevoir une architecture hiérarchique cohérente permettant de gérer les forces armées. Étudier notamment les niveaux suivants : ministère de la Défense ; état-major ; corps ou commandements ; régiments ; compagnies ; détachements et postes. Il faut déterminer comment les unités sont créées, organisées, commandées et affectées. La structure doit permettre de représenter les forces permanentes, les unités spécialisées et les unités territoriales. Prévoir également : les commandants et leurs compétences ; l'expérience et la loyauté des responsables ; la disponibilité des unités ; les garnisons ; les camps et installations militaires ; les déploiements ; les besoins logistiques ; les chaînes de commandement. Ne pas créer une hiérarchie artificiellement complexe si elle n'apporte aucune conséquence dans le gameplay.

**4. Corps spécialisés.** Concevoir l'intégration organique des douanes, des gardes forestiers et des gardes-pêche dans la Défense. Ces corps doivent disposer d'une organisation propre et adaptée à leurs missions. Ils doivent pouvoir être affectés territorialement et recevoir des missions des administrations concernées, tout en restant sous commandement de la Défense. Étudier comment leurs effectifs sont déterminés à partir des besoins métiers. Ne pas transformer ces corps en simples catégories d'agents sans organisation opérationnelle.

**5. Défense territoriale et couverture navale.** La dimension territoriale doit être intégrée à l'organisation des forces. Décision déjà prise concernant la couverture navale : la couverture s'étend à deux cases dans toutes les directions, diagonales comprises. L'aviation a été retirée du périmètre de cette conception. La sécurité maritime avait initialement été différée. La couverture navale constitue néanmoins une règle désormais retenue. Étudier l'articulation entre : les implantations navales ; les unités disponibles ; la couverture maritime ; les risques de piraterie ; les besoins de protection des activités maritimes. Ne pas inventer de mécanisme aérien dans cette mise à jour.

**6. Relations avec les autres ministères.** Le système doit fonctionner de manière transversale. Les ministères métiers doivent pouvoir exprimer leurs besoins en personnels spécialisés sans gérer eux-mêmes les effectifs militaires. La Défense doit pouvoir : recevoir les demandes ; les hiérarchiser ; arbitrer entre plusieurs ministères ; répartir les personnels disponibles ; signaler les insuffisances ; solliciter le Gouverneur pour augmenter ses effectifs autorisés. Cette logique doit être automatisée autant que possible. Éviter les doubles saisies et les systèmes de demandes manuelles lorsqu'un autre module du jeu connaît déjà les besoins.

**7. Interface et expérience utilisateur.** Respecter la direction artistique générale du jeu : dossier administratif, militaire et colonial. Ne pas concevoir une interface SaaS composée de tableaux de bord, de cartes de navigation et d'empilements de menus. L'interface doit donner l'impression de consulter et de traiter des dossiers administratifs et militaires. Le joueur effectue une action, puis passe au document suivant. La secrétaire organise les documents selon leur ordre de priorité. Les informations doivent être présentées dans un langage administratif naturel, avec des synthèses, des états de situation, des propositions d'affectation et des demandes d'autorisation.

**8. Travail technique demandé.** Avant toute modification : 1. auditer le code existant ; 2. identifier les modules de la Défense et leurs dépendances ; 3. identifier les systèmes de recrutement, de rémunération, d'effectifs et d'affectation déjà présents ; 4. identifier les interactions avec les infrastructures, les douanes, les activités forestières, la pêche et les systèmes territoriaux ; 5. repérer les doublons et les anciennes logiques incompatibles avec les décisions institutionnelles. Ensuite, proposer une architecture cible. Ne pas réinventer les mécanismes qui fonctionnent déjà. Ne pas inventer de nouvelles règles économiques ou institutionnelles sans les justifier. Préserver la cohérence des données et des dépendances entre modules.

**9. Livrable attendu.** Produire une mise à jour complète et intégrable dans la codebase. Avant de coder, distinguer : les décisions institutionnelles déjà validées ; les mécanismes existants à conserver ; les mécanismes existants à remplacer ; les éléments d'architecture à concevoir ; les éventuels arbitrages indispensables à demander au concepteur. Ne pas considérer les anciennes propositions d'architecture comme des décisions déjà validées. En cas d'ambiguïté importante, poser une question ciblée plutôt que d'inventer une règle. L'objectif final est de disposer d'un ministère de la Défense fonctionnel, capable de gérer ses effectifs, ses unités, ses corps spécialisés, son commandement et ses missions territoriales, tout en s'intégrant naturellement au fonctionnement général du RASI.
