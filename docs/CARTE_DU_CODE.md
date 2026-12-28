# Carte du code

Le code du jeu est rangé en fichiers par système, à la racine du projet. Les trois anciens fichiers (`data.js`, `sim.js`, `ui.js`) ont été découpés au lot R0 sans changer une ligne de code. Lire cette carte pour trouver où se trouve une fonction, puis ne lire que le fichier concerné (avec Grep, pas en entier).

La liste des scripts et leur ordre de chargement sont dans `index.html` (tableau `SCRIPTS`, version unique `VERSION`). Tous les fichiers partagent la même portée globale (scripts classiques, pas de modules) : un nom déclaré dans un fichier se lit dans les autres, **mais seulement à l'exécution d'une fonction**, jamais pendant le chargement d'un fichier antérieur dans l'ordre.

## Où mettre quoi

- Un ajout va dans le **fichier de son système** (voir les lignes ci-dessous) : une valeur ou un gabarit dans `data_*`, une règle dans `sim_*`, un affichage dans `ui_*`.
- **Ordre au chargement** : une instruction exécutée au chargement (hors d'une fonction : un objet qui lit une autre constante, une boucle qui complète une table) doit venir **après** ce qu'elle lit dans l'ordre des scripts. Sinon, la mettre dans le fichier de ce dont elle dépend, juste après. Les fonctions, elles, peuvent appeler n'importe quel fichier.
- Un **nouveau fichier** seulement pour un système nouveau : l'ajouter à `SCRIPTS` dans `index.html`, à sa place dans l'ordre, ici (une ligne), et le signaler.
- Institut des statistiques (23 décembre 2026, deux fichiers : `sim_institut.js` après `sim_epargne.js`, `ui_institut.js` après `ui_economy.js`) : personnel, relevé, mémoire des mois, pertes et accès au marché dans le premier ; toutes les pages de l'Économie qui lisent le relevé, et la page Fiscalité et douanes, dans le second ; la prévision (`goodOutlook(g).forecast`) reste dans `sim_market.js`.
- Filières (23 décembre 2026, deux fichiers : `sim_filieres.js` et `ui_filieres.js`, leur place est dans `SCRIPTS`) : chiffres d'une branche, production par an, personnel des ministères (`crew…`), paysans, forêt, indice des côtes et migration 93 dans le premier ; pages de l'Industrie, des Mines et de l'Agriculture dans le second.
- Participations de l’État (23 décembre 2026, deux fichiers : `sim_participations.js` après `sim_institut.js`, `ui_participations.js` à la suite des pages de l’Économie) : dividende et retrait, sociétés de district, restructuration, apurement des dettes, ouverture du capital, société mixte (`isMixed`, `stateBrings`, `voiceBlocks`), et les pièces du parapheur `holders`, `restr`, `restrReview`, `shares`, `exchangeRate`, `idleCash` dans le premier ; les pages de la Veille économique, du Secteur privé, de l’Alimentation et des Séries dans le second. La Bourse (institution, directions, caisse) reste dans `sim_bourse.js` et `ui_bourse.js`.
- Finances refaites (23 décembre 2026) : budgets votés, limites, rallonges, pauses et notes dans `sim_session.js` ; registre du Trésor et projection dans `sim_finance.js` ; comptes de l'épargne dans `sim_epargne.js` ; confiance et démissions dans `sim_government.js` ; pages dans `ui_finance.js` ; `migrateFinances2` (`sim_save.js`, version 90).
- Lot BV4-1 (partie en ligne, trois fichiers : `data_cloud.js` après `data_institutions_publiques.js`, `sim_cloud.js` après `sim_plan.js`, `ui_cloud.js` avant `ui_main.js`) : `CLOUD` ; `cloudWeeklyRow`, `cloudMonthlyRows` (registre), `cloudEvent`, `cloudWeek` (étape de `tick` après `recordStats`), `cloudFlush` (file d'envoi), `cloudGzip`/`cloudGunzip`, `cloudSaveOnline`, `cloudLoadOnline`, `cloudClickData` ; volet `openCloud`, `setupCloud` (appelé par `setupUi`) ; branchements : `state.gameUid` (`sim_state.js`), `migrateGameUidBV41` (`sim_save.js`, version 42), `recordChoice` (`sim_journal.js`), bouton `#online` (`index.html`).
- Qualifiés venus avec les entreprises de travaux (25 décembre 2026, `sim_btp.js`) : `guestsOf`, `btpMenCost`, `menWeek`, `menSay` ; étapes d'un marché : `tenderStep` (`ui_groupes.js`).
- Concession de la Société de distribution (25 décembre 2026, à la fin de `sim_maisons.js`) : `CONC`, `concOf`, `concCall`, `concSign`, `concWeek`, `concMonth`, `concEnd`, pièces `conc…` ; `concBoxHtml` (`ui_enterprises_trade.js`) ; `sndHaul`, `sndTop`, `sndCarry` (`sim_market.js`).
- Comptes du Trésor (25 décembre 2026, version 109, fichier `sim_tresor.js` après `sim_epargne.js`) : `TRES`, `tresWeek`, `tresShare`, `tresDay`, `tresTarget`, `tresMove`, `tresRescue`, `migrateTresor`, pièce `reserve` ; page `tresPageHtml` (`ui_finance.js`).
- Propositions de septembre (24 décembre 2026, fichier `sim_propos.js` après `sim_bilan.js`) : `propsQuestions`, `propsCutter`, `propsAdd`, `propProg`, `propsRows`, `propsReach`, `propsVote`, `propsLaunch`, pièce `props` ; page `propsHtml` (`ui_dialogs.js`).
- Bilans de septembre (24 décembre 2026, fichier `sim_bilan.js` après `sim_session.js`) : `bilanMeasure`, `bilanSnap`, `bilanFacts`, `bilanFigures`, `BILAN_MINS`, `bilanWrite`, pièce `bilans` ; pages `bilansHtml`, `bilansArchiveHtml` (`ui_dialogs.js`).
- Santé (24 décembre 2026, version 101, fichier `sim_sante.js` avant `sim_justice.js`) : malades par cause, paludisme, quinine, hôpitaux et services, découvertes, qui paie, pièces du parapheur ; pages `healthSummaryHtml`, `malariaHtml`, `quinineHtml`, `hospitalsHtml`, `dispensariesHtml`, `medStepsHtml`, `healthYearsHtml` (`ui_summaries.js`).
- Page d'une case (24 décembre 2026, version 100) : `renderCellView`, `caseMapSvg`, `caseTiles`, `caseLand` (`ui_dialogs.js`) ; `momentsMonth` (`sim_space.js`) ; `entCallOffers`, `entsRepay` (`sim_epargne.js`) ; `arrests`, `heldRoom` (`sim_justice.js`).
- Revue des écrans 101 à 143 (24 décembre 2026, version 99) : `epCallMonth`, `officeRepay`, `poolMonthClose` (`sim_epargne.js`) ; `defenseOffice`, `defenseName` (`sim_defense.js`) ; `justiceByDistrict`, `justicePast`, `jailDraft` (`sim_justice.js`) ; `freshName`, `namesTaken` (`sim_labor.js`) ; pages de la Justice, des réfugiés et de l'Instruction dans `ui_summaries.js` ; `civilServiceHtml` et l'épargne dans `ui_finance.js` ; `foundersHtml` (`ui_economy.js`) ; `councilPastHtml` (`ui_council.js`) ; `districtChains` (`ui_participations.js`).
- Calendriers et pactes (26 décembre 2026, version 20261480) : `pacts`, `pactBook`, `pactWants`, `pactSign`, `officeBuy` (`sim_participations.js`) ; `planDue`, `planPublic`, `calPlan`, `calWeek`, `mountDeal`, `jvBuild`, `gainShare` (`sim_programmes.js`) ; `calHtml`, `officeCalHtml`, `pactList`, `pactPageHtml` (`ui_economy.js`).
- Relevé du port (27 décembre 2026) : `tradeLog`, `tradeFor`, `tradeNote`, `quayNote`, `quayLogWeek` (`sim_logistics.js`, avant `unloadAt`) ; `tradeBoardHtml`, `quayBoardHtml` (`ui_contracts.js`, avant `shipsPageHtml`) ; `officeWaits`, `officeOpens` (`sim_programmes.js`).
- Transports, voies, districts, logement et participations (24 décembre 2026, version 98) : `roadLinks`, `roadCapYear`, `startRoadWork` (`sim_roads.js`) ; `tailOf`, `reachDays`, `buyAfterWeeks` (`sim_logistics.js`) ; `siteGlut` (`sim_bourse.js`) ; `landMost`, `migrateWages98` (`sim_labor.js`) ; `DISTRICT_PRIORITY`, `districtSetRate`, `botOffer`, `botRent`, `migrateDistrictsE` (`sim_districts.js`) ; `setParent`, `subsOf` (`sim_participations.js`) ; `officeFund`, `officeBuild` (`sim_programmes.js`) ; pages `transportSummaryHtml`, `portsPageHtml`, `shipsPageHtml`, `stocksPageHtml`, `ownMinistryHtml` (`ui_contracts.js`), `worksSummaryHtml`, `roadsPageHtml`, `watersHtml`, `corps…Html`, `campsPageHtml` (`ui_secretariats.js`), `districtsPageHtml`, `districtPageHtml` (`ui_districts.js`, institution `MINISTRIES.districts`), `interiorSummaryHtml`, `popGroupsHtml`, `demographyHtml` (`ui_summaries.js`), `housingStatsHtml`, `housingOfficeHtml` (`ui_economy.js`), `holdTreeHtml`, `stakesHtml` (`ui_participations.js`), `reforestHtml` (`ui_filieres.js`).
- Recherche par équipes, vue par district et comptes (24 décembre 2026, version 96) : `programCrew`, `teamCrew`, `leadFactor`, `recruitTeams`, `idleProgram`, `adoptBlock`, `migrateBooks` (`sim_research.js`) ; `substitutions` (`ui_economy.js`) ; `nextStepsHtml`, `researchBoardHtml`, `TECH_MOTIFS`, `TECH_ART` (`ui_directions_research.js`) ; `districtTrade`, `districtsTradeHtml`, `countryPricesHtml`, `merchantCardHtml`, `cashBookHtml`, `firmCardHtml` (`ui_enterprises_trade.js`) ; `specialOrderHtml` (`ui_contracts.js`) ; `txn`, `ledgerMark`, `BOOK` (`sim_enterprises.js`) ; `publicHere` (`sim_centrales.js`).
- Lot V4A-1a (bourse de district, trois fichiers : `data_bourse.js` après `data_cloud.js`, `sim_bourse.js` après `sim_enterprises.js`, `ui_bourse.js` après `ui_districts.js`) : `BOURSE`, `CONTRACT_STATUS` ; `siteOwn`, `useInput`, `inputStock`, `bourseWeek` (étape de `tick` après `unloadPort`), `bourseMatch`, `bourseSign`, `bourseShipSite`, `bourseArrive`, `migrateBourseV4A1a` (`sim_save.js`, version 52) ; page `bourseHtml` (Gouverneur › Institutions publiques, ligne « Bourse »).
- Lot V4E (chaque entrepôt a un propriétaire) : `whOwner`, `WH_OWNER_NAME`, `whOwnerText`, `whPrivate`, `assignWarehouseOwner`, `sndHasWarehouse`, `sndStockDepot`, `sndWarehouses` (`sim_logistics.js`, après `warehouses`), `portTransit` (`sim_logistics.js`, après `logistics`) ; `sellerDepots`, `sellerOnHand` (`sim_bourse.js`) ; `siteStorageT` (`sim_production.js`), `SITE_STORAGE_LEVEL` (`data_freight_logistique_commerce_prix.js`) ; `migrateWarehouseOwnersV4E` (`sim_save.js`, version 55) ; `capitalDepot` et la relocation dans `centralSite` (`sim_centrales.js`)
- Lot BV4-2 (alertes par cause, quart des places) : `materialWhere` (dates d'arrivée), `materialChain` et `supplyWhyText` (`sim_construction.js`, après `materialWhere`) ; `EVENT_GROUPS`, `capital`, `groupAlerts`, `blockedWorksAlerts` et `arrivalExpected` (`sim_alerts.js`, avant `computeAlerts`) ; `logistics` écrit `state.supplyWhy` (`sim_logistics.js`) ; plafond par type dans `allocatePlaces` (`sim_market.js`).
- Lot V4E-2 (la Société n'importe que le déficit, la réserve suit le spread, entrepôts de départ) : `SPREAD` (`data_bourse.js`) ; `spreadThreshold`, `spreadWeek`, `spreadProduced`, `spreadNote` (`sim_bourse.js`, `spreadWeek` en fin de `bourseWeek`) ; `sndForecastImports`, `sndDelayWeeks`, `sndImportRule` (`sim_enterprises.js`) ; `recordSndDelay` et le filtre des besoins (`state.lotWeek`, `noBuy`) dans `logistics` (`sim_logistics.js`) ; `state.merchProd`, `state.merchSnd` (`sim_market.js`) ; `reserveSellerBuy`, `reserveSell`, `reserveBuyWeek` (`sim_reserve.js`) ; `foundStartWarehouses`, `expWarehouses`, `expDepotFor`, `loadPoints`, `quayOf` (`sim_centrales.js`, appelée par `newGame` et la migration) ; `migrateImportsV4E2` (`sim_save.js`, version 56) ; fiche de la Société `sndSheetHtml` (`ui_enterprises_trade.js`) et page `reserveHtml` (`ui_reserve.js`).
- Lot BV4-4 (le parapheur du Gouverneur, deux fichiers : `sim_parapheur.js` après `sim_journal.js`, `ui_parapheur.js` après `ui_bureaux.js`) : `PARA`, `PARA_GENRES`, `parapheurState`, `paraNoteQ`, `paraList`, `paraToRead`, `parapheurQueue`, `parapheurCount`, `paraBuild` (la pièce : texte, proposition, parties prenantes, visualisation), `parapheurDecide` (appelle `decideDossier`, `decideLicense`, `acceptOffer` ou retire la recommandation, puis archive), `parapheurWeek` (étape de `tick` après `recommendationsWeek`), `PARA_IND`/`paraInd` (indicateurs relevés), `migrateParapheurBV44` ; côté interface `bannerHtml`, `renderParapheur` (appelé par `render`), `paraOpen`/`paraClose`/`paraNav`, `archivesHtml` ; branchements : `state.parapheur` (`sim_state.js`), `SAVE_VERSION` 43 (`sim_save.js`), cases `license`, `dossier-*`, `accept-offer`, `reject-offer`, `rec-done` et `para-*` de `onAction`, `#parapheur` et `#parapheurBtn` dans `index.html`.
- Lot BV4-5 (notes trimestrielles, concessions du 15, Mandat, bureau du Gouverneur) : `sim_parapheur.js` + `paraQuarterNotes`, `PARA_FIGS`, `PARA_WATCH`, `concessionDay`, `concessionsDue`, `parapheurDecideConcessions`, `parapheurRead`, `parapheurDay` (appelé par `advanceDay`, `sim_core.js`) ; `ui_parapheur.js` + `paraStopOn`, `paraExtraHtml` ; `ui_bureaux.js` : bureau du Gouverneur (`parapheurPageHtml`, alertes, Mandat `urgentMissionsHtml`, Journal officiel, Archives) ; `visibleDossiers` (`sim_government.js`) cache une concession avant son 15.
- Lot BV4-8 (le parapheur refait) : la pile et la feuille dans `ui_parapheur.js` (`paraPileHtml`, `paraSheetHtml`, `paraFolded`, `ui.paraFold`), les liasses dans `sim_parapheur.js` (`paraList`, `paraBuild`, `parapheurRead`), `issueRecommendation` (`sim_government.js`, une recommandation par sujet), `migrateRecsDedupBV48` (`sim_save.js`, version 48), la feuille de style `#parapheur` d'`index.html`.
- Lot R14a (prix, renouvellements, acheteurs) : `DOMESTIC_PRICE.coverLow/coverHigh` (`data_freight_logistique_commerce_prix.js`) ; `renewalAlarm`, `renewalBalanceHtml`, `offerCard` (`ui_summaries.js`) ; `netSurplus` (`sim_government.js`) ; `buyerSearchPlan`, `seekBuyers` (`ui_economy.js`), `seekBuyersHtml` (`ui_labor_goods.js`), action `seek-buyers` (`ui_actions.js`).
- Lot R3 (financement privé) : dans `sim_private.js`, `payProject`, `privateMonthlyPayment`, `protectedCash`, `queuePrivateFinance`, `processPrivateFinanceQueue` (étape de la semaine, après `firmsOverdraft`), `overpayPrivateLoan`, `fundPrivateProjectOverrun`, `settlePrivateExpansionFinance` (appelée par `completeProject`), `newFirm`, `firmsMonth`, puis les signaux (`exportPeakAhead`, `commercialStock`, `foodForecastSignal`, `marketUnmetMonthlyValue`, `privateSignals`), `privateTypes`, `privateInvest`, `startPrivateSite` ; `migrateFinanceR3` dans `sim_save.js` ; pages `privateHealthHtml` et `privateSignalsHtml` dans `ui_economy.js` (branchées dans `SECRETARIATS` et `SEC_FN`, `ui_secretariats.js`). Lot R1b : `orderWeeks` et `orderedLeadWeeks` dans `sim_trade.js` (à côté de `leadWeeks`), navires `status: 'order'` avancés par `advanceShips` (`sim_logistics.js`).
- Lot R4 (relations extérieures) : dans `sim_diplomacy.js`, `foreignMetrics`, `captureShare`, `countryImports`, `refreshMarkets`, `marketStudy`, `loanRoom` ; l'économie des pays est depuis le 25 décembre 2026 dans `sim_pays.js` (`WORLD`, `worldYear`, `worldStep`, `worldNow`, `landPrice`, `landPays`, `landOpen`).
- Produits laitiers (22 décembre 2026) : bien `dairy` et site `dairyWorks` (`data_production.js`) ; `milkForDairies`, `bourseSitesPaid` (`sim_bourse.js`) ; laiteries des pays dans `livestockOutput` (`sim_diplomacy.js`).
- Lot R5 (élevage, transformation) : `RANCH`, biens `cattle` `milk` `meat` `hides` `palmFruit` et sites `ranch` `slaughterhouse` `oilMill` dans `data_production.js` ; `cattleRoute`, `startHerdCost`, `orderStartHerd`, `receiveStartHerd` (cheptel de départ importé), `ranchNeedsCash`, `ranchBond`/`firmRate` (obligation de ranch, `sim_private.js`), `herdCounterHtml` (compteur du cheptel, `ui_directions_research.js`), `siteGood`, `goodsOfType`, `typesOf`, `siteOut`, `ranchCapacity`, le ranch en atelier à cheptel dans `produce`, les périssables (`spoilStart`, `spoilEnd`, `spoilMerchants`) dans `sim_production.js` ; viande et lait des ménages dans `households` (`sim_households.js`) ; `migrateLivestockR5` (version 29) dans `sim_save.js` .
- Lot R6 (démographie, formation, encadrement) : `DEMOGRAPHY` (`data_population.js`) ; `demographyMonth`, `ageChildren`, `killInGroup`, `spreadByPop`, `addFamily`, `removeDependents`, `kidsOf`, `migrateDemographyR6` (`sim_population.js`, appelé chaque mois depuis `payDividends`, `sim_enterprises.js`) ; `demographyHtml` (`ui_summaries.js`) ; `TRAINING` (`data_population.js`), `trainingMonth`, `trainingWeek`, `qVacancies`, `trainingSources` (`sim_labor.js` ; mensuel depuis `payDividends`, hebdomadaire dans `tick`, `sim_core.js`), `MINISTRY_OPEX.economy` (`data_institutions_publiques.js`, `opexNeed`), `empTrainingHtml` (`ui_labor_goods.js`) ; `FOREMAN`, `FACILITIES` sans Q (`data_production.js`), `supervisionFactor`, `foremanFactor`, `foremanCap`, `staffKeys` (`sim_production.js`), `foremenWanted`, `foremenMonth` (`sim_labor.js`, appelé depuis `sim_market.js` avec `staffAdjustMonth`), `migrateForemenR6` (`sim_save.js`, version 31) ; séries `actives`, `kids`, `birthsM`, `deathsM` (`recordStats`, `sim_finance.js`) ; migration version 30 (`sim_save.js`).
- Lot R2e (fermes et famine, contractuels Q) : `HEALTH.famineFoodShield` (`data_institutions_publiques.js`) ; `isFoodSite`, `famineFactorFor`, `healthFactorFor` (`sim_population.js`, utilisés par la production dans `sim_production.js`, qui garde aussi `ent.normalWk`, la production normale de la semaine) ; la branche famine de `staffAdjustMonth` (`sim_labor.js`) ; besoins cumulés par dépôt et par bien dans la boucle des cibles de `logistics` (`sim_logistics.js`) ; quota de Visiwani en Q : `visiwaniQuota`, `arrive`, `reuniteFamily` (`sim_population.js`), `IMMIGRATION.visiwani.qualPerYearMax`, carte des canaux (`ui_summaries.js`) ; migration `migrateFarmsR2e` (`sim_save.js`, version 28).
- Lot R2d (bon de commande et déploiement du corps) : dans `sim_construction.js`, `orderSingle`, `orderLines`, `orderSync`, `orderCap`, `planAt`, `orderTotals`, `launchOrder` (après `defaultSite`) et `corpsRecord` (relevé hebdomadaire, appelé en fin de `workSites`) ; `WORKS.historyWeeks` dans `data_institutions_publiques.js` ; `orderSheetHtml` dans `ui_sheets.js` (remplace la fiche d'un chantier en préparation, sauf la piste) ; `corpsStateOf` et `corpsDeployHtml` à la fin de `ui_secretariats.js` (page Travaux publics › Corps des ouvriers) ; actions `order-add`, `order-remove`, `launch` et choix de case (`pick.line`) dans `ui_actions.js`, quantité dans `ui_main.js`, cases retenues dessinées dans `ui_map.js`, ligne du journal des choix dans `describeAction` (`sim_journal.js`).
- Lot R7 (arbres de recherche) : `RESEARCH_SECTORS`, `RESEARCH_TREES`, `RESEARCH_LINKS`, `TECH_NEEDS` et les champs `tree` / `stage` des `TECHS` dans `data_research.js` ; la règle (`techsOfStage`, `stageDone`, `stageBefore`, `openLinks`, `techWaiting`, `techAvailable`) dans `sim_research.js` ; la frise (`techStamp`, `treeRowHtml`, `researchSectorHtml`, `directionResearchHtml`, `nextStepsHtml`) dans `ui_directions_research.js`, la carte en grand (`techCardHtml(k, true)`) dans `ui_catalog_projects.js`, l'onglet « Arbres » du ministère de la Recherche dans `ui_secretariats.js` (`SECRETARIATS.research`, `researchSector`) ; styles `.frise`, `.tech-stamp.st-*` dans `index.html`.
- Lot BV4-6 (les 18 arbres de recherche) : `TREE_BASE` et `addTech` (116 recherches nouvelles, effort et durée = base de l'arbre × facteur du palier) puis le remplissage des paliers de `RESEARCH_TREES` dans `data_research.js` ; `higherDoneTech` et `techDoneDay` (une recherche compte si un palier plus haut du même arbre l'est), `laborFactor`, les effets `labor`, `density`, `growth`, `feed`, `milk`, `meatHead`, `forestT`, `rotation` de `techEffects` et `techEffectText` dans `sim_research.js` ; `rawPosts`, `maxOf`, `landPostsN`, `ranchCapacity`, l'atelier et la forêt dans `sim_production.js` ; `forestRotation`, `haPerLogger`, `landCap0` dans `sim_space.js` ; lancement des programmes gardés au 1er janvier dans `launchAnnualPlan` (`sim_plan.js`).
- Lot BV4-7 (l'immigration par pays) : `IMMIGRATION.origin`, `wages`, `push`, `network`, `effort`, `refugees` (`data_population.js`) ; `originModel`, `originWeek`, `settle`, `arrive`, `postCell`, `passengerQuayCap`, `refugeesWeek` (`sim_population.js`) ; débarquement des passagers dans `unloadAt` (`sim_logistics.js`) ; projet `passengerQuay` (`data_projets.js`) ; page Intérieur › Immigration (`ui_summaries.js`).
- Lot R8 (administration, logement en briques, plafonds, réserve) : partie 1 : `ADMIN_CONSUMPTION` (`data_institutions_publiques.js`), `adminWeek` (`sim_finance.js`, avant `payAndCollect`, étape `adminWeek` de `tick`), ligne « Achats de l'administration » dans `opexLine` (`ui_bureaux.js`) ; partie 2 : `HOUSING.durable` (`data_population.js`), `urbanCell` et les places en briques dans `housingWeek` (`sim_households.js`, `state.placesDurable`), page Logement dans `housingHtml` (`ui_economy.js`) ; partie 3 : `RESEARCH_CAP`, `RESERVE_CAP` (`data_institutions_publiques.js`), `annualCapCfg` et suivantes, `annualCapsWeek` (`sim_finance.js`), plafond de la recherche dans `researchWeek` et `startProgram` (`sim_research.js`), `annualCapsHtml` et `capCardHtml` (`ui_finance.js`), `worksCapLink` (`ui_secretariats.js`), `migrateCapsR8` (`sim_save.js`, version 32) ; partie 4 (nouveaux fichiers `sim_reserve.js` et `ui_reserve.js`, après `sim_research.js` et `ui_economy.js` dans `SCRIPTS`) : `RESERVE` (`data_institutions_publiques.js`), l'agence et `RESERVE_GOODS`, `RESERVE_STORE_TYPES`, gabarits `reserveStore_*` (`data_projets.js`, rangés avec les entrepôts dans `data_construction.js`), règles de site et d'achèvement dans `siteError` et `completeProject` (`sim_construction.js`), `reserveReleaseWeek` et `reserveBuyWeek` (étapes de `tick`), déchargement des cargaisons de la réserve dans `unloadAt` (`sim_logistics.js`), dossier `reserveImport` (`sim_government.js`), alerte (`sim_alerts.js`), flux `reserveSales` (`payAndCollect`, `pendingNet`), page `reserveHtml` (Commerce › Réserve stratégique), `migrateReserveR8` (version 33).
- Lot R2g (navires et quais) : `ANCHORAGE` (`data_freight_logistique_commerce_prix.js`) ; `siteHold`, `freeStockLogi`, `freeStock` (`sim_logistics.js`, un chantier garde son matériau) ; `anchorageWeek`, `redirectShip`, `sendShip`, `portWaitWeeks`, `demurrageWeekly`, `payDemurrage` (`sim_logistics.js`, après `unloadPort`) ; `state.demurrage`, `migrateAnchorageR2g` (`sim_save.js`, version 37) ; `anchorWhy`, `anchorageCell`, `shipsHtml` (`ui_panels.js`), le tableau des ports (`ui_contracts.js`) et l'événement `data-redirect` (`ui_main.js`).
- Lot R2f (petits ordres, outils, charrettes au besoin) : ordre par tonnes dans `transportGoods`, attente par entrepôt (`waitCartWeeks`, `waitT`), `transportWeek` et `transportHtml` (`sim_logistics.js`), `NATIONAL_TRANSPORT.clearWeeks` (`data_institutions_publiques.js`), `state.snt.plan` ; outils : `toolTripWeeks`, `toolStockWeeks` et la cible d'outils de `stockTargets` (`sim_logistics.js`, plus de licence pour les outils dans `logistics`) ; `migrateCartsR2f` (`sim_save.js`, version 35).
- Lot R2c (commandes par lots des chantiers publics) : `projectLots`, `lotHeld`, `lotOpen`, `lotCovered` (`sim_logistics.js`, avant `stockTargets`), `LOGISTICS.lotValue` et `lotCoverWeeks`, `IMPORT.shipCapacityT` à 100 (`data_freight_logistique_commerce_prix.js`), `lotsHtml` (`ui_sheets.js`) (`sim_save.js`, version 36).
- Lot V4-L1 (ports par quais) : `QUAY` (`data_freight_logistique_commerce_prix.js`, remplace `PORT_LEVELS`), `portQuays`, `portWild` (quais sauvages, correction du 7 décembre), `quayLimit`, `quayShed`, `setQuays` (`sim_logistics.js`, avant `quayCapacity`), `buildQuay` (`sim_construction.js`), `expandPort(P, kind)` (`sim_production.js`), `migrateQuaysV4L1` et `migrateWildQuaysV4L1` (`sim_save.js`), projet `wildQuay` (`data_projets.js`), tableau des ports (`ui_contracts.js`).
- Lot V4-L1, suite (quais équipés, droits de port) : `QUAY_CATS`, `quayCatOf`, `PORT_FEES` (`data_freight_logistique_commerce_prix.js`), `quayCats`, `quayBonus`, `quayFeePerT`, `portHoldWeek` et `unloadAt` par catégories (`sim_logistics.js`), gabarit `quayGear` (`data_projets.js`), `gearQuay` (`sim_construction.js`), `equipPort` (`sim_production.js`), dockers par catégorie (`sim_labor.js`), cartes des ports (`ui_contracts.js`, action `equip-port` dans `ui_actions.js`), `migrateQuayCatsV4L1` (`sim_save.js`, version 60) ; dividende de la Société net de ses charges dans `payDividends` (`sim_enterprises.js`).
- Alerte « manque de capital » de la Société : `sndCapitalNeed`, `sndCapitalRecWeek` (`sim_government.js`, avant `issueRecommendation` ; étape de `tick` dans `sim_core.js`), `R.cashShort` dans `sndImportRule` et `snd.chargesRoll` dans `payDividends` (`sim_enterprises.js`), action `recapitalize` avec montant (`sim_journal.js`), `recapitalizeButton` (`ui_bureaux.js`).
- Lot V4-L2 (charrettes, coût réel et ration) : `CART_REAL` (`data_freight_logistique_commerce_prix.js`), `cartCosts`, `cartDayCost`, ration dans `transportWeek` (`sim_logistics.js`), `landCost` (`sim_trade.js`).
- Lot V4A-1b-chantiers refait (chaque chantier est son propre acheteur de la bourse ; les lots R2c disparaissent) : `chantierSiteOf`, `chantierSpecs`, `chantiersRelease` (`sim_centrales.js`), branche chantier de `centralCover` (paiement à l'arrivée par `payProject`), `chantierWant` (`sim_logistics.js`, avant `stockTargets`), consommation sur ce que le chantier possède et `chantierDemand` (`sim_construction.js`), `migrateChantiersAutonomesV4A1b` (`sim_save.js`), `lotsHtml` refait (`ui_sheets.js`), ligne « Chantiers » (`ui_bourse.js`). `buysAtMarket` et `privateWeeklyNeed` n'existent plus.
- Lot R10 (prix, marges et régulateurs) : partie 4 : `staffTargetUnits`, `workerPays`, `staffAdjustMonth` (`sim_labor.js`, remplacent `selfControlCut`), `siteMarginalCost`, `siteCostSummary` et la production au minimum dans `produce` (`sim_production.js`), `growthPaysBack` (`sim_market.js`), `entInvestStatus`, `privateInvest`, `MARGIN_IDLE`, `GROWTH` (`data_production.js`), `migratePricesR10` (`sim_save.js`, version 38) ; partie 3 : `variableUnitCost`, `recentUnitCost` (complet), `operatingUnitCost` (`sim_market.js`), `siteCapex`, `siteAmortWeek`, `siteRoomUnits`, `shipSiteOutput` (`sim_production.js`) ; partie 2 : `goodOutlook` (`sim_market.js`, remplace `producerCover` et `constructionCover`), lue par `staffAdjustMonth`, `sim_government.js`, `privateSignals`, `goodsBalance` ; partie 1 : `costSite` et `entCost` (`sim_market.js`), compte de chaque site `f.wk` dans `produce` (`sim_production.js`) rangé en `f.ucHist` par `producerCostsWeek` ; page `priceChainHtml` (`ui_economy.js`, branchée dans `SECRETARIATS` et `SEC_FN`) ; outil de relevé `outils/partie_jouee/releve.js`.
- Lot R2b (les commerçants achètent dans les entrepôts) : `merchantWarehouses`, `producerOffer`, `localSupply`, `servableGood` et `merchantBuyFromProducers` (`sim_market.js`), paramètre `whs` de `buyFromSeller` (`sim_households.js`), `supplySourcesHtml` (`ui_enterprises_trade.js`, page « Marché intérieur ») ; aucun changement de l'état sauvegardé (version 36).
- Lot BV4-10 (plus de port attitré, PIB des exportations) : `exportPorts`, `exportPort(g, qty)`, `loadFromPorts`, `exportPlan4`, `exportIntake` (`sim_logistics.js`, avant `exportSurplus`) ; `outputRoom` (`sim_market.js`) ; flux `exportGap` / `exportGapPub` de `sellExport`, lus par `gdpWeek` et `gdpViews` (`sim_finance.js`), `GDP_PARTS.exportGap` (`sim_roads.js`) ; PIB à prix de 1860 dans `gdpHtml` (`ui_finance.js`) ; `contractTrack` (`ui_contracts.js`) ; aucun changement de l'état sauvegardé.
- Ce que le lot R0 a déplacé pour l'ordre au chargement : la boucle des tampons des sites primaires (`SITE_BUFFER`) est dans `data_projets.js` juste après `PROJECTS` ; `BUREAU_VIEWS` et `BUREAU_REFORMS` sont dans `ui_summaries.js` juste après `worksSummary`.
- Les fichiers d'une même famille se suivent dans cet ordre : données, puis simulation, puis interface.

**Hors du jeu** : `outils/partie_jouee/` (lot T) : partie jouée à la manière de l'auteur sur 3 ans, vérifiée à chaque étape, avec un compte rendu HTML (`lancer.py` copie le jeu et le sert, `moteur.js`, `scenario.js`, `compte_rendu.js` ; lire son `LISEZMOI.txt`). Le jeu ne le charge jamais.

## Données (`data_*.js`, valeurs et définitions)

| Fichier | Lignes | Contenu |
|---|---|---|
| `data_core.js` | 24 | données de base : constantes de temps (semaines, marche) et départ de 1860 (date, stock de départ). |
| `data_population.js` | 155 | données de la population : salaires, ménages, groupes (Fondateurs, contractuels, migrants), corps des ouvriers, mécontentement, immigration, logement, qualifications et camps. |
| `data_production.js` | 213 | données de production : biens (GOODS), entreprises publiques, secteur privé, friches, agrandissements, effectifs, demande de la construction, comptes annuels, répartition du dividende, sites et tampons. |
| `data_diplomatie_exterieur.js` | 154 | données de l'extérieur : marchés et pays voisins, demande extérieure, transit, missions, prêteurs, prêts, accords commerciaux, renouvellements et négociation. |
| `data_freight_logistique_commerce_prix.js` | 192 | données de logistique et de commerce : charrettes et entrepôts, routes et fret, douane, exportations, commerçants, prix intérieurs, Société nationale de distribution, importations et ports. |
| `data_projets.js` | 323 | données des projets : concessions, catégories, gabarits de chantiers (PROJECTS), résidence, bourgs. |
| `data_construction.js` | 68 | données de construction : réglages des bâtiments par nature (BUILDING), calculés une fois au chargement. |
| `data_carte_espace.js` | 89 | données de la carte et de l'espace : surfaces utiles, carte et terrains, forêts, palmeraies, gisements, vitesses du jeu et calques. |
| `data_research.js` | 310 | données de la recherche : étapes, réglages, améliorations (TECHS) et arbres de recherche (lot R7). |
| `data_cloud.js` | 18 | partie en ligne (lot BV4-1) : adresse et clé publique de la base, cadences des envois, clés du navigateur. |
| `data_bourse.js` | 24 | bourse de district (lot V4A-1a) : réglages `BOURSE` (commission, durée de vie, plafond de livraison), états d'un contrat, gabarits d'une annonce et d'une bourse. |
| `data_groupes.js` | 37 | patrons et groupes privés : ambitions, façons de gérer, parts, Épargne populaire, fonds, étrangers, procès (`PATRONS`). |
| `data_institutions_publiques.js` | 638 | données de l'État : plafond des Travaux publics, pêche, secteurs du PIB, alertes, impôts, recommandations, licences, politique commerciale, santé, chefs d'entreprise, transport, fondation, ministères, dette, audit et objectifs annuels ; `MINISTRIES`, les directions et les pages de chaque ministère (lot R11). |

## Simulation (`sim_*.js`)

| Fichier | Lignes | Contenu |
|---|---|---|
| `sim_core.js` | 160 | noyau de la simulation : outils (arrondis, formats, cases, aléa), objet d'état, avance du jour et tick hebdomadaire. |
| `sim_map.js` | 241 | carte : génération, altitudes, gisements, temps de trajet à pied et en charrette, chemins (Dijkstra). |
| `sim_state.js` | 116 | nouvelle partie : construction de l'état de départ (newGame). |
| `sim_save.js` | 191 | sauvegarde : migrations des parties antérieures, clé et version de sauvegarde, application d'un état chargé. |
| `sim_logistics.js` | 700 | logistique : ports, quais, entrepôts, transport à terre, charrettes, navires, flux automatiques, ventes sous accord commercial et Société nationale de transport. |
| `sim_trade.js` | 262 | commerce extérieur : importations, routes, fret et prix, douane, accords, politique commerciale par famille, licences. |
| `sim_diplomacy.js` | 927 | diplomatie : missions commerciales, contrats entre États, négociation, prêts et pays voisins (demande extérieure, transit). |
| `sim_finance.js` | 896 | finances : couverture et population, flux de monnaie, plafond des Travaux publics, chantiers suspendus, robinet des entreprises publiques, dette, impôts, solde et audit de la monnaie. |
| `sim_labor.js` | 249 | travail : budget de fonctionnement des ministères (OPEX), corps des ouvriers, marché du travail, ajustement des effectifs. |
| `sim_defense.js` | 490 | Défense (lots R13a et R13b) : `coverBases`, `defenseNeeds` (besoins calculés chaque semaine), `defenseWeek` (plafond, rangs, recrutement), `defenseAssign` (agents en poste), `initDefense`, effets (`defenseCover`, `forestRuleHeld`, `customsKept`), dossier du plafond, ligne du plan annuel. Lot R13b : postes frontière dans les besoins, `defenseAssign` (suivi `post`/`march`/`free`, marche à pied), commandants (`commanderOf`, `defenseFactor`), camps (`defenseCampsWeek`), parapheur (`DOC_GENRES`, `defenseDocsWeek`, `defenseDocQueue`, `defenseDocDecide`), `defenseCapRefuse`. |
| `sim_government.js` | 679 | gouvernement : postes pourvus, fondation des ministères, ministres, sièges, portefeuilles, recommandations, dossiers. |
| `sim_construction.js` | 911 | construction : file des chantiers des Travaux publics, camps, lancement, avancement, ouvriers et matériaux des chantiers. |
| `accueil.html`, `images/` | 150 | la page d’accueil, seule dans son fichier (style et script compris) ; captures tirées d’une partie automatique. `index.html#parties` ouvre les parties sauvegardées ; `vercel.json` envoie l’adresse principale vers cette page |
| `sim_roads.js` | 204 | pistes et routes : tracé, segments d'une journée, camps mobiles, fronts de chantier. |
| `sim_population.js` | 650 | population : santé, fièvres, naissances et décès, immigration par pays (candidats, part captée, chemin, passagers, quai des voyageurs, réfugiés), où vivent les gens. |
| `sim_households.js` | 394 | ménages : revenus, panier, épargne, indépendants, répartition des actifs, logement et places. |
| `sim_niveau.js` | 148 | niveau de vie : panier à étages, coût d'un niveau, sortes de familles, qui travaille, indice des prix, relevé pour les pages. |
| `sim_market.js` | 896 | marchés : ventes par produit, Société nationale de distribution, entreprises publiques (trésorerie, invendus), commerçants, panier et salaires, prix intérieurs, demande projetée des matériaux de construction. |
| `sim_districts.js` | 891 | districts : territoire coupé au fleuve (rives, `districtTerritory`), caisse et relevés mensuels, impôt du district, extensions de marché bâties par le district, étape `districtsWeek` (lot A1) ; budget de septembre, vote de la dotation, douzièmes, emprunt (`districtLoansWeek`), réserve et arriéré, bilan de janvier (lot A2) ; alertes, migrations 44 et 46 ; services du district (lot B) : `districtServiceNeeds` (où bâtir), `districtBuildServices`, `districtOpenOffice`, `districtServicesMonth` (personnel, salaires, savon, fermeture), `districtOfficeFactor`, `registeredCells`, migration 47 ; bourgs du district et services de l'État reçus (lot BV4-11) : `districtTownMonth`, `districtFullCells`, `districtAskGrant`, `decideDistrictGrant`, `districtTakeStateServices`, `stateOffice`, migration 49 ; cadastre du district et impôt foncier (lot C) : `districtsLandTax` (appelé par `housingWeek`), `districtCadastreHost`, `districtRegisterMonth`, `districtLand12`, migration 50 ; voies du district (lot D) : `districtRoadsMonth` (entretien payé avant les services), `districtBuildRoad`, `districtRoadTarget`, `roadComponent`, `districtRoadCost`, migration 51. |
| `sim_production.js` | 376 | production locale : sites en régie, ateliers et intrants, tampons, forêts, emprises, production hebdomadaire. |
| `sim_enterprises.js` | 744 | entreprises publiques : comptes, dividendes, investissement et expansion, répartition annuelle, rapports et comptes annuels, journal de caisse. |
| `sim_bourse.js` | 370 | bourse de district (lot V4A-1a) : stock par établissement (`siteOwn`, `useInput`, `inputStock`), annonces d'offre et de demande, appariement, contrats, livraison et paiement à l'arrivée, avances du Trésor, migration 52 ; étape `bourseWeek`. |
| `sim_centrales.js` | 245 | centrales de la bourse (lot V4A-1c) et centrales d’achat de ville (lot V4-CV : `villeSpecs`, `villeOrder`, `villeSupply`) : centrale d’achat public et centrale d’export (sites à numéro négatif, caisses, demandes, livraisons, ventes à l’export, dividende), migration 53. |
| `sim_private.js` | 354 | secteur privé : investisseurs, chantiers privés, sociétés, faillites et friches. |
| `sim_reserve.js` | 150 | réserve stratégique nationale (lot R8) : stock à part, achats au marché, déblocage en cas de rupture ou de famine, pertes de stockage. |
| `sim_research.js` | 397 | recherche : améliorations, programmes, équipes, rythmes, essais, adoption par les sites. |
| `sim_prospection.js` | 233 | prospection par région (missions, équipes, études), gisements (réserve, niveaux) et concessions des mines. |
| `sim_space.js` | 138 | espace : surface utile, emprise des bâtiments, forêt, côte et poisson, palmeraies, places des indépendants. |
| `sim_alerts.js` | 215 | alertes du Gouverneur : événements, alertes de la semaine et conditions (marché, logement, stocks). |
| `sim_journal.js` | 177 | journal des choix : audit et équilibrage, relevés, bilans annuels, export CSV. |
| `sim_affaires.js` | 580 | affaires du parapheur : situations, leviers, moteur de textes, point mensuel des chantiers, ce qu'il faut savoir du mois, rapports de septembre et correctif de janvier |
| `sim_parapheur.js` | 420 | parapheur du Gouverneur (lots BV4-4, BV4-5 et BV4-8) : pièces (dossiers, licences, offres, recommandations, concessions du mois, liasse des notes du trimestre), file, décisions, archives et relevés à 3 et 12 mois, positions des parties prenantes, jour du parapheur (1er du trimestre, 15 et 22). |
| `sim_epargne.js` | 145 | épargne commune : réserve de sécurité, part de l'État, levées, porteurs des obligations, pièces des levées (après `sim_affaires.js`) |
| `sim_justice.js` | 479 | justice (deux niveaux de tribunal), inspection générale (corruption) et inspection du travail par district : tribunaux et préfet, affaires et délai, crimes, prison, procès contre l'État, litiges, leurs pièces au parapheur (après `sim_affaires.js`) |
| `sim_refugies.js` | 262 | réfugiés d'Aarin : office des étrangers et guichets, camps, terres, travail au noir, troupeaux, aide de la Commission, pièces du parapheur. |
| `sim_maisons.js` | 327 | maisons de commerce étrangères : prix, installation et départ, offres et achats à la bourse, commandes chez elles, chargement sur le quai, canal discret, pièces du parapheur. |
| `sim_ordre.js` | 230 | ordre public et armée de terre : faits du mois et affaires, priorité de la police, brigades de gendarmerie, troubles, pillages à la frontière ; noyau, loi, appelés, réservistes, mobilisation, fusils, camps de garnison et réserve militaire ; pièces du parapheur. |
| `ui_ordre.js` | 125 | pages Police (pays et district), Armée de terre, Camps et réserves, Frontière, État des forces, et une page par corps de la Défense. |
| `sim_postes.js` | 210 | nos postes à l'étranger (comptoir, ambassade, services, délégué, lettre), les principautés miji, l'intérêt et le rapport de force, les comptoirs étrangers chez nous. |
| `sim_pays.js` | 162 | la vie des six pays voisins : un pas par an, familles, production, prix, travail, nos échanges, le monde témoin sans nous ; ce que le jeu en lit (prix d'import et d'achat) |
| `sim_services.js` | 81 | les services de la ville : trois gammes, clients, fournitures, qui s'installe et qui part, sous-emploi |
| `sim_ecole.js` | 239 | école : classes par âge, lycée (Q), établissement spécialisé (T), études à l'étranger (D), liste des T et des D, pièces du parapheur. |
| `sim_commission.js` | 305 | Commission de tutelle : cinq axes, calendrier des treize demandes (`MANDATE` : `mandateParts`, `mandateStep`, `mandateNow`, `mandateLate`, `mandateWeek`, `mandateLevers`, `migrateMandate`), autres demandes, rapport de novembre, avis de décembre et dotation, loi exigée, pièces du parapheur. |
| `sim_council.js` | 498 | conseil local : sièges, opinions, lois, ordonnances et décrets, sessions, démarches, promesses, pièces du conseil au parapheur |
| `sim_cloud.js` | 391 | partie en ligne (lot BV4-1) : lignes du registre (hebdomadaires, mensuelles), file d'envoi, connexion, sauvegardes compressées, clics. |
| `sim_plan.js` | 831 | objectifs annuels : objectifs, marche à suivre, programme, ouverture et validation de l'écran d'octobre, budget, bilan et exceptions. |
| `sim_quinquennat.js` | 170 | missions de cinq ans (`FIVE_MISSIONS`, `fiveMission`, `fiveSecretary`), force de bâtir (`fiveForce`, `fiveRun`, `fiveAhead`), chantiers retenus par un secrétaire (`fiveSweep`, `fiveOver`), suivi par bâtiment (`fiveGroups`), pièces `fiveStart` et `fiveHold` ; pages `fiveHtml`, `fiveWorksHtml` et `fiveOrderHtml` dans `ui_bureaux.js`. Après `sim_commission.js`. |
| `sim_agences.js` | 90 | les sept agences de l'État (`HOUSES_STATE`, `AGENCY_NEW`, `bodyOpen`, `houseCreate`, `houseView`), la caisse qui paie un chantier (`workEnv`, `workEnvs`, `worksRoomAll`), le partage du vote (`voteSplit`), pièce `houseNew` ; pages `bodiesHtml` et `bodyHtml` dans `ui_economy.js`. Après `sim_quinquennat.js`. |
| `sim_session.js` | 188 | session budgétaire : demandes, avis des Finances, arbitrage, quatre secrétaires et leurs secrétariats, conseil, budget voté et reconduit (après `sim_affaires.js`) |
| `sim_programmes.js` | 590 | grands programmes : agences et leur caisse, déclencheurs, ouvrages, montage, ensembles par région, office du logement et son programme annuel (`officeYear`, `planDraft`, `lotOpen`), maisons du bois à la brique, notes de prospection (après `sim_session.js`) |
| `sim_financeurs.js` | 75 | simulation : assureurs et fonds de retraite étrangers (27 décembre 2026) : arrivée, budget de l'année, placements (rachat à crédit, bons privés, 5 % d'un géant) ; le tour de table de l'Office est dans `sim_programmes.js`. |
| `sim_chaines.js` | 190 | programmes en chaîne : maillons, besoins annoncés, goulot, recherche et envoyé de l’agence, contrats de remplissage, société finale |
| `sim_locales.js` | 380 | entreprises de travaux nées au pays : naissance, petits chantiers, sous-traitance, approvisionnement, fermeture ; puis l’Office de construction (`officeFound` à `migrateOffice`) |
| `sim_fleuve.js` | 270 | le fleuve : bateliers publics et privés, prix, chalands, autorités des ports fluviaux ; les canaux, la lagune, l’agence permanente (travaux, péages, dragage), pièces `wayFound` et `wayWork`, page Agence du fleuve. Chargé après `sim_eaux.js` |
| `sim_btp.js` | 810 | entreprises de travaux : qui passe par un appel d’offres, lots, offres, consortiums, registre, argent bloqué, entreprises du continent et leur installation (`engInstall`), goûts et lignes directes, importations des chantiers, indice de capacité et règles d’attribution, bons, obligations, capital, sociétés communes de matériaux, entrepôts de chantier, cellules, techniciens prêtés (après `sim_programmes.js`) |
| `sim_groupes.js` | 587 | patrons, parts, caisse commune, rachats, fermetures, Épargne populaire investisseur, obligations, étrangers, fonds et repreneurs, procès entre privés (après `sim_btp.js`) |
| `sim_incitations.js` | 190 | filières (maillons et manques), incitations par métier, lots en concession et leur cahier des charges, pièces `blocSign` et `blocLate` (après `sim_groupes.js`) ; pages dans `ui_filieres.js` |
| `sim_eaux.js` | 135 | compagnies des eaux : réseau possible, société commune, chantiers, prix plafonné, entretien, partage, pièce `waterJv`, sa partie de la page Eaux |
| `ui_groupes.js` | 40 | page des marchés publics, bloc « Marché » d’un chantier, et les groupes privés (après `ui_participations.js`) |
| `data_programmes.js` | 48 | seuils et tailles des programmes, chantiers d'agence (conduites, maisons, plantation) (après `data_institutions_publiques.js`) |

## Interface (`ui_*.js`)

| Fichier | Lignes | Contenu |
|---|---|---|
| `ui_clock_view.js` | 97 | interface : horloge (vitesses, boucle d'images), canevas, zoom, calques, état de la vue. |
| `ui_dialogs.js` | 348 | interface : dialogues (district, fondation), écran des objectifs annuels, comptes annuels, vue d'une case en grand. |
| `ui_map.js` | 496 | interface : dessin de la carte (fond en cache, repères, camps, navires). |
| `ui_panels.js` | 371 | interface : bandeau du haut, infobulle de survol, gabarits HTML, panneau de la case, volet du bas. |
| `ui_directions_research.js` | 256 | interface : pages de direction, bancs de poisson, recherche (timbres, programmes, frises des arbres), thèmes de séries. |
| `ui_secretariats.js` | 393 | interface : secrétariats (`SECRETARIATS` = `MINISTRIES`), contenu de leurs parties (SEC_FN), cache de vues. |
| `ui_districts.js` | 110 | interface : les Districts, une institution (une direction par district, cinq pages), vote de leur dotation (`planDistrictsHtml`), dotation de premier établissement du nommage. |
| `ui_bureaux.js` | 450 | interface : bureaux et ministères, Conseil, dossiers, recommandations, alertes, bureau du Gouverneur (Parapheur, Alertes, Mandat, Journal officiel, Archives), rapports annuels. |
| `ui_council.js` | 167 | interface : Conseil local (hémicycle), Session, Lois, Personnalités ; boutons `council-*` (`councilAction`) |
| `ui_parapheur.js` | 297 | interface : parapheur du Gouverneur (écran plein : la pile à gauche, la pièce en feuille), bannière du mécontentement et de la loyauté, page Archives (décisions prises). |
| `ui_prospection.js` | 73 | interface : page et carte de la prospection, lien d'une case, et prix intérieurs. |
| `ui_finance.js` | 451 | interface : Finances (synthèse, plafonds, défaut du Trésor, ventes, audit, PIB, balance des paiements, projections). |
| `ui_reserve.js` | 45 | interface : Commerce › Réserve stratégique (lot R8). |
| `ui_economy.js` | 293 | interface : Économie (structure des coûts, logement, commission, synthèses de l'industrie, des mines et de l'économie). |
| `ui_enterprises_trade.js` | 356 | interface : fiches d'entreprises, pays et marchés, commerçants, veille économique, entrepôts, politique commerciale, vocations. |
| `ui_contracts.js` | 241 | interface : contrats entre États (liste et fiches), suivi, synthèses des transports et du commerce. |
| `ui_labor_goods.js` | 303 | interface : listes de projets, marché du travail, emploi (4 vues), demande de la construction, bilan par bien. |
| `ui_summaries.js` | 299 | interface : synthèses de l'Intérieur, des Relations extérieures (offres, canaux) et des Chantiers. |
| `ui_exterieur.js` | 65 | interface des Relations extérieures : nos postes, un poste, la fiche d'un pays, ceux qui s'installent chez nous. |
| `ui_catalog_projects.js` | 284 | interface : cartes de catalogue, spécifications de bâtiments, vue Chantiers, projets privés, journal. |
| `ui_construire.js` | 120 | interface : la vue « Lancer un projet » (27 décembre 2026) : carte et projets ensemble, état d'une case pour un bâtiment (service rendu, nature, amont, aval), nombre et accès. |
| `ui_sheets.js` | 238 | interface : fiche d'une piste (tracé, segments) et fiche de suivi d'un projet. |
| `ui_cloud.js` | 161 | fenêtre « Parties » (`openSaves`) : sauvegardes d'ici (IndexedDB) et en ligne dans une seule liste, sauvegarde de chaque trimestre (`quarterSave`), connexion par lien e-mail. |
| `ui_bourse.js` | 38 | interface : page « Bourse » (offre, demande, contrats et couloir des prix par produit, par district). |
| `ui_actions.js` | 206 | interface : actions du joueur (sélection sur la carte, ouverture d'un bureau, onAction, clic sur la carte). |
| `ui_main.js` | 368 | interface : mise en place (écouteurs, raccourcis clavier) et séquence de démarrage. |

## Détail par fichier

Pour chacun : ses titres de section (les commentaires `// ===== … =====`) et ses principales déclarations, dans l'ordre du fichier.

### `data_core.js` (24 lignes)

Sections : Étalon et temps ; Départ (1860).

Déclarations : `WEEKS_PER_MONTH`, `WEEKS_PER_YEAR`, `WALK_KM_PER_DAY`, `START`, `START_STOCK`, `TECH_IDLE_WEEKS`.

### `data_population.js` (155 lignes)

Sections : Ménages et commerçants (agrégés) ; Population en groupes et marché du travail (jalon 8) ; Immigration par pays (lot BV4-7) : candidats, salaires, part captée, chemin, quai des voyageurs, réfugiés.

Déclarations : `WAGES`, `HOUSEHOLDS`, `DEMOGRAPHY`, `GROUP_DEFS`, `START_GROUPS`, `CORPS_START`, `DISCONTENT`, `IMMIGRATION`, `HOUSING`, `QUALIFICATIONS`, `CAMP`, `GROUPS`.

### `data_production.js` (213 lignes)

Sections : Marchandises et importations ; Exploitations en régie (production locale) ; Secteur privé (investisseurs).

Déclarations : `GOODS`, `ENTERPRISES`, `PRIVATE`, `FRICHE`, `EXPAND`, `WAREHOUSE_EXPAND`, `STAFFING`, `ENTERPRISE`, `CONSTRUCTION_DEMAND`, `ACCOUNTING`, `ANNUAL_PAYOUT`, `FACILITIES`, `SITE_BUFFER`, `ENT_CAP`, … (15 au total).

### `data_diplomatie_exterieur.js` (154 lignes)

Sections : Missions commerciales (jalon 9) ; Pays voisins et marchés extérieurs (v2 finale, lot 8).

Déclarations : `MARKETS`, `COUNTRIES`, `DEMAND`, `TRANSIT`, `MARKET_STUDY`, `MISSIONS`, `LENDERS`, `LOANS`, `VISITS`, `AGREEMENTS`, `RENEWAL`, `NEGOTIATION`, `DIPLOMACY`.

### `data_freight_logistique_commerce_prix.js` (192 lignes)

Sections : Logistique automatique (façon Victoria 3) ; Commerce extérieur (jalon 7) ; Société nationale de distribution (entreprise publique).

Déclarations : `LOGISTICS`, `PORT_RESERVES`, `ROUTES`, `LAND`, `TRADE_TAX`, `EXPORT`, `TRADERS`, `MERCHANTS`, `DOMESTIC_PRICE`, `MARKET`, `START_MARKET`, `DISTRIBUTION`, `IMPORT`, `PORT`, … (27 au total).

### `data_projets.js` (323 lignes)

Sections : Gabarits de projets.

Déclarations : `CONCESSION`, `PROJECT_CATS`, `PROJECTS`, `RESIDENCE`, `TOWN`, `ETA_MAX_WEEKS`, `ADVANCE`.

### `data_construction.js` (68 lignes)

Déclarations : `BUILDING`.

### `data_carte_espace.js` (89 lignes)

Sections : Espace (v2 finale, lot 4) ; Carte ; Interface.

Déclarations : `SPACE`, `MAP`, `TERRAINS`, `FOREST_SPEED`, `FOREST_THRESHOLD`, `PALMS`, `DEPOSITS`, `BASE_DAYS_PER_SECOND`, `SPEEDS`, `LAYERS`.

### `data_research.js` (310 lignes)

Sections : Recherche, première tranche (phase 5) ; Arbres de recherche (lot R7).

Déclarations : `RESEARCH_STAGES`, `RESEARCH`, `TECHS`, `RESEARCH_SECTORS`, `RESEARCH_TREES`, `RESEARCH_LINKS`, `TECH_NEEDS`.

### `data_institutions_publiques.js` (638 lignes)

Sections : Santé (phase 6) ; Chefs d'entreprise (phase 6) : des données, sans comportement politique pour l'instant ; Société nationale de transport (phase 6) ; Fondation de l'État (v3, lot 1) ; Pistes ; Budget de fonctionnement des ministères (OPEX) ; Dette locale ; Audit de la monnaie (Finances) ; Loyauté des ministères et mécontentement ; Objectifs annuels (gouvernement, lot 2 de la consigne v3).

Déclarations : `WORKS`, `FISHING`, `SITE_SECTOR`, `SECTOR_NAMES`, `GDP_PRODUCT_TYPES`, `ALERTS`, `TAX`, `RECOMMENDATIONS`, `LICENSE`, `TRADE_FAMILIES`, `TRADE_POLICY`, `QUAY_SHEDS`, `DEMOLITION`, … (48 au total).

### `sim_core.js` (160 lignes)

Sections : Outils ; État ; Boucle hebdomadaire.

Déclarations : `S`, `idx`, `inMap`, `clamp`, `NUM_FR`, `fmt`, `esc`, `fmtP`, `fmtSigned`, `cellName`, `cellAt`, `isLandCell`, `makeRng`, `makeNoise`, … (28 au total).

### `sim_map.js` (241 lignes)

Sections : Génération de la carte.

Déclarations : `generateMap`, `cellHash`, `depositSizeOf`, `altitudeOf`, `findLanding`, `travel`, `cartTravel`, `cartLoadCache`, `surfaceOf`, `cartLoad`, `cartPath`, `heapNodes`, `dijkstra`, `afterMapChange`, … (18 au total).

### `sim_state.js` (116 lignes)

Déclarations : `newGame`.

### `sim_save.js` (191 lignes)

Sections : Sauvegarde.

Déclarations : `migrateFounding`, `RETIRED_CHOICES`, `migrateFishing`, `migrateFoundingChoices`, `migrateTechKeys`, `migrateIndustryMines`, `SAVE_KEY`, `SAVE_VERSION`, `toast`, `stripMarkup`, `applyState`, `convertFoodUnits`.

Lot R2 : `migrateCommerceR2` (une fois, `state.commerceR2`, version 25).

### `sim_logistics.js` (700 lignes)

Sections : Transport à terre ; Logistique automatique ; Ventes sous accord commercial ; Société nationale de transport (phase 6).

Déclarations : `findAnchorage`, `idIndexes`, `byId`, `depotById`, `portDepot`, `allPorts`, `portOf`, `isPortDepot`, `portLevel`, `quayCapacity`, `nearestPort`, `vocationOf`, `portAt`, `exportsGood`, … (62 au total).

### `sim_trade.js` (262 lignes)

Sections : Importations ; Routes, fret et prix ; Licences d'importation (contrôle des changes).

Déclarations : `customsRate`, `sellsAt`, `activeAgreements`, `agreementLine`, `agreementCut`, `familyOf`, `famPolicy`, `policyOf`, `regimeOf`, `customsGood`, `famUsed`, `capLeft`, `policyCount`, `famImports`, … (42 au total).

### `sim_diplomacy.js` (927 lignes)

Sections : Missions commerciales (jalon 9) ; Contrats entre États (phase 4) : un cadre unique ; Négociation (phase 4) ; Pays voisins, demande extérieure et transit (v2 finale, lot 8).

Déclarations : `freeDiplomats`, `between`, `launchMission`, `contractMonths`, `renewalDue`, `supplierRegularity`, `renewalDelegations`, `progressMissions`, `makeOffers`, `mandateText`, `negotiate`, `agreementOffer`, `agreementText`, `loanOffers`, … (69 au total).

### `sim_finance.js` (896 lignes)

Sections : Chantiers suspendus faute de fonds (correctifs avant la v3, lot 2) ; Plafond annuel de dépense des Travaux publics (correctifs avant la v3, lot 3) ; Robinet annuel des entreprises publiques (Finances), sur le modèle du plafond des Travaux publics ; Audit de la monnaie.

Déclarations : `officeReach`, `capacityFactor`, `capacityReach`, `officeWorks`, `computeCoverage`, `totalPopulation`, `gameDate`, `coverageShare`, `currentEndowment`, `flow`, `toHH`, `gflow`, `opexConsumed`, `corpsWage`, `worksProd`, `worksStaffNeed`, … (90 au total).

### `sim_labor.js` (249 lignes)

Sections : Budget de fonctionnement (OPEX) ; Marché du travail (jalon 8) ; Le marché du travail : le salaire de chaque entreprise ; Ajustement des effectifs (patch 2, lot 6).

Déclarations : `budgetShare`, `funded`, `bureauName`, `theMinistry`, `QS`, `groupActives`, `groupPop`, `laborPool`, `immigrationOpen`, `adminPosts`, `adminVacant`, `availableLabor`, `corpsHired`, `corpsSize`, … (50 au total).

### `sim_government.js` (679 lignes)

Sections : Fondation de l'État (v3, lot 1) ; Recommandations des ministres ; Dossiers des ministères.

Déclarations : `updateLabor`, `staffed`, `hqType`, `hqBuilt`, `founded`, `ministryActive`, `ministerOf`, `ministerFactor`, `makeshiftOf`, `deskCapacity`, `portfoliosOf`, `overload`, `hqFactor`, … (65 au total).

### `sim_construction.js` (911 lignes)

Sections : File des chantiers des Travaux publics (maître d'œuvre) ; Chantiers.

Déclarations : `publicWork`, `prioOf`, `worksOrder`, `crewSize`, `worksSlots`, `startQueued`, `moveInQueue`, `opexNeed`, `roadKm`, `roadUpkeep`, `roadsWeek`, `contractPremiumMonth`, `keptCamps`, `projectById`, `projectAt`, … (46 au total).

### `sim_roads.js` (204 lignes)

Sections : Pistes.

Déclarations : `stepKm`, `isMountain`, `roadCross`, `shortestPath`, `roadPoints`, `defaultRoadEnd`, `planRoad`, `segmentSpec`, `launchRoad`, `moveFront`, `finishSegment`, `updateRoad`, `GDP_PARTS`, … (15 au total).

### `sim_population.js` (650 lignes)

Sections : Santé (phase 6) ; Démographie (lot R6) ; Chefs d'entreprise (phase 6) ; Immigration par pays (lot BV4-7) ; Où vivent les gens (Spin V3, lot 1).

Déclarations : `healthFactorAt`, `removeFromGroups`, `removePeopleAt`, `healthCoverage`, `feverPlaces`, `healthMonth`, `healthSummary`, `ETHNICITIES`, `vacancies`, `immigPolicy`, `ensureChannels`, `originModel`, `pathBlock`, `postCell`, `passengerQuayCap`, `settle`, `originWeek`, `refugeesWeek`, `sendPassengers`, `IMMIGRATION_SHIP`, `arrive`, `removePeople`, … (23 au total).

### `sim_households.js` (394 lignes)

Sections : Ménages et commerçants (agrégés) ; Logement (phase 3).

Déclarations : `adminShare`, `indepHa`, `independentSlots`, `GROUP_ORDER_JOBS`, `GROUP_ORDER_LAND`, `allocateLabor`, `groupIncomes`, `estimatePurse`, `householdEstimate`, `placesAt`, `isCapital`, `lotsAt`, `statePresent`, `housingSites`, … (27 au total).

Lot R2 : `housingWeek` achètent les matériaux par `buyMaterials` (marchands de matériaux, sinon comptoir de la Société) ; `availableNear` lit `materialAvailableNear`.

### `sim_market.js` (896 lignes)

Sections : Ventes par produit (Commerce) ; Société nationale de distribution ; Entreprises publiques : trésorerie, invendus, comptes ; Commerçants individuels et marchés (v2 finale, lot 6 ; lot R2 : deux zones, suivi des échanges, importations sans licence) ; Les matériaux des ménages et du privé passent par les marchands (lot R2) ; Prix du panier et salaires (v2 finale, lot 5) ; Prix intérieurs (patch « prix intérieurs ») ; Demande projetée des matériaux de construction (Spin V3, lot 2).

Déclarations : `salesOf`, `recordSale`, `recordOutput`, `rollSales`, `rollSalesMonth`, `sndNew`, `sndPrice` (estimation de coût, plus une vente), `sndReceive`, `createDistribution`, `emptyAccounts`, `enterpriseFor`, … (90 au total).

Lot R2 (déclarés ici, dans l'ordre du fichier) : `placesUsedShops`, `placesUsedDepots`, `merchantQueue`, `merchantZone`, `merchantZonePlaces`, `merchantsWithPlace`, `canSellAtZone`, `specialtyOf`, `merchantStartCapital`, `recordMarketTrade`, `marketPeriod`, `marketSupplyPeriod`, `importableGood`, `localSupply`, `unservedCounts`, `dropPlace`, `materialMerchants`, `merchantStockNear`, `comptoirPriceNear`, `materialPriceNear`, `materialAvailableNear`, `buyMaterials`.

### `sim_production.js` (376 lignes)

Sections : Production locale (exploitations en régie).

Déclarations : `facilityById`, `inputsOf`, `isWorkshop`, `crewsOf`, `siteOutputMonth`, `facilitiesAt`, `facilityName`, `maxOf`, `facilityTemplate`, `rawPosts`, `cuttableHa`, `forestPolicy`, `landPostsN`, `landLevelBlock`, … (43 au total).

### `sim_enterprises.js` (744 lignes)

Sections : Répartition annuelle de l'excédent des sociétés publiques (patch v2) ; Rapports annuels aux archives du Gouverneur (correctifs avant la v3, lot 5) ; Comptes annuels des sociétés publiques ; Journal de caisse des entreprises publiques.

Déclarations : `enterpriseAccounts`, `physicalStock`, `settleStateUse`, `treasuryAdvances`, `payDividends`, `entReserveMonths`, `entWagesMonth`, `entSafetyReserve`, `entInvestStatus`, `enterpriseInvest`, `entChargesMonth`, `growthCompareText`, `expansionCandidates`, … (59 au total).

### `sim_private.js` (354 lignes)

Sections : Secteur privé ; Faillite et friches.

Déclarations : `privateProjects`, `selfBuilt`, `privateStats`, `payProject`, `firmsMonth`, `liquidateFirm`, `friches`, `siteBuildCost`, `takeoverPrice`, `frichesMonth`, `removeFacility`, `takeOverPublic`, `takeOverPrivate`, `demolish`, … (24 au total).

### `sim_research.js` (397 lignes)

Sections : Recherche (phase 5).

Déclarations : `R_`, `techState`, `techDone`, `techsOfStage`, `stageDone`, `stageBefore`, `blockingLinks`, `techWaiting`, `techAvailable`, `techMinistry`, `techLeft`, `learnsNow`, `techEffectText`, `techEffects`, `ploughEffect`, `practiceTechs`, `nominalWeeks`, `maxTeams`, `paceOf`, `trialsWeek`, … ; lot V4I-1 : `techGainMonth`, `techEquipCalc`, `modernSpec`, `modernCost`, `startModernization`, `adoptTech`, `oxenWeek`, `siteEquipNeeds`, `siteToolWearMonth`, `updateStandards`, `applyStandards`, `adoptStandards`, `modernize` (plus de 70 au total).

### `sim_prospection.js` (180 lignes)

Déclarations : `prospectState`, `teamWageMonth`, `prospectTeams`, `zoneOf`, `hintRank`, `HINT_NAMES`, `bestHint`, `liveCampaigns`, `inCampaign`, `campaignCells`, `startCampaign`, `setCampaign`, `teamWeekCost`, … (25 au total).

### `sim_space.js` (138 lignes)

Sections : Espace (v2 finale, lot 4).

Déclarations : `forestHa0`, `forestHa`, `usefulHa`, `townHa`, `townsAt`, `levelFactor`, `siteHa`, `projectHa`, `occupiedParts`, `occupiedHa`, `freeHa`, `seaSides`, `coastM`, `fisheriesAt`, … (36 au total).

### `sim_alerts.js` (215 lignes)

Sections : Alertes du Gouverneur (v2 finale, lot 2).

Déclarations : `pushEvent`, `goTo`, `goProjects`, `archive`, `alertsWeek`, `weeklyUse`, `stockOwners`, `siteInputWeek`, `computeAlerts`, `housingAlerts`, `marketAlerts`.

### `sim_journal.js` (177 lignes)

Sections : Journal des choix (audit et équilibrage).

Déclarations : `recordChoice`, `choiceSnapshot`, `offerText`, `describeAction`, `describeInput`, `yearlyChoiceReview`, `choicesCsv`, `exportChoices`.

### `sim_parapheur.js` (471 lignes)

Sections : Les pièces ; Les indicateurs des conséquences ; Le détail d'une pièce ; Décider ; Chaque semaine.

Déclarations : `PARA`, `PARA_GENRES`, `PARA_PREFIX`, `parapheurState`, `paraDossierGenre`, `paraNoteQ`, `paraList`, `paraToRead`, `parapheurQueue`, `parapheurCount`, `PARA_IND`, `paraInd`, `paraFmtInd`, `paraWatch`, `paraMinistryStake`, `paraTreasuryStake`, `paraGroupStakes`, `paraCountryStake`, `paraBuild`, `paraArchive`, `parapheurDecide`, `parapheurWeek`, `migrateParapheurBV44`.

### `sim_plan.js` (831 lignes)

Sections : Objectifs annuels (gouvernement, lot 2 de la consigne v3) ; La marche à suivre : les chantiers et les autres étapes de chaque objectif ; Le programme de l'année face au plafond des Travaux publics ; L'écran : ouverture, validation, préparation, démarrage ; Objectifs annuels, lot 2 : budget prévisionnel et exécuté, bilan du 1er janvier, exceptions en dossiers.

Déclarations : `planYearNow`, `planOf`, `objDef`, `planDesks`, `produceFacility`, `produceMinistry`, `roundTarget`, `buildingParts`, `buildingDone`, `adminCoverage`, `nominalQuay`, `objValue`, `objMet`, `objTitle`, … (70 au total).

### `ui_clock_view.js` (97 lignes)

Sections : Vitesse et horloge ; Rendu.

Déclarations : `speed`, `setSpeed`, `frame`, `canvas`, `ctx`, `view`, `ZOOM`, `clampView`, `zoomAt`, `layersOn`, `hover`, `pick`, `MAP_MARGIN`, `MAP_FONT`, … (17 au total).

### `ui_dialogs.js` (348 lignes)

Sections : Objectifs annuels : l'écran du 1er octobre, en six pages (`PLAN_PAGES`) ; chaque objectif porte sa marche à suivre ; Rapport d'une case (un clic sur la case) : tout ce qu'elle contient, en grand.

Déclarations : `renderDistrictDialog`, `renderFoundingDialog`, `PLAN_PAGES`, `renderPlanDialog`, `refreshPlanDialog`, `planUnit`, `planStepOf`, `matsText`, `deskTitle`, `planObjectivesHtml`, `planStepsHtml`, `planProgramHtml`, `plannedLine`, … (23 au total).

### `ui_map.js` (496 lignes)

Déclarations : `baseCache`, `mapBase`, `drawBase`, `renderMap`, `mapRefsSig`, `updateMapRefs`, `drawCamp`, `drawShip`.

### `ui_panels.js` (371 lignes)

Sections : Petits gabarits HTML ; Journal général : fenêtre flottante déplaçable (`renderJournal`, `setupJournalWin`, BV4-3 ; le panneau de droite n'existe plus) ; Volet du bas : bureaux et fiches de projet.

Déclarations : `hudEls`, `hudEl`, `setHud`, `renderHud`, `formatTravel`, `row`, `renderHoverInfo`, `firstSentence`, `note`, `tidyPage`, `bar`, `button`, `etaText`, `queuedLine`, … (34 au total).

### `ui_directions_research.js` (256 lignes)

Sections : Ministères en secrétariats.

Déclarations : `fishBanksHtml`, `directionOf`, `dirPages`, `techState_`, `STAMP_ART`, `techStamp`, `techStagesTable`, `techAdoptionHtml`, `paceIds`, `programOptions`, `activeTrees`, `treeRowHtml`, `researchSectorHtml`, `directionResearchHtml`, `nextStepsHtml`, … (24 au total).

### `ui_secretariats.js` (393 lignes)

Pages de la Défense (R13b) : `SEC_FN.defenseDocs`, `SEC_FN.defenseCorps`, `defenseDocsHtml`, `defenseCorpsHtml`, `defenseUnitHtml`.

Déclarations : `SECRETARIATS`, `PRICE_INDEX_PAGE`, `SEC_RENAMED`, `DOSSIER_SEC`, `viewSections`, `viewCache`, `viewOf`, `WIDE_FN`, `SEC_FN`.

### `ui_parapheur.js` (297 lignes)

Sections : Bannière ; Visualisations ; Boutons de décision ; La pièce, comme une feuille (pile, feuille, visa) ; Archives.

Déclarations : `PARA_UI`, `PARA_STANCE`, `PARA_GROUPS`, `bannerHtml`, `paraMapSvg`, `paraCurveSvg`, `paraVizHtml`, `paraDecideHtml`, `paraLinkHtml`, `paraStakesHtml`, `paraExtraHtml`, `paraCounts`, `paraTopHtml`, `paraFolded`, `paraPileHtml`, `paraSheetHtml`, `paraEmptyHtml`, `renderParapheur`, `paraOpen`, `paraClose`, `paraNav`, `archivesHtml`, `setupParapheur`.

### `ui_bureaux.js` (475 lignes)

Déclarations : `goBtn`, `laborLink`, `totalsHtml`, `secretariatPage`, `ministryHtml`, `bureauHtml`, `councilHtml`, `isMinistry`, `bureauTabHtml`, `ministryHeader`, `ministryHeader_`, `dossiersHtml`, `opexLine`, `opexHtml`, … (34 au total).

### `ui_prospection.js` (149 lignes)

Sections : Prospection (patch 2, lot 3) : l'équipe permanente, les campagnes, les cases à étudier.

Déclarations : `targetSelect`, `campaignForm`, `cellLink`, `depositsHtml`, `prospectStage`, `PROSPECT_STEPS`, `prospectStepsHtml`, `depositUse`, `prospectCellHtml`, `prospectFunnelHtml`, `prospectTeamHtml`, `prospectCampaignsHtml`, `prospectStudiesHtml`, … (16 au total).

### `ui_finance.js` (451 lignes)

Déclarations : `financeSummary`, `worksCapHtml`, `entCapHtml`, `treasuryDefaultHtml`, `treasuryDefaultAlarm`, `producedGoods`, `salesTableHtml`, `auditHtml`, `gdpViewsHtml`, `gdpHtml`, `BOP_LINES`, `bopHtml`, `goldPrice`, … (20 au total).

### `ui_economy.js` (293 lignes)

Sections : Économie › Production et coûts › Structure des coûts (remplace « Coûts de production comparés »).

Déclarations : `LAND_RATE`, `kmCells`, `northCell`, `COST_PLACES`, `costPlace`, `producerType`, `theoCost`, `costSource`, `knownBuyerPrices`, `costStructure`, `costStructureHtml`, `hintsText`, `housingHtml`, `ordinaryCoverage`, … (20 au total).

### `ui_enterprises_trade.js` (356 lignes)

Sections : Fiche d'une entreprise publique : ses comptes, ses sites, leurs effectifs et leurs agrandissements.

Déclarations : `expandCell`, `siteMonthMargin`, `entGroupsHtml`, `enterpriseSheetHtml`, `countriesHtml`, `transitHtml`, `merchantsHtml`, `holdingsSummary`, `holdingsHtml`, `LEDGER_LABELS`, `ledgerHtml`, `sndSheetHtml`, `sntSheetHtml`, `holdingsFrichesHtml`, `stockGoods`, … (24 au total).

Lot R2 : `merchantsHtml` (capacités des deux zones, files, commerçants) et `marketTradeHtml` (page « Échanges par marché », Commerce › Marché intérieur).

Lot R2h : `WAREHOUSE_VOCATION_HELP`, `warehousePathNote`, `whCategories`, `warehouseSummary`, `warehouseVocationCell` et `warehouseCardHtml` (le volet « Biens et réserves », ouvert par `card-open` sur `wh:<id>` ; catégorie choisie par `wh-cat` dans `ui_actions.js`, branché dans `cardModalHtml` de `ui_catalog_projects.js`).

### `ui_contracts.js` (241 lignes)

Sections : Contrats entre États, en cartes (Commerce › Contrats).

Déclarations : `contractBadge`, `contractKey`, `contractMeter`, `contractWeekBars`, `cLabel`, `contractPhaseShort`, `contractPartsDelivery`, `contractPartsSupplier`, `contractPartsAgreement`, `contractPartsLoan`, `contractParts`, `contractCard`, `contractTrack`, `transportSummary`, … (16 au total).

### `ui_labor_goods.js` (303 lignes)

Sections : Marché du travail : offre, demande, postes vacants, par qualification ; Économie › Emploi : le marché du travail par compétence, par employeur et par secteur ; Économie › Production et coûts › Demande de la construction (Spin V3, lot 2) ; Économie › Production et coûts › Bilan par bien (fusion du Tableau de bord et du Bilan des ressources).

Déclarations : `archiveProjectsHtml`, `projectList`, `laborMarket`, `EMP_GROUPS`, `EMP_SECTORS`, `gdpPtype`, `employment`, `laborDiagnosis`, `empOverviewHtml`, `empSkillsHtml`, `empBlocked`, `empCells`, `empEmployersHtml`, … (23 au total).

### `ui_summaries.js` (299 lignes)

Sections : Intérieur : population, chômage, logement, immigration ; Relations extérieures : missions, offres, relations.

Déclarations : `unemploymentRate`, `interiorSummary`, `offerState`, `offerGain`, `knownLimitsText`, `offerCard`, `foreignSummary`, `countryStateHtml`, `channelCardHtml`, `countryTableHtml`, `immigrationTableHtml`, `refugeesHtml`, `immigrationReforms`, `worksSummary`, `BUREAU_VIEWS`, `BUREAU_REFORMS`.

### `ui_catalog_projects.js` (284 lignes)

Sections : Vue « Chantiers » : toute la construction, quel que soit le ministère porteur ; Cartes des catalogues (chantiers, recherche).

Déclarations : `templateEstimate`, `catalogCard`, `cardModalHtml`, `markCutCards`, `crewText`, `wagesOf`, `buildingSpecs`, `projectCardHtml`, `techCardHtml`, `catalogHtml`, `constructionHtml`, `dirProjectMatch`, `projMatch`, `projFilterOptions`, … (16 au total).

### `ui_sheets.js` (238 lignes)

Sections : Fiche de la piste : tracé et segments ; Fiche de suivi de projet.

Déclarations : `roadSheetHtml`, `projectSheetHtml`.

### `ui_actions.js` (206 lignes)

Sections : Interface.

Déclarations : `cancelPick`, `startPick`, `openBureau`, `onAction`, `onMapClick`.

### `ui_main.js` (368 lignes)

Déclarations : `setupUi` (dont le menu « Partie ▾ » et sa confirmation à trois choix, BV4-3).

