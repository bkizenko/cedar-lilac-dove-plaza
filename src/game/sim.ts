import {tickArmourers} from './armourers';
import {partLongBodies} from './longBodies';
import {drillPace,sawPace} from './deepMines';
import {calmTurns,restsThisTurn,turnLength} from './calmTurns';
import {shapeBuilding,shapeUnit} from './shapes';
import {trainAI} from './trains';
import {nameOfAge} from './naming/ageNames';
import {societyPhonologyOf} from './cultureNaming';
import {airportIssue,flightAI,keptBare,onRunway} from './liners';
import {behindPlates,heavyShot} from './ships/decks';
import {handlingOf,loseWay,shipStep} from './sea/helm';
import {edge} from './eras/society/living';
import {sunBladeOf,tankShot,throughSteel} from './arms/heavy';
import {storedSeconds} from './settlement';
import {OWN_HAND} from './ownHand';
import {noTimber} from './eras/solar/airless';
import {handsOn} from './eras/farmMachines';
import {callAway,tickCalledUp,workOf} from './calledUp';
import {dayStretch} from './eras/solar/trials';
import {closeStrangeGround,strangeGroundIssue} from './eras/solar/ground';
import {reviewArmorRequests,armorRequestAI,releaseArmorCollection} from './armorRequests';
import {queuePlayerRecruit,reviewPlayerRecruit,playerRecruitAI,recruitQueueStatus} from './playerRecruitment';
import {playerCombatant} from './playerCombatSelection';
import {PLAYER_TACTICS,beyondPursuit,finishTacticalContact,newAdvanceTactic,newFocusTactic,tacticalApproach} from './playerTactical';
import {restoreReportedDeaths} from './deathCause';
import {markFatal,collapseSummary} from './losses';
import {simulationSpeed} from './simulationSpeed';
import {residentHall} from './settlements/economy';
import {autoGuardWanted,reviewStandingGuard,spareHand} from './autoDefence';
import {releaseGuardDuty} from './guardDuty';
import {tickAdvisors} from './advisors';
import {productionOwnershipIssue} from './productionOwnership';
import {wildOrderIssue,resumeWildWork} from './wildCraft';
import {fibreOrderIssue,returnFibreLoad} from './fibre';
import {unloadProductionProject} from './production';
import {constructionAuthority} from './settlements/civicLife';
import {tickBands} from './bands/life';
import {bandById} from './bands/state';
import {frontierArrivalAI,removeDepartedFrontierRaiders} from './frontierRaids';
import {surveyFor,surveyTarget} from './settlements/scoutRoute';
import {recallExplorer as returnSurveyor} from './journeys';
import {scanNodesIn} from "./resourceGrid";
import {spacingClear,placementKeepsEntrances,entranceOpen} from "./entrances";
import {treeApproach} from "./treeApproach";
import {siteReachable} from "./settlements/siteReach";
import {startManualHall,cancelManualHall} from "./settlements/manualHall";
import {dispatchHarvest,returnHallCarrier} from "./settlements/levy";
import {keepAtTown,eatAtTowns,townRunAI,cancelTownRun} from "./settlements/townRuns";
import {settleAtWorkface} from './workFace';
import {loadProgress} from './loadProgress';
import {ageHas,ageSlotFor,ageChoiceFor,rollAgeBenefits} from './ageBenefits';
import {planFoodWithdrawal,commitFoodWithdrawal,setCarriedFood,receiveCarriedFood,carriedFoodLots} from './tradeFood';
import {siteSlopeIssue} from './siteSlope';
import {assessSite,siteRecord,floodSite,pileDwellingClass,slopeClassOf,type SiteAssessment} from './slopeTiers';
import {provinceAt} from './ecologicalProvinces';
import {assessSiteV2} from './siteAssessmentV2';
import {terrainV2,terrainV3,terraceCapability,altitudeAt} from './terraceRuntime';
import {TERRACE_CLIFF_GRADE} from './terraceFarming';
import {geologyAt} from './mapgen/geology/read';
import {tradeCargoCapacity,PACK_TRADE_TRAVEL_RULES} from './tradeCargo';
import {returnPackJourneyCare,packJourneyReturnBudgetLow} from './packJourneyCare';
import {returnExpeditionProvisions} from './expeditionProvisions';
import {reviewRivalMethodRecords} from './rivalMethodRecords';
import {cancelMethodRecordPickup,methodRecordPickupAI} from './methodRecordPickup';
import {cancelMethodRecordTrade,methodRecordTradeAI,reconcileMethodRecordTrades} from './methodRecordTrade';
import {reconcileMethodRecords,depositMethodRecord} from './methodRecords';
import {draftCartAI,interruptDraftCartOrder,releaseDraftCart,recordDraftCartStep} from './draftCart';
import {IRON_METALLURGY_RULES as IRON,ironOreEnabled} from './ironMetallurgy';
import {copperOreEnabled} from './copperMetallurgy';
import{commandIssued,commandOwnerBefore,commandUsefulWork,beginCommandActor,endCommandActor,finishCommandFrame}from'./commandExecution';
import type {ProductionDelivery} from './productionDelivery';
import {occupiesGathererSlot,guardDutyAI,tickGuardDuties,towerCrew,towerRateMultiplier,towerRangeBonus} from './guardDuty';
import {tickTransit} from './transit';
import {noteRaidCombat,noteRaidExposed,tickRaidReports} from './raidReports';
import {tradedTeachingAI,tickTradedTeaching,cancelTradedTeaching} from './tradedTeaching';
import {armorRepairAI,pauseArmorRepair,tickArmorRepairs} from './armorRepair';
import {tickIllness,beginPregnancy,pregnancySpeed,pregnancyGatherRate} from './healthRisk';
import {garmentRepairAI,pauseGarmentRepair,tickGarmentRepairs} from './garmentRepair';
import {tickFoodWarnings} from './foodDiagnostics';
import {tickDomesticUnrest} from './domesticUnrest';
import {advanceRulers,expansionDrive} from './rulersRuntime';
import {buildSkins} from './skinState';import {nameSocieties,newcomerName,soundsOf,callPeople,dressPeople} from './naming/society';import {playerPeopleName} from './naming/player';import {hash32} from './rulerCore';
import {reviewSociety} from './societyRuntime';
import {noteArrivals,noteDepartures} from './societyCivicRuntime';
import {simulationDaySeconds,yearScaleOf,yearSecondsOf,seasonSecondsOf,LIFE_YEAR_SECONDS,normalizeYearLength} from "./calendarPacing";
import {buildingHousingPlaces,newBuildingFabric,supportsEraUpgrade,reservedBuildingFootprint,rectanglesOverlap} from './buildingFabric';
import {reconcileWeaponCargo} from './weaponCargo';
import {reconcileFarmToolCargo,farmToolBodyMustRemain} from './farmToolCargo';
import {cancelTownEquipment,townEquipmentAI,reconcileTownEquipment} from './townEquipment';
import {cargoBodyMustRemain,tickStolenCargo} from './stolenCargo';
import {noteTraderIncident,peacefulTraderFor} from './traderInteraction';
import {recoverGroundedActor} from './actorRecovery';
import {recoverySurfaceHeight,steerHullRecovery,hullLossRecoveryAI} from './hullLossRecovery';
import {initializeSheep} from './sheep';
import {initializeHorses} from './horses';
import {initializeBiomeFauna} from './biomeFauna';
import {ensureMegafaunaState,initializeMegafauna,tickFaunaCharge,worldAge} from './megafauna';
import {faunaAvailableAt} from './fauna';
import {arriveClothed,initializeStartingClothes} from './clothingGuide';
import {initializeCattle} from './cattle';
import {reconcileSiegeRams,siegeRamAI,interruptSiegeRam,siegeRamMovementMultiplier} from './siegeRam';
import {clearingApproach,siteBlocksRegrowth,sitePreparationSurvey,reserveSitePreparation,assignSitePreparation,pendingSitePreparation,sitePreparationAI,reviewSitePreparations,cancelSitePreparation,releaseSitePreparationWorker} from './sitePreparation';
import {armorCombatDamage,armorMovementMultiplier,reconcileArmorHolders} from './armor';
import {beginTradeLoading,tradeLoadingAI} from './tradeLoading';
import {rivalSiteClearance,buildingBlocksTreeRegrowth} from './rivalConstruction';
import {combatMusicMood} from './combatMusic';
import {enableTerrainInfluence} from './terrainInfluenceRuntime';
import {auraOver,enableCommanders} from './commanders';
import {tickCompanies} from './company/life';
import {tickNaval,navalIndependentFood} from './navalFleet';
import {tickSea} from './sea/index';
import {pirateAI} from './sea/pirates';
import {pondSiteIssue} from './sea/ponds';
import {pauseNavalWork,navalWorkerCommitted} from './navalPorts';
import {reviewRivalGovernment} from './rivalGovernment';
import {cancelHenTrip} from './henTrips';
import {tickHens,henTripAI,henLoad,collectHens,henReport} from './hens';
import {tickSnares,collectSnare,snareReady,snareMeat} from './snares';
import {tickWillingMigrants} from './willingMigrants';
import {tickVineyards,pickVineyard,vineyardGrapes,vineyardIssue} from './vineyards';
import {soldierHeart} from './eras/shared/state';
import {governanceJobMul,governanceDmgMul,advanceGovernance} from './governance';
import {heldForCraft,practiceBuilder,PRACTICE_BUILDER_RULES} from './autoLabour';
import {isStoneCamp,stoneProgress,updateStoneStage,updateStoneStages} from './stoneStages';
import {FLINT_WORDS,flintGround,flintOpen,placeFlint,tickFlint} from './flint';import {ensureForagersState} from './foragers/index';import {foragersOn,notePicked} from './foragers/state';import {cropName,plantName,plotsOn} from './foragers/plots';import {tryWorkAI} from './methods/tries';import {leaveCamp,seasonCampAI} from './foragers/camps';import {reasonToSow,trialReserve,tendWhilePicking} from './foragers/tending';import {wayNext} from './foragers/ways';
import {serveBatchOrders} from './batchOrders';
import {enableSkillModel,advanceSkillDay,gatherSkillStep,personSkillCard,villageSkillCard,recordPractice} from './skillRuntime';
import {bracedFront,mountedApproach,skirmishStep,strikeRecovery} from './combatSpacing';
import {ranksCover,leaveRanks,enableCombatDoctrine,assignCompanies,combatMatchup,factsFor,bowImpactMatchup,noteMatchup,tickFormations,formationPace,formingPoint} from './combatDoctrine';
import {gamePrestigeView,gamePrestigeRivals,tickPrestigeEvidence} from './prestigeGame';
import type {WaterReach} from './waterReach';
import { tickGoatSearchOrders, searchSpecies, goatSearchTarget, captureGoatFromSearch, finishGoatSearch, goatSearchPen, visibleGoatsForPen } from './animalOrders';
import{hasConstructionWork}from'./constructionTargets';
import{planAdvancedHome,housingAI,pauseHousingWorker,tickHousing,homeUseAI,knowsHousing,housingApproach,housingFundingIssue,preferredRivalHome,housingAdoptionIssue,retainHousingProject}from'./housing';
import type {SimulationPhaseProfile} from './simulationPhaseProfile';
import{tickBuildingMaintenance,buildingRepairAI,pauseBuildingRepair,repairPacketSpeed}from'./buildingMaintenance';
import{campSupportAI,finishCampTrip}from'./finiteCamp';
import {tickRaidDefense,noteRaidDefenseDamage} from './warPrestige';
import{createRaidPlan,finishRaidPlan}from'./raidIntent';
import {bindLocalWaterChanges,prepareOwnedWaterWorld,ownedWaterIndexValue,waterInCell,INDEXED_WATER_RULES,type LocalWaterIndex} from './indexedLocalWater';
import {enableRivalCompetence,rivalMultipliers} from './rivalCompetence';
import {tickRivalConquest} from './rivalConquest';
import {beyondMeans} from './means';
import {leavingIssue,movedHome} from './townMove';
import './arms/jars';
import './oneManRealm';
import './autoPack';
import './safeTown';
import './walls/watch';
import './arms/setDown';
import {noteLoot} from './raiderLife';
import {layToRest,pitHolds} from './stakePits';
import {RAID_MEMORY,struckAtHome,wrath} from './raidMemory';
import {ownsBirthClock,tickRivalBirths,developRivalThreshing} from './rivalGrowth';
import {tickRivalHerding} from './rivalHerding';
import {herderAI} from './commons';
import {rotateFields} from './farmDepth';
import {pitPace} from './eras/steam/index';
import {tickFamineAid} from './famineAid';
import {tickAutoFarmTools} from './autoFarmTools';
import {tickHomes} from './homesForAll';
import {tickAutoWorks} from './autoWorks';
import {sharedAuto,buildsAlike} from './autoScope';
import {knownTo} from './autoKnown';
import {runPeopleAuto} from './autoPeoples';
import {clanCamp,isNomad} from './nomads';
import './volcano';
import {heed} from './heed';
import {hasFired,waitsToFire} from './arms/fireWord';
import {horseStep} from './horseSteps';
import './ordnance';
import {tickNewcomers} from './newcomers';
import {tickHallPlans} from './hallPlans';
import {tickAutoTrade} from './autoTrade';
import {tickBackToWork} from './backToWork';
import './pursuit';
import {chaseHook} from './pursuitHook';
import {withdrawingRaider} from './demobilization';
import {familiesMove} from './settlements/families';
import {tickRivalWool} from './rivalWool';
import {RIVAL_FIRST_HARVEST_SECONDS,difficultyId,difficultyTemperature,difficultyGrievance,initializeDifficultyOpening,rivalDifficulty,rivalHousingLead} from './difficulty';
import{primaryCommunityHome}from'./communityCaches';
import{workRuntime}from'./workRuntime';
import{rawCerealField,compactGrainWorkplace}from'./cerealRules';
import{isCerealPickup,reviewAutomaticFoodProcessing,reviewSeasonalFields}from'./cerealProcessing';import{foodGuardPullHands,urgentFoodResponse}from'./foodGuard';
import {reviewRivalFoodProcessing,rivalFoodConstructionActive} from './rivalFoodProcessing';
import{recordWaterStep,reconcileWaterCargoEvidence}from'./boatPractice';
import{boatClass}from'./boatClasses';
import {COMPACT_RULES,knownDiplomaticRelation,queueDiplomaticMessage,recordDiplomaticLegal} from './diplomaticKnowledge';
import{reconcileFarmToolOwnership}from'./farmToolOwnership';
import{nextWorldSeed}from'./worldSeeds';
import{practicalHelperAI,pausePracticalHelper,tickPracticalHelpers}from'./practicalHelpers';
import{beginBoatExploration}from'./boatExploration';
import {beginPrisonerGuardQueries,endPrisonerGuardQueries,hasPrisonerGuardDuty} from './prisonerGuardQueries';
import {beginBuildingQueries,endBuildingQueries,nearbyStepBuildings} from './buildingQueries';
import {WildlifeObstacles,moveGroundWildlife,wildlifeBodyRadius} from './wildlifeMovement';
import {tickAnimals,initAnimalGroups,spawnWolfPacks,animalRand} from './animalBehaviour';
import{tickTradeIntel}from'./tradeIntel';
import {reviewMaking} from './strategy/making';
import {ensureWealth,wealthTeam} from './wealth/state';
import{fibreAI,tickFibre,pauseFibreWork,reconcileFibreDeaths}from'./fibre';
import {scoutIndependentNeeds,tickScoutProvisions} from './scoutProvisions';
import {tickObservedMethods} from './observedKnowledge';
import {productionApprenticeAI,pauseProductionLesson,tickProductionLessons} from './productionPractice';
import {anyNear,firstNear} from './buildingsNear';
import {beginDefenseNeighbors,updateDefenseNeighbors,endDefenseNeighbors} from './defenseNeighbors';
import {noteRaiderAttacked,raiderRetaliationAI} from './raiderRetaliation';
import {clayAI,tickClay} from './pottery';
import {queueConstruction,updateConstructionQueues,pauseConstructionQueue} from './constructionQueue';
import {reserveConstructionWorker,releaseConstructionWorker,completeConstructionTarget,reconcileConstructionWorkers} from './constructionOwnership';
import {excavationHeightAt,configureExcavation,excavationIssue,excavationConstructionIssue,beginExcavationConstructionQuery,excavationWorkNeed,commitExcavation} from './excavation';
import {tickRegionalPressing} from './regionalGoods';
import {tickTinLodes} from './bronze';
import {RICH_HEART} from './mapgen/presets';
import {placeLadderLodes,placeLadderLodesC,placeLadderLodesD,placeLadderLodesE,placeGoldLodes} from './mapgen/ladderNodes';
import {electricAdvanceIssue} from './ladder/ladderF';
import {openFuture} from './eras/future';
import {eyesAloft} from './eras/flights';
import {tickPower,gridSummary,electricLit} from './ladder/power';
import {ageCostFor,finalAge,industrialAdvanceIssue,ladderEBuildingIssue,collieryPlacementIssue} from './ladder/ladderE';
import {ageName,AGE_NAMES} from './ladder/industry';
import {settleWorld} from './settledStart';
import {LADDER_A_RULES,LODE_ITEM,lodeOf} from './ladder/ladderA';
import {tickLadderGoods} from './ladder/ladderA';
import {tickRivalCoinage} from './coinage';
import {coastalIndependentNeeds,tickCoastalTrade,coastalTradeAI,reviewCoastalTrade,pauseCoastalTrade} from './coastalTrade';
import {societiesAreFoes,declareSocietyHostility,agreeSocietyTruce,recordSocietyAttack} from './societyRelations';
import {societyMissionAI,tickSocietyMissionNeeds,tickRivalActivity,cancelSocietyMission,societyMissionIndependentNeeds,isSocietyPeaceMessengerFor,reviewRivalSocietyActivity,dispatchSocietyPeace,dispatchPairRaid,resumeSocietyMission} from './rivalActivity';
import {configureTowerPlatform,towerBuildWorkSeconds,towerRangeMeters,towerProjectileHeight,towerProjectileBase} from './towerPlatforms';
import {unitItemShortfall,spendUnitItems,tickRivalSteel} from './lateAgeRules';
import {productionAI,pauseProduction,tickProduction,deliverProductionCargo,activateAnimalProcessing,availableThreshingFloor,startFloorCereal} from './production';
import {recycleBuildingStore} from './buildingStores';
import {orderExploration,queuedExplorationAI} from './explorationOrders';
import {beginCampRelocation,pauseCampRelocation,resumeCampRelocation,cancelCampRelocation,campMoveStatus,interruptCampRelocation,tickCampRelocation,campRelocationAI,campMoveIndependentNeeds} from './nomadicCamp';
import {terrainWalkBase,warmWalkLevel} from './terrainWalkCache';
import {subsistenceLaborMultiplier} from './subsistenceBalance';
import {assignMarkedTrees} from './treeDesignation';
import {paintedFieldIssue} from './fieldPaint';
import {plotSurveyPoints,PLOT_TOPOGRAPHY_RULES,fieldTopographyIssue} from './plotTopography';
import {captureTarget,captureIntentAI,secureVillage,occupationActorAI,tickOccupation,occupationStatus,integrateOccupiedVillage,withdrawOccupation,releaseConflictAssignment,missionMayTargetBuilding,missionMayTargetCivilian} from './conflictIntent';
import {prisonerAI,prisonerIndependentNeeds,acceptPrisonerSurrender,provisionPrisoner,releasePrisoner,assignPrisonerGuard,recordPrisonerDeath} from './captivity';
import {initializeSurvival,tickSurvival,waterCollectionAI,fireWarmingAI,pauseWaterCollection,deliverWaterCargo,waterDropFor} from './survivalNeeds';
import {gatherToolStep,miningTimeFactor,workToolExtraCatch} from './workTools';
import {updateSeasonReports} from './seasonReports';
import {recordCargoDelivery} from './simulationEvents';
import {reserveTreeWorker,releaseTreeWorker} from './workAllocation';
import {campAnchor,CAMP_RULES,supplyDrops,supplyApproach,supplyReached,type SupplyDrop} from './campAnchor';
import {prepareRivalDefense} from './rivalOperations';
import {rivalAgePopulationIssue} from './rivalAges';
import {geographicInfluenceAt,paintGeographicTerritory,advanceGeographicInfluence,geographicInfluenceReady,geographicInfluenceDiagnostics} from './influenceField';
import {grievanceChange,grievanceTemper,frontierGraceCap} from './antagonism';
import type {WorldRequest} from './worldOptions';
import{reconcilePenWater}from'./penWater';
import {beginHerdTaming,HERD,husbandryAI,tickHusbandry} from './husbandry';
import {cancelPackPasture,packPastureAI} from './packPasture';
import {tickCaravanRoutes,recordCaravanDelivery,waitForCaravan} from './caravanRoutes';
import {availableToPlanner,hasTaskCommitment} from './workCommitments';
import {acceptWorkerCommand,resetCommandDiagnostics} from './commandGateway';
import {BOAT_STRIDE} from './boatClasses';
import {chosenShips,sailShips,shipsAssault,shipsHome} from './sea/orders';
import {commandRiverboat,riverboatWaterPoint,riverboatAI,syncRiverboats,riverboatLoadSpeed,recallRiverboat} from './boats';
import {copperStudyAI,developRivalCopper,pauseCopperStudy,tickCopperStudies} from './materialStudy';
import {recordCampaign} from './campaignHistory';
import {reportDeaths} from './deathCause';
import {difficulty} from './difficulty';
import {manageRivalFields,findRivalFarmSpot} from './rivalFarming';
import {fieldTerrain} from './fieldTerrain';
import {fieldWorkStep} from './fieldWork';
import {faceCrew,facePace,facePlaces,IRON_FACE_FULL,isRockFace} from './rockFace';
import {tickGrowth} from './biggerTaller';
import {watchWorkplaces} from './facilityScale';
import {tickWallGang} from './wallGang';
import {cancelExpansion,expansionWork,expansionStatus} from './plotExpansion';
import {plotArea,reservedPlot,scalablePlot,validPlot,fieldCrewSlots,fieldSeedIssue,type PlotSize} from './plots';
import {ancientSiteYield} from './discovery';
import {developRivalPlots,developRivalForestry} from './rivalDevelopment';
import {localEscapeStep} from './localEscape';
import {stalledDetour} from './stalledDetour';
import {localCorridor,LOCAL_CORRIDOR_RULES} from './localCorridor';
import {clearRouteProgress,preciseSegmentClear,routeStallSeconds,ROUTE_PROGRESS_RULES} from './routeProgress';
import {tickCaptivity,tryCivilianSurrender,finishRepatriation} from './captivity';
import {packTamingAI,releasePackAnimal,tickPackAnimals} from "./packAnimals";
import {canoeHeight,waterNavigation,connectedForUnit} from "./waterTravel";
import {recoverCaravanEquipment,escortAI,waitForTradeEscort} from "./caravans";
import {frontierStatus,frontierReport,tickFrontiers} from "./frontiers";
import {isRivalTeam} from "./factions";
import {dispatchRivalBarter} from "./rivalTrade";
import {developRivalCrossings,planReturnCrossing} from "./crossings";
import {weatherWaterLevel,highWaterLevel,dryTreeRoot} from "./hydrology";
import {reconcileTreeWorkers,treeHasRoom} from "./workAllocation";
import {hasTradeReservation,releaseTradeReservation,reconcileTradeReservations} from "./tradeReservations";
import {fieldProductionSummary} from "./productionReport";
import {explicitArmedOrder,raiseAttackAlarm,tickVillageDefense,soundDefenseHorn,resetDefenseMobilization,activeRaider} from "./defense";
import {standDownMilitia,demobilizationAI,approachFallbackBarracks,prepareCivilianReturn,civilianWorkEligible,protectedStandingService} from './demobilization';
import {tickSquads} from './squads';
import {stepField} from './fieldStep';
import {guardTurns,handForce,noticeShare} from './fighterHands';
import {tickFocusMode} from './focusModes';
import {tickLighting,isLit} from './lighting';
import {ARMING_CALL_RULES,armingDestination,armingStores,completeWeaponKit,readyWeapon,nearStores,armEligible,armFromStock,weaponStockTotal,rememberArmingCall,armingCallStatus,armingWalkersForReissue,removeArmingCaller,tickArmingCall,isArmingWalk} from './armingCall';
import {massRaidAI} from './massRaid';
import {applyLaborPriority} from "./labor";
import {noWayIn,reportNoWay,buildingCost,planStatus,siteBlockedWords,fundConstructionPlans,orderConstruction,directedConstruction,assignPlacedConstruction} from "./construction";
import {ageInfrastructureIssue,ageReserveIssue,ageFoodReserve} from './advancement';
import {rivalKnows,developRivalCamp,rivalCanInvest,rivalDevelopmentPlan,rivalStorageTarget,developRivalResources,developRivalInstitutions,developRivalEquipment,developRivalCoast,rebalanceRivalLabor} from "./rivalDevelopment";
import {wildCraftAI,tickWildCraft,pauseWildWork,wildBodyMustRemain} from './wildCraft';
import {desertWeatherAt,desertTemperature,yearClimate} from "./yearClimate";
import {workerHuntAI,huntable,updateCarcass,wildlifeFleeSpeed,advanceHuntingProjectile,tickHuntingHazard} from "./hunting";
import {reviewRivalToolUpkeep} from './rivalToolUpkeep';
import {reviewPlayerToolUpkeep} from './playerToolUpkeep';
import {beginFarmToolWork,farmToolWorkAI,pauseFarmToolWork,FARM_TOOLS,type FarmToolKind} from "./farmTools";
import {ABREAST,lorryName,underWay} from "./lorryRules";
import {reconcileHaulageProjects,shareLocalTransport,beginHaulageWork,haulageWorkAI,pauseHaulageWork,carryingCapacity,recordHaulDelivery,loadedHaulSpeed,forcesHaulPace,HAULAGE} from "./haulage";
import {daylightAt,solarTimeLabel,pacedSolarHour} from "./daylight";
import {mulberry32} from "./rng";
import {tickEncounters,contactYieldingTo} from "./encounters";
import {villageAppeal,foodAttention,migrationSettings} from "./migration";
import {FORTIFICATIONS,earthworkPace,tickGates,earthwork} from "./fortifications";
import {unitSightRadius,buildingSightRadius} from "./sightRadii";
import {turnableBuilding,turnedFootprint,orientableBuilding} from "./footprints";
import {placementFootprint,tierCost,validSizeTier,aisleLabour,type SizeTierId} from "./buildingTraits";
import {flowPath,resetFlowFields,setFlowFieldsEnabled} from "./flowFields";
import {scenicStartReport} from "./scenicBeauty";
import {advanceTide,nextTideSeaLevel} from "./tides";
import {breachPlacementPermit} from "./canalBreach";
import {tickWaterEngineering} from "./waterEngineering";
import {tickIrrigation,effectiveDroughtWater} from "./irrigation";
import {millSummary} from "./millPower";
import {planAqueductWorks,executeAqueductWorks,planCanalWorks,executeCanalWorks} from "./waterLineWorks";
import {waterWorksPlacementIssue,waterWorksLabour,isWaterWorksType} from "./waterWorksBuildings";
import {thickHide} from './mountedArms';
import {dropBridge} from './bridgeFall';
import {onBridge,bridgeHeight,bridgeApproach,BRIDGE_WIDTH,type BridgeSpan} from './transport';
import {attachBridgeTechnique,planTeamBridge,bridgeSpanIssue,bridgeRefusal,bridgeHpMultiplier,payBridgeItems,bridgeWorkSeconds} from './bridgeSpans';
import {resourceCaps,isCappedResource,resourceFull,RESOURCE_CAP_RULES} from "./storageCaps";
import {quarryAvailable,quarryReport,quarryPlacementIssue,digStone,reviewStandingQuarries} from "./mining";
import {tickDockStaffing,fishingGrounds,fishingBank,fishingReport,catchDockFish,renewFish,fishRecoveryEstimateSeconds,consumeFishStock} from "./fishing";
import {tickLadders} from './wallTop';
import {nightRaidAI,tickNightRaids} from './nightRaid';
import {storeLootAI} from "./storeLoot";
import {intoTheEnemy} from "./intoTheEnemy";
import {makeBlow} from "./meleeKinds";
import {unrest} from "./pax";
import {strikeTogether} from "./strikeTogether";
import {keepToOrder,release as releaseOrder,standOrder,standAdvance} from "./standingOrder";
import {breakRustlingAtContact,releaseRustledAnimal,rustlerAI} from "./rustling";
import {combatLevel,type WeaponKind,combatDefence,beginWeaponWork,weaponWorkAI,raidLootAI,campLootAI,lootableCamp,combatPractice,spoilRuinSupplies} from "./warfare";
import {tickCommunities,foundingJourneyAI,lifeEvent} from "./communities";
import {beginExpedition,expeditionAI,routineRest} from "./journeys";
import {wearTrail,pathPace,fadeTrails} from "./trails";
import {roomIssue} from "./settlements/outpost";
import {canReclaimSite} from "./settlements/reclaim";
import {traceStep,tickRouteWear} from "./routeWear";
import {roadCrewAI,leaveRoadWork} from "./forces/roadCrews";
import {roadPath} from "./forces/roadPath";
import {noteStay,climbOut,letGo,reachableCellNear,shunNode,leftAlone} from "./strayPeople";
import {tickWaystations} from "./waystations";
import {tickWonders} from "./wonderFounding";
import {wonderDefenceFactor} from "./wonderEffects";
import {lootRuins} from "./ruinsWorld";
import {tickScouts,scoutAI} from "./scouting";
import { tickVisitors, visitorAI } from "./visitors";
import {tickTradeParties} from "./tradeParties";
import {tickPlayerSeaVoyages,voyageFeeding} from './playerSeaVoyages';
import {tickExplorationParties} from "./explorationParties";
import {tickBoatFishing} from "./boatFishing";
import { personName, citizenName, prehistoricName, predisposition, endurance } from "./people";
import { sendDelegation, delegationAI } from "./delegations";
import {settlePeace, tickPeace, tributeJourneyAI} from './peace';
import {seaRaiderReturnAI,finishRaidEscortAtCamp} from "./seaRaiderReturn";
import { establishRaiderCamps, dispatchExistingCampRaid, campRaidAI, seaRaidAI, seaRaidStrength, seaRaidArrivalChance, canScheduleSeaRaid, findRaiderLanding, raidReadiness, finishSeaRaid } from "./raiders";
import { recordDiscoveries, hasTradition } from "./discovery";
import { FAM6_RULES, birthLarder, FAM6_BIRTH_FLOOR } from "./foodSafeguards";
import { receiveFood, consumeAndSpoilFood, preserveFood, growthFoodNeed, birthFoodCoverage, foodInventory, birthReserveOpen, BIRTH_EXTRA_ROUND_PEOPLE } from "./pantry";
import {trialSamples,defaultFieldCrop,warnFieldSpread,plantingAI,cancelPlanting,tickManagedWoodland,initializeCultivation,collectSamples,deliverSamples,cultivationIssue,cropStudyAI,beginCropTrial,tickAutomaticCultivation,CROPS,CROP_NAMES} from "./cultivation";
import {planPlayerFoodField} from "./foodPlan";
import {planFieldKit} from "./fieldKit";
import {tickIdleRescue} from "./idleRescue";
import {tickCouncil} from './councilControl';
import {planAutoGrowth,planHomeFloor} from "./autoGrowth";
import {cartPace,nailPace,spendNails} from "./ages/runtime";
import {fieldFed} from "./ladder/saltUses";
import {unitCombatRole} from './combatDoctrine';
import {runningPace} from './combatTuning';
import {runPace,windedBlow} from './running';
import {fightInRanks,guidePace,marchInRanks,standInRanks} from './heldRanks';
import {crowdSlots,keepLanes,ownWay,tellTwice} from './looseBody';
import {blowCue,downCue,swingCue,tickFightCues} from './fightCues';
import {bowStrikeFacts,strikeSide,noteShotAt,othersThan} from './strike';
import {coverOf} from './siege/devices';
import {mobAim,mobPace} from './raiderMob';
import {inBand,noticeMeters,strikesPast,waitsBehind,RANK_RULES} from './ranks';
import {strayPoint,launch,freeFlight,flyOn,setWay} from './archery';
import {AIM_RULES,noteShot,wearyArms} from './arms/aim';
import {strikeFriend} from './arms/friendly';
import {shoot} from './arms/gunfire';
import {worthOf} from './arms/quality';
import {dropArms,tickSpoils} from './arms/spoils';
import {spendArrow,layArrow,dropQuiver,towerArrow,tickFallenArrows} from './arms/quiver';
import {shieldOfAge,takeShield} from './arms/shields';
import {tickArmsSupply} from './arms/supply';
import {SHIELD_BEARERS} from './combatCounters';
import {reachOf,armsBlow,learnArms,armsSkillOf,shieldTurns,ARMS_RULES} from './armsSkill';
import {gunNear,gunOrder,join} from './guns';
import {craftOf} from './air';
import {roofed} from './guns/ram';
import {shotStopped} from './wallStairs';
import {hacking,onTop,outOfHand,wallCover} from './wallTop';
import {inHost,breakingAway,bluntHand,strickenNotKilled,fallWounded,battleAI,tickBattle,noteBlow,noteSwing,cannonSplash,bestTarget,shouldLookAgain,tooFarToChase,openPlace,answerFromPost,withdrawFighters,orderAssault,nearestEnemy,fighter,isRouted,battlePace,BATTLE_RULES} from './battle';
import {wearFarmTool} from './farmTools';
import {campFallen} from "./raiderCampAttack";
import {campaignsAgainst} from "./rivalInvasion";
import {armyResting,callUp,standDownKeepArms} from "./soldierLife";
import {townBlow,leaveToFire,burnOrder} from "./townWar";
import {toolBite,toolBlow,toolReach,wearToolArm} from "./toolWeapons";
import {plannedFoodRoom,storeStep} from "./storePlanning";
import {breakIn,heapBrush} from "./breakIn";
import {wallBite,WALL_TYPES} from "./approach";
import {FOOD_ROOM,buildingFoodRoom} from "./storeRoom";
import {tickAutoDefence} from "./autoDefence";
import {tickAutoClothing} from "./autoClothing";
import {tickAutoWool} from "./autoWool";import {lacksSex,nextParents,scarcerSex,sexOf,childSex} from "./couples";import {localAirTemperature as airAt} from "./survivalNeeds";import {tickSnow,spellTemperature,winterWeights,WINTER_RULES} from "./winterWeather";import {snowing} from "./snow";
import {tickAutoFlint} from "./autoFlint";
import {tickAutoBronze} from "./autoBronze";
import {tickAge6Goods} from "./age6Rivals";
import {planPlayerQuarry} from "./settlement";
import { desertFieldWater, riverDistance, habitatAt, habitatKindAt, soilQuality, applyForagePressure, initializeWildPlants, tickWildPlant, harvestWildPlant, wildPlantsEnabled } from "./ecology";
import { knownSettlement, knownSettlementSite, localSettlementHall, beginSettlementJourney, settlementJourneySite, quoteShipment, shipmentIssue, proposeShipment, reportedQuote, tradeCarrier, recordTradeMeeting, eligibleTradeCarrier, automaticTradeReady } from "./barter";
import { tickTradeFocus } from "./tradePlanning";
import {canFeedMore,
  WorkBoard,
  emergencyResponse,
  calendar,
  crop,
  farmAvailable,
  reserveSeconds,
  beginFoodDemandTick,
  endFoodDemandTick,
  neighborIntent,
  foodDemand,
  isDependent,
} from "./settlement";
import { beginSharedRoutes,endSharedRoutes,resetSharedRoutes,findSharedPath } from "./navigation";
import {walkSlopeGrid,stepPace,climbTire,carrierSlopeGrid} from './walkSlope';
import {
  AGE_CHOICES,
  AGE_STAT,
  AGES,
  BUILD_ORDER,
  BUILD_TIME,
  CORNERSTONE_R,
  SETTLEMENT_GAP,
  BUILDINGS,
  FOW,
  GATHER,
  GATHER_WORK_RATE,
  LUMBER_R,
  QUARRY_R,
  DOCK_R,
  TEAM_COLORS,
  TEAM_NAMES,
  TEAM_SHORT,
  CITY_LEADERS,
  REGION_CLUSTERS,
  TILE,
  UNITS,
} from "./constants";
import type {
  BldType,
  Building,
  Cost,
  Critter,
  GameState,
  HudSnapshot,
  Projectile,
  Region,
  ResKind,
  ResourceNode,
  RouteOffer,
  TradeDeal,
  Tribe,
  Unit,
  UnitType,
  Weather,
  SeasonMix,
  PeaceTerm,
} from "./types";
import { eraText } from "./vocab";
import { walkCells, fowCells } from "./gridScale";
import { resolveGate, extensionTickParts, notifySocietyEvent } from "./extensions";
import { buildingEraIssue, unitEraIssue } from "./methodGates";
import { agePracticeIssue } from "./methods/ages";
import { ensureMethodsState } from "./methods/index";
import { ensureRealmState } from "./realm/index";
import {raidWarStrike,raidWarAblaze} from "./raidWar";
import { aisleQuote, ensureForcesState, ensureFireState, raidTorch, bridgeStepRefused, carrierWalkGrid, withBearing, carrierOf } from "./forces/index";
import "./siege/index";import {ensureAchievementsState} from "./achievements";import {ensureFaunaState,faunaAllowsBirth,faunaBirthSpent} from "./population";import {birthsWithoutCarcass} from "./populationBirths";import {liveSelectedAnimals} from "./animalSelection";import { ensureSiegeState } from "./siege/state";import { ridingPace } from "./siege/riding";import { ensureQuestsState } from "./quests/index";import { ensureVictoryState } from "./victory";import { ensureFarmDepthState } from "./farmDepth";import { ensureMindState, mindReserved, mindOn } from "./mind/index";import { ensureNeighboursState } from "./neighbours/index";import { ensureInjuriesState } from "./injuries";import { ensureLanguagesState, applyPlayerStock } from "./languages/index";import { ensureCivsState } from "./civs/index";import { ensureSettlementsState, settlementsBuildRefusal } from "./settlements/index";import { reconcilePeopleSpeech } from "./peopleSpeech";
import {CROWDING, birthHall,birthHousehold,hearthOf } from "./settlements/hearthCap";
import {beginSettlementDemographics,observeSettlementDemographics,recordSettlementBirth,recordSettlementDeath} from "./settlementDemographics";
import {localAuto} from "./settlements/localPolicy";
import {townResourceDestination,receiveTownResource,clearInvalidTownResourceDelivery} from './townResourceDelivery';

import {fileReport} from "./realm/reports"; // S3: hearth capacity hook
import {ensureShipsState,leaveShipBuild,shipBuilderCommitted} from "./ships/index"; // registers the ships sanitizers and the SHP1 yard tick
import { drainSteps, scaleSteps, type Steps } from "./steps";
import { waterSurfaceAt, generateWorld, generateWorldSteps, inBounds, isFertile, sampleHeight, sampleWorldHeight, type WorldData } from "./worldgen";
import {waterLevelY,lakeContains,type LocalWaterBody,type Waterfall} from './localWater';

// Navigation and physical steps must agree about dry ground. Different margins
// made usable fords disappear from the work graph while people could cross them.
const WALK_CLEARANCE = 0.12;
/** People wade where the water stands no higher than their thighs (owner, 26 Dec). Old and test worlds without the full rules keep dry feet. */
export const WADE={depth:.55} as const;
const MAX_STEP_HEIGHT = 2.55;
// Day length is constant for every year length (a longer year holds more days), so the clock rate is independent of state.yearLength.
const DAY_RATE = 86400 / simulationDaySeconds;

const EMPTY_BUCKET: number[] = [];
/** STAB2 / BT8-5: minimum centre distance between two of a society's hearths chosen by findOpenSpot (a hearth is 3 m square; cooks need a free entrance). */
const HEARTH_SPACING = 8;
const WALKWAY_METERS = 2.2;
const EMPTY_UNITS: Unit[] = [];
const DOOR_REACH = [.8, 1.2, 1.6], WALL_REACH = [.8, 1.2, 1.6, 2.8, 4];
/** one new route per person every eight seconds of the world's time, at most so many in one tick; and how long someone stands before being served first */
const NAV_PER_PERSON_SECOND = .125, NAV_LIMIT = 48, NAV_PATIENCE = 1.5;
/** The building a fighter was striking when someone came at them. */
const struckAt=new WeakMap<Unit,{b:Building;at:number}>();
/** metres a second: slow enough to follow with the eye */
const ARROW_SPEED=26;
const trainedForce=(u:Unit)=>1+BATTLE_RULES.levelForce*combatLevel(u)+BATTLE_RULES.drillForce*(u.discipline??0);
const cap1=(s:string)=>s[0].toUpperCase()+s.slice(1);
/** metres a second at which a crowd can shift a body: to and fro, and steadily one way */
/** Once a man stands for the foe he keeps his feet till the next blow, though the press moves him a little. */
const footed=new WeakSet<Unit>();
const keepsFeet=(u:Unit,over:number)=>{if(over<=RANK_RULES.settle){footed.add(u);return true;}if(over<=RANK_RULES.stand&&footed.has(u))return true;footed.delete(u);return false;};
const CROWD_SHIFT={sway:.8,slip:3.2},shifted=new WeakMap<Unit,{x:number;z:number}>();
export class Game {
  testMode = false;
  /** A field with only soldiers on it (/?sandbox=battle): the fighting rules run, village life does not. Never saved, never set in a village. */
  fieldOnly = false;
  /** Which ground lies under a field, so that starting again need not make it anew. */
  fieldPlace = '';
  fieldMusic?: 'peace'|'raid'|'pillage';
  /** Where the two armies of an open field stand at first, ours and theirs. */
  /** what else a ground of the battle page asks for, every step (battleField.ts) */
  /** nobody has raised the alarm yet */
  fieldQuiet?:boolean;
  /** battle page: a fight between ships */
  fieldSea?:boolean;
  fieldRule?:(g:Game,dt:number)=>void;
  /** battle page: once begun, when, and what the other side was told ('' = to stand) */
  fieldStarted?:()=>{at:number;enemy:'attack'|'hold'|''}|null;
  fieldLines?: readonly [{x:number;z:number},{x:number;z:number}];
  private fieldTurn = 0;
  revealMap = false;
  state: GameState;
  // Runtime diagnostics are deliberately outside saved game state.
  simulationErrors: {scope:string;message:string;count:number}[] = [];
  reportSimulationError(scope:string,error:unknown) {
    const message=(error instanceof Error?error.message:String(error)).slice(0,500);
    const previous=this.simulationErrors.find(e=>e.scope===scope&&e.message===message);
    if(previous){previous.count++;return;}
    if(this.simulationErrors.length>=20)return;
    this.simulationErrors.push({scope,message,count:1});
    console.error(`Simulation ${scope}: ${message}`);
  }
  world: WorldData;
  walk: Uint8Array;
  /** Nav grid width in cells (size-derived, see gridScale.ts); read from the allocated grid so fixtures stay consistent. */
  get walkW() { return Math.round(Math.sqrt(this.walk.length)); }
  /** Fog/territory grid width in cells (size-derived). */
  get fowW() { return Math.round(Math.sqrt(this.vision.length)); }
  /** Resize the size-derived grids for the current world; a no-op for every size up to 2080 (520 / 192 cells). */
  sizeGrids() {
    const f = fowCells(this.world.size), w = walkCells(this.world.size);
    if (this.vision.length !== f * f) {
      this.vision = new Uint8Array(f * f);
      this.visAge = new Float32Array(f * f);
      this.territory = new Uint8Array(f * f);
      this.territoryStrength = new Float32Array(f * f);
    }
    if (this.walk.length !== w * w) this.walk = new Uint8Array(w * w);
  }
  vision = new Uint8Array(FOW * FOW);
  visAge = new Float32Array(FOW * FOW);
  territory = new Uint8Array(FOW * FOW);
  territoryStrength = new Float32Array(FOW * FOW);
  selectedResource: ResourceNode | null = null;
  selectedWaterReach: WaterReach | null = null;/** a patch of seed the player is looking at */selectedPlotId: number | null = null;
  selectedCritter: Critter | null = null;
  /** Every animal in the current selection (a drag box can hold many, wild or penned); selectedCritter is the one whose panel shows. */
  selectedCritters: Critter[] = [];
  selectedBoat: number | null = null;
  /** A foreign hull the player is looking at (inspect and target only; never receives orders). */
  selectedForeignBoat: number | null = null;
  private approachCache = new WeakMap<Unit,{building:Building;revision:number;time:number;canoe:boolean;attack:boolean;pressed?:boolean;spot:{x:number;z:number}|null}>();
  private approachHistory = new WeakMap<Unit,Map<Building,{building:Building;revision:number;time:number;canoe:boolean;attack:boolean;pressed?:boolean;spot:{x:number;z:number}|null}>>();
  chopMarks = new Set<number>();
  private spotBlockers: Building[] = [];
  looted = new Set<number>();
  started = false;
  awaitingStart = true;
  muted = false;
  quality: "low" | "med" | "high" = "high";
  fps = 60;
  idleCursor = 0;
  workBoard = new WorkBoard();
  /** Measurement hook only (STAB3): called when a walking worker is dropped from its task as route-blocked. Never set by the game. */
  onRouteBlocked?:(u:Unit)=>void;
  /** Optional playtest observations. The returned callback reads stock after the transfer. */
  observeDefenseKit?:(action:'borrow'|'return',u:Unit,store:SupplyDrop)=>()=>void;
  observeDefenseWait?:(u:Unit,reason:'cargo'|'approach'|'alarm'|'danger',store?:SupplyDrop,foe?:Unit)=>void;
  observeUnloading?:(u:Unit,store:SupplyDrop)=>void;
  observeGatheredLoad?:(u:Unit,resource:ResKind,gained:number,source:number)=>void;
  tradeTeam = 1;
  onSfx: (name: string, at?:{x:number;z:number},detail?:import('./fightCues').FightDetail) => void = () => {};
  onProductionDelivery:(delivery:ProductionDelivery)=>void=()=>{};
  private navRevision = 0;
  navBudget = 4;
  /** people who stood waiting for a route in the last slice longer than NAV_PATIENCE; they are served first */
  private navWaiting = new Map<number,number>();private navLate = 0;private navHeld = 0;
  /** Straight walks checked this tick for people under battle orders, so an army steps off together. */
  directBudget = 48;
  paths = new Map<
    number,
    {
      tx: number;
      tz: number;
      revision: number;
      points: { x: number; z: number }[];
      failed: boolean;
      precise?: boolean;
      retry: number;
      stalled?: boolean;
      detour?: number;
      nearest?: boolean;
    }
  >();
  seaT = 180;
  calamityT = 180 + Math.random() * 120;

  constructor() {
    this.world = generateWorld(0xdae1);
    this.walk = new Uint8Array(walkCells(this.world.size) ** 2);
    this.state = this.blank();
    this.state.slopeModel = "graded"; // new villages use the tiered slope model; saves without the field keep the earlier linear rule
    this.state.terrainModel = "v3"; // terrain nuance + ordinary hillside farming with optional terraces; saves keep the model they were made with (v2 = automatic terraces, none = plain tiers)
    this.workBoard.reset();
  }

  blank(raidTimerSeconds=70+Math.random()*50): GameState {
    return {
      seed: 0xdae1,
      time: 0,
      age: 0,
      tribes: [],
      units: [],
      buildings: [],
      trees: [],
      stones: [],
      forage: [],
      fish: [],
      copper: [],
      iron: [],
      projectiles: [],
      floaters: [],
      particles: [],
      selBld: null,
      paused: false,
      speed: 1,
      growthPolicy: "eager",
      laborPolicy: "balanced",
      ended: null,
      endReason: "",
      banner: "",
      bannerT: 0,
      placing: null,
      placeIssue: null,
      nextId: 1,
      walkDirty: true,
      agePicks: [],
      pendingAge: false,
      event: "none",
      eventT: 80,
      weather: "clear",
      weatherT: 300,
      birthT: 42,
      marketT: 28,
      deals: [
        { give: "food", giveAmt: 40, get: "wood", getAmt: 28 },
        { give: "wood", giveAmt: 32, get: "food", getAmt: 26 },
        { give: "food", giveAmt: 48, get: "stone", getAmt: 16 },
        { give: "wood", giveAmt: 36, get: "stone", getAmt: 18 },
        { give: "stone", giveAmt: 16, get: "wood", getAmt: 28 },
      ],
      raidT: raidTimerSeconds,
      wildlife: [],
      routes: [],
      routeOffer: null,
      routeOfferT: 70,
      routePopups: 0,
      yearOffset: 0.1,
      raidWave: 0,
      regions: [],
      richRes: "food",
      harvestDay: 1,
      yieldT: 38,
    };
  }

  id() {
    return this.state.nextId++;
  }

  private bridges: Building[] = [];

  /** Every bridge the walking grid was last built with still stands, so walkable() answers as it did then. */
  bridgesStand(){return this.bridges.every(b=>this.finished(b)&&!!b.bridge);}
  onFinishedBridge(x:number,z:number){return this.bridges.some(b=>this.finished(b)&&b.bridge&&onBridge(b.bridge,x,z));}
  travelHeight(x:number,z:number) {
    for(const b of this.bridges)if(this.finished(b)&&b.bridge&&onBridge(b.bridge,x,z))return bridgeHeight(this,b.bridge,x,z);
    return this.height(x,z);
  }

  withinWorld(x:number,z:number,pad=2){return inBounds(x,z,pad,this.world.size);}

  /** Reuse the owned index until the bodies, falls or world size change. */
  private waterIndexHit:{bodies:unknown;falls:unknown;size:number;index:LocalWaterIndex}|null=null;
  waterAt(x:number,z:number){
    const w=this.world as {localWaterVersion?:number;size?:number;waterBodies?:LocalWaterBody[];waterfalls?:Waterfall[];waterY:number;seaTideY?:number};
    if(w.localWaterVersion===17&&w.size&&x===x&&z===z&&x-x===0&&z-z===0){
      prepareOwnedWaterWorld(w);let h=this.waterIndexHit;
      if(!h||h.bodies!==w.waterBodies||h.falls!==w.waterfalls||h.size!==w.size){h={bodies:w.waterBodies,falls:w.waterfalls,size:w.size,index:ownedWaterIndexValue(w.waterBodies||[],w.size,w.waterfalls)};this.waterIndexHit=h;}
      const index=h.index,half=index.size/2;
      if(x<-half||x>half||z<-half||z>half)return waterSurfaceAt(this.world,x,z);
      const cell=INDEXED_WATER_RULES.cellMetres,cx=Math.min(index.width-1,Math.floor((x+half)/cell)),cz=Math.min(index.width-1,Math.floor((z+half)/cell));
      // Walking probes mostly land on fresh fractional coordinates. Test
      // the candidates in this cell directly without caching every footstep.
      const entries=index.cells.get(cz*index.width+cx);
      return waterLevelY(w,entries?waterInCell(entries,x,z,lakeContains):null);
    }
    return waterSurfaceAt(this.world,x,z);
  }

  height(x: number, z: number) {
    const base=sampleWorldHeight(this.world,x,z);
    return this.state.excavations?.length||this.state.levels?.length?excavationHeightAt(this,x,z,base):base;
  }

  relocateCamp(x:number,z:number){return beginCampRelocation(this,x,z);}
  campMoveStatus(){return campMoveStatus(this);}
  pauseCampMove(){return pauseCampRelocation(this);}
  resumeCampMove(){return resumeCampRelocation(this);}
  cancelCampMove(){return cancelCampRelocation(this);}

  campOf(team: number) {
    const gone=movedHome(this,team);if(gone)return gone;const tents=clanCamp(this,team);if(tents)return{x:tents.x,z:tents.z,team};
    const retained=primaryCommunityHome(this,team);if(retained)return{...retained,team};
    return (
      this.state.buildings.find(b=>b.team===team&&b.type==="townhall"&&b.hp>0) || this.state.campSites?.find(c=>c.team===team) || this.world.camps.find((c) => c.team === team) || this.world.camps[0] || { x: 0, z: 0, team }
    );
  }

  nearestDockSite(x: number, z: number, r = 12) {
    let best: { x: number; z: number } | null = null;
    let bd = r;
    for (const s of this.world.dockSites || []) {
      const d = Math.hypot(s.x - x, s.z - z);
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
    return best;
  }

  /** Apply once per world/reset/load. WeakMap route caches never survive a village replacement. */
  configureFlowFields(){
    resetFlowFields(this);resetSharedRoutes(this);
    setFlowFieldsEnabled(this,(this.world.options??this.state?.worldOptions)?.flowFieldVersion===1);
  }

  reset(seed?: number, worldgenVersion = seed === undefined ? 18 : 1, request:WorldRequest={}) {drainSteps(this.resetSteps(seed,worldgenVersion,request));}
  /** reset(), interruptible: yields a 0..1 progress fraction inside the loading stage that is running (terrain while the world is made, then populate). Run to the end it is exactly reset(): same code, same order, same Math.random draws. */
  *resetSteps(seed?: number, worldgenVersion = seed === undefined ? 18 : 1, request:WorldRequest={}):Steps<void> {
    const preset=difficultyId(request.difficulty);
    this.selectedBoat = null;
    resetCommandDiagnostics(this);
    resetDefenseMobilization(this);
    this.simulationErrors=[];
    this.chopMarks.clear();
    const s = (seed ?? nextWorldSeed()) | 0;
    this.world = yield* generateWorldSteps(s,worldgenVersion,request);
    loadProgress.reach('populate'); // loading screen: terrain is made; trees, animals and tribes follow
    yield 0;
    this.sizeGrids();
    this.configureFlowFields();
    yield 0.1;
    this.state = this.blank();
    this.state.slopeModel = "graded"; // new villages use the tiered slope model; saves without the field keep the earlier linear rule
    this.state.terrainModel = "v3"; // terrain nuance + ordinary hillside farming with optional terraces; saves keep the model they were made with (v2 = automatic terraces, none = plain tiers)
    this.state.finiteRaiderCampVersion=1;
    enableCombatDoctrine(this);
    enableTerrainInfluence(this);
    enableCommanders(this);
    this.state.difficulty=preset;
    {const yl=normalizeYearLength(request.yearLength);if(yl!==undefined)this.state.yearLength=yl;} // Classic 1800 s is the absent default; saves without the field keep it
    this.state.buildingMaintenanceVersion=1;
    if(request?.skillsVersion!==0)enableSkillModel(this); // new games track per-person skills; saves without the field keep the old behaviour
    if(request?.methodsVersion===1)ensureMethodsState(this.state); // opt-in discovery by practice; absent = legacy age gates
    if(request?.realmVersion===1)ensureRealmState(this.state); // opt-in realm records; absent = off
    if(request?.forcesVersion===1)ensureForcesState(this.state); // opt-in forces layer (F0); absent = off
    if(request?.aisledVersion===1&&this.state.forces)this.state.forces.aisled=1; // wide halls stand on interior posts instead of being refused (forces/buildings.ts applySpan); absent = the earlier hard refusal
    if(request?.fireVersion===1)ensureFireState(this.state); // opt-in D1 village fire (implies forces); absent = off
    if(request?.fireStrategyVersion===1)ensureFireState(this.state).strategy=1; // opt-in FIRE2 water chains, soak, clearing firebreaks (implies fire); absent = off
    if(request?.raidWarVersion===1){ensureFireState(this.state);this.state.raidWar=1;}else delete this.state.raidWar; // RAIDWAR: torches, ablaze buildings, bolting herds (src/game/raidWar.ts); absent = the earlier raid damage
    if(request?.victoryVersion===1)ensureVictoryState(this.state); // opt-in V1 victory paths with continuation; absent = off
    if(request?.siegeVersion===1)ensureSiegeState(this.state); // opt-in SIEGE1 riding and siege; absent = off
    if(request?.injuriesVersion===1)ensureInjuriesState(this.state); // opt-in H1 wounds and healers; absent = off
    if(request?.megafaunaVersion===1)ensureMegafaunaState(this.state); // opt-in FAUNA1 era and zone fauna with danger; absent = off
    if(request?.populationVersion===1)ensureFaunaState(this.state); // every society hunts one shared wild stock that regrows only from what is left (src/game/population.ts); absent = the earlier free respawn
    if(request?.achievementsVersion===1)ensureAchievementsState(this.state); // achievements ledger for every society (src/game/achievements.ts); absent = derived live for the player only
    if(request?.mindVersion===1)ensureMindState(this.state); // society mind for every society (src/game/mind); absent = the earlier planners
    if(request?.farmDepthVersion===1)ensureFarmDepthState(this.state); // opt-in FARM1 farming depth; absent = off
    if(request?.coloursVersion===1)(this.state as {colours?:1}).colours=1;else delete (this.state as {colours?:1}).colours; // rule 5: colours a society shows feed prestige (src/game/palette); absent = no prestige row
    if(request?.wealthVersion===1)ensureWealth(this.state); // households hold what they make (src/game/wealth); absent = nobody is counted
    if(request?.neighboursVersion===1)ensureNeighboursState(this.state); // opt-in NB1 neighbour requests, woodland residents, ruin exploration; absent = off
    if(request?.shipsVersion===1)ensureShipsState(this.state); // opt-in SHP1 sectional ships; absent = off
    if(request?.languagesVersion===1)ensureLanguagesState(this.state,{seed:s,camps:this.world.camps,names:TEAM_NAMES});if(request?.civsVersion===1)ensureCivsState(this.state);if(request?.settlementsVersion===1)ensureSettlementsState(this.state);if(request?.questsVersion===1)ensureQuestsState(this.state); // opt-in L/C/S records; absent = off
    this.workBoard.reset();
    this.paths.clear();
    this.state.seed = s;
    this.state.ageBenefits = worldgenVersion >= 21 ? rollAgeBenefits(s) : undefined; // new worlds deal the age benefits to the ages in their own seeded order; older generations and saves keep the fixed order
    this.state.worldgenVersion=worldgenVersion;
    if(request?.stoneCampVersion===1&&worldgenVersion>=21)this.state.stoneCampVersion=1;
    if(request?.foragersVersion===1&&this.state.stoneCampVersion===1)ensureForagersState(this.state); // every people lives from the land first (src/game/foragers); absent = the earlier stone stages
    this.state.autoWorkEnabled=worldgenVersion>=CAMP_RULES.unbuiltGeneration?false:true; // new villages start with Auto work OFF (Boris 11-30 evening); the HUD toggle turns it on; saves keep their own saved value
    if(this.world.options)this.state.worldOptions=request?.rulersVersion===0?this.world.options:{...this.world.options,rulersVersion:request?.rulersVersion===1?1:2}; // new games carry the rulers lane; 2 adds the society decision layer
    if(request?.musicVersion===1&&this.state.worldOptions)this.state.worldOptions={...this.state.worldOptions,musicVersion:1}; // audio-only marker for gathering music; no sim code reads it
    this.started = true;
    this.awaitingStart = true;
    this.state.paused = true;
    setFlowFieldsEnabled(this,true); // new games only; decodeGame turns this off so old saves keep historic A*
    this.state.trees = this.world.trees.map((t) => ({
      ...t,
      maxAmt: t.maxAmt || t.amount,
      regenT: 0,
      rich: t.rich ?? 1,
    }));
    this.state.stones = this.world.stones.map((t) => ({
      ...t,
      maxAmt: t.maxAmt || t.amount,
      regenT: 0,
      rich: t.rich ?? 1,
    }));
    this.state.forage = this.world.forage.map((t) => ({
      ...t,
      maxAmt: t.maxAmt || t.amount,
      regenT: 0,
      rich: t.rich ?? 1,
    }));
    this.state.fish = this.world.fish.map((t) => ({
      ...t,
      maxAmt: t.maxAmt || t.amount,
      regenT: 0,
      rich: t.rich ?? 1,
    }));
    this.state.copper = this.world.copper.map((t) => ({
      ...t,
      maxAmt: t.maxAmt || t.amount,
      regenT: 0,
      rich: t.rich ?? 1,
    }));
    this.state.iron = this.world.iron.map((t) => ({
      ...t,
      maxAmt: t.maxAmt || t.amount,
      regenT: 0,
      rich: t.rich ?? 1,
    }));
    this.state.nextId =
      Math.max(
        0,
        ...[
          this.state.trees,
          this.state.stones,
          this.state.forage,
          this.state.fish,
          this.state.copper,
          this.state.iron,
        ]
          .flat()
          .map((n) => n.id),
      ) + 1;
    yield 0.2;
    {// Ladder A: tin, brine and silver-lead lodes (src/game/mapgen/ladderNodes.ts); deterministic from the seed, absent on old saves
      const ore=this.lodeGround();const lodes=placeLadderLodes({seed:s,size:this.world.size,waterY:this.world.waterY,height:ore,camps:this.world.camps,
        taken:[...this.state.stones,...this.state.copper,...this.state.iron,...this.state.forage],trees:this.state.trees,firstId:this.state.nextId});
      this.state.lodes=lodes.nodes;this.state.nextId=lodes.nextId;this.state.ladderB=1; // ladder B: pitch pine, hemp and sulphur lodes; real gunpowder
      delete this.state.ladderC;delete this.state.ladderD;delete this.state.ladderE;delete this.state.ladderF;delete this.state.ladderG;delete this.state.future;delete this.state.away;
      if(request?.ladderCVersion===1){ // ladder C (opt-in): woad, murex and marble; own seeded streams, runs after A and B so their sites stay exactly as they were
        const c=placeLadderLodesC({seed:s,size:this.world.size,waterY:this.world.waterY,height:ore,camps:this.world.camps,taken:[...this.state.stones,...this.state.copper,...this.state.iron,...this.state.forage,...lodes.nodes],firstId:this.state.nextId});
        this.state.lodes=[...lodes.nodes,...c.nodes];this.state.nextId=c.nextId;this.state.ladderC=1;
      }
      if(request?.ladderDVersion===1){ // ladder D (opt-in): alum, glass sand and oak galls; own seeded streams after A, B and C so their sites never move
        const d=placeLadderLodesD({seed:s,size:this.world.size,waterY:this.world.waterY,height:ore,camps:this.world.camps,taken:[...this.state.stones,...this.state.copper,...this.state.iron,...this.state.forage,...(this.state.lodes??[])],trees:this.state.trees,firstId:this.state.nextId});
        this.state.lodes=[...(this.state.lodes??[]),...d.nodes];this.state.nextId=d.nextId;this.state.ladderD=1;
      }
      if(request?.ladderEVersion===1||request?.ladderFVersion===1){ // ladder E (ladder F implies it) (opt-in, LATE1): coal seams and the Industrial Age; own seeded stream after A to D so their sites never move
        const e=placeLadderLodesE({seed:s,size:this.world.size,waterY:this.world.waterY,height:ore,camps:this.world.camps,taken:[...this.state.stones,...this.state.copper,...this.state.iron,...this.state.forage,...(this.state.lodes??[])],firstId:this.state.nextId});
        this.state.lodes=[...(this.state.lodes??[]),...e.nodes];this.state.nextId=e.nextId;this.state.ladderE=1;
        if(request?.ladderFVersion===1)this.state.ladderF=1; // ladder F (ELEC1): the Electric Age on top of E; adds no map nodes, so every id and site is exactly as in a ladder E world
      }
      const gold=placeGoldLodes({seed:s,size:this.world.size,waterY:this.world.waterY,height:ore,camps:this.world.camps,
        taken:[...this.state.trees,...this.state.stones,...this.state.copper,...this.state.iron,...this.state.forage,...(this.state.lodes??[])],firstId:this.state.nextId});
      this.state.lodes=[...(this.state.lodes??[]),...gold.nodes];this.state.nextId=gold.nextId;
      if(request?.ladderGVersion===1&&this.state.ladderF===1)openFuture(this); // last, so every earlier site stays where it was
      if(request?.flintVersion===1){const flint=placeFlint({seed:s,world:this.world,height:(x,z)=>this.height(x,z),waterAt:(x,z)=>this.waterAt(x,z),camps:this.world.camps,
        taken:[...this.state.trees,...this.state.stones,...this.state.copper,...this.state.iron,...this.state.forage,...this.state.lodes],firstId:this.state.nextId});
        this.state.lodes=[...this.state.lodes,...flint.nodes];this.state.nextId=flint.nextId;this.state.flint=1;}else delete this.state.flint;
    }
    yield 0.35;
    this.tradeTeam = 1;
    this.looted.clear();
    this.visAge.fill(0);
    this.observedFog = undefined;

    const specRoll = Math.random();
    const folk = [
      ["Dunmere", "#6f6a78"],
      ["Saltborn", "#3a6e92"],
      ["Greyhaven", "#7a7568"],
      ["Mossfall", "#5a7a5c"],
      ["Redcliff", "#c4452a"],
      ["Ashfen", "#3d7a62"],
      ["Harrow", "#8a5a28"],
      ["Kest", "#2f6a6a"],
    ];
    const pickFolk = () => folk.splice((Math.random() * folk.length) | 0, 1)[0];
    const usedNames=new Set<string>();
    this.state.tribes = TEAM_NAMES.slice(0,Math.max(4,...this.world.camps.map(c=>c.team+1))).map((name, i) => {
      const rolled = isRivalTeam(i) ? pickFolk() : null;
      let settlementName=rolled?prehistoricName(s,i*977):name;
      for(let retry=1;usedNames.has(settlementName);retry++)settlementName=prehistoricName(s,i*977+retry*1999);
      usedNames.add(settlementName);
      return {
      id: i,
      animalProcessingVersion:1 as const,
      ...(i===0?{copperMetallurgyVersion:1 as const}:{}),
      name: settlementName,
      short: rolled ? settlementName : TEAM_SHORT[i],
      color: rolled ? rolled[1] : TEAM_COLORS[i],
      // Neighbor settlements are already established, with finite spring stores.
      // This is initial provisioning, never an income bonus or periodic refill.
      food: worldgenVersion>=CAMP_RULES.unbuiltGeneration&&i!==3?120:i === 0 ? 120 : i === 3 ? 0 : 300,
      wood: worldgenVersion>=CAMP_RULES.unbuiltGeneration&&i!==3?58:i === 0 ? 58 : i === 3 ? 0 : 90,
      stone: i === 0 ? 16 : i === 3 ? 0 : 10,
      copper: i === 0 ? 0 : i === 1 ? 4 : 0,
      iron: 0,
      age: 0,
      aggro: i === 3 ? 1 : i>=4 ? .25+Math.random()*.3 : i === 1 ? 0.48 : i === 2 ? 0.34 : 0,
      expand: i>=4 ? .6+Math.random()*.6 : i === 2 ? 1.05 : i === 1 ? 0.72 : 0.5,
      tech: i>=4 ? .45+Math.random()*.4 : i === 2 ? 0.7 : i === 1 ? 0.58 : 0.45,
      lastRaid: i === 0 || i === 3 ? 90 : 42,
      thinkT: 1 + i * 0.4,
      alive: true,
      hostile: i === 3,
      ally: false,
      spec: (i>=4 ? (["food","wood","stone","copper"] as ResKind[])[(s>>>((i-4)*3))%4] : i === 1
        ? specRoll < 0.5
          ? "stone"
          : "copper"
        : i === 2
          ? specRoll < 0.5
            ? "wood"
            : "food"
          : i === 0
            ? "food"
            : "stone") as import("./types").ResKind,
      tradeCd: 0,
      leader: TEAM_NAMES[i],
      leaderTitle: "Chieftain",
      csType: "Settled",
      tension: 0,
      tensionBand: 0,
      spears: i === 0 ? 5 : i === 3 ? 0 : 2,
      bows: i === 0 || i === 2 ? 2 : 0,
      blades: i === 1 ? 1 : 0,
      fallenT: 0,
      };
    });
    this.state.skins=buildSkins(s,this.state.tribes.length,request.skin,request.peopleVersion===1); // every society's own look, fixed for the game (skinState.ts)
    {const pp=this.state.skins.people,ls=this.state.languages;if(pp&&ls)applyPlayerStock(ls.langs,ls.byTeam,pp.stock,this.state.tribes[0]?.name??TEAM_NAMES[0]);} // the chosen people's speech (player team only; absent = seeded default)
    if(request.peopleVersion===1&&this.state.languages)reconcilePeopleSpeech(this.state);
    if(request.peopleVersion===1)nameSocieties(this.state,playerPeopleName(request.skin)); // every people named in its own language, with its own flag and a map colour
    for (const tr of this.state.tribes) {
      if (tr.id === 0 || tr.id === 3) continue;
      const pool = CITY_LEADERS[tr.spec] || CITY_LEADERS.wood;
      const pick = pool[(Math.random() * pool.length) | 0];
      tr.leader = pick.name;
      tr.leaderTitle = pick.title;
      tr.csType = pick.csType;
    }
    this.state.yearOffset = [0.1, 0.34, 0.6][(Math.random() * 3) | 0];
    this.state.raidWave = 0;

    for (const generatedCamp of this.world.camps) {
      const hall = worldgenVersion>=CAMP_RULES.unbuiltGeneration?null:this.addStartingBuilding("townhall", generatedCamp.x, generatedCamp.z, generatedCamp.team);
      if (!hall && worldgenVersion<CAMP_RULES.unbuiltGeneration) continue;
      const camp = { ...generatedCamp, x: hall?.x??generatedCamp.x, z: hall?.z??generatedCamp.z };
      const hutOff =
        camp.team === 1
          ? [
              [10, 5],
              [-7, -6],
              [4, 11],
            ]
          : camp.team === 2
            ? [
                [-9, 8],
                [11, -3],
                [-5, -9],
              ]
            : [
                [-8, 6],
                [8, 5],
                [-3, 10],
              ];
      const nHuts = camp.team === 0 ? 1 : 2;
      for (let i = 0; i < nHuts; i++) {
        const ox = hutOff[i][0] + (Math.random() - 0.5) * 3;
        const oz = hutOff[i][1] + (Math.random() - 0.5) * 3;
        if(worldgenVersion<CAMP_RULES.unbuiltGeneration)this.addStartingBuilding("hut", camp.x + ox, camp.z + oz, camp.team);
      }
      if (camp.team !== 0) {
        const lx = camp.team === 1 ? 9 : -10;
        const lz = camp.team === 1 ? -7 : 6;
        if(worldgenVersion<CAMP_RULES.unbuiltGeneration)this.addStartingBuilding("lumber", camp.x + lx, camp.z + lz, camp.team);
        const bx = camp.team === 1 ? -9 : 10;
        const bz = camp.team === 1 ? 8 : -8;
        if(worldgenVersion<CAMP_RULES.unbuiltGeneration)this.addStartingBuilding("barracks", camp.x + bx, camp.z + bz, camp.team);
      }

      const nWork = camp.team === 0 || camp.team === 2 ? 3 : 2;
      for (let i = 0; i < nWork; i++) {
        const a = (i / nWork) * Math.PI * 2;
        const u = this.spawnUnit(
          "worker",
          camp.x + Math.cos(a) * 5,
          camp.z + Math.sin(a) * 5 - 3,
          camp.team,
        );
        u.order = "idle";
      }
      if (camp.team === 1) {
        this.spawnUnit("worker", camp.x + 6, camp.z + 2, camp.team);
        this.spawnUnit("worker", camp.x - 5, camp.z + 5, camp.team);
        this.spawnUnit("worker", camp.x + 3, camp.z - 6, camp.team);
        if(worldgenVersion<CAMP_RULES.unbuiltGeneration)this.addStartingBuilding("cairn", camp.x + 12, camp.z - 6, camp.team);
      } else if (camp.team === 2 || camp.team>=4) {
        this.spawnUnit("worker", camp.x - 5, camp.z - 3, camp.team);
        this.spawnUnit("worker", camp.x + 5, camp.z - 4, camp.team);
        this.spawnUnit("worker", camp.x - 3, camp.z + 6, camp.team);
        if(worldgenVersion<CAMP_RULES.unbuiltGeneration)this.addStartingBuilding("grove", camp.x - 11, camp.z + 7, camp.team);
      } else {
        this.spawnUnit("worker", camp.x + 4, camp.z - 5, camp.team);
        this.spawnUnit("worker", camp.x - 5, camp.z - 4, camp.team);
      }
      if (isRivalTeam(camp.team)) {
        const chief = this.spawnUnit("leader", camp.x + 2.2, camp.z + 1.4, camp.team);
        chief.order = "hold";
      }
    }

    yield 0.5;
    const startingResourceSpot=(x:number,z:number)=>{
      for(const r of [0,4,8,12,18,24])for(let i=0;i<(r?16:1);i++){
        const a=i*Math.PI/8,sx=x+Math.sin(a)*r,sz=z+Math.cos(a)*r;
        if(this.height(sx,sz)<this.waterAt(sx,sz)+.4||worldgenVersion>=8&&!dryTreeRoot((x,z)=>this.height(x,z),sx,sz,this.waterAt(sx,sz)-this.world.waterY+this.world.baseWaterY))continue;
        if(this.state.buildings.some(b=>b.hp>0&&Math.abs(sx-b.x)<b.w*.5+2&&Math.abs(sz-b.z)<b.d*.5+2))continue;
        if([...this.state.trees,...this.state.forage].some(n=>n.amount>0&&Math.hypot(n.x-sx,n.z-sz)<1.8))continue;
        return {x:sx,z:sz};
      }
      return null;
    };
    for (const camp of this.world.camps) {
      if (camp.team === 0) continue;
      const hx = camp.x;
      const hz = camp.z;
      const nExtra = 4;
      for (let i = 0; i < nExtra; i++) {
        const spot=startingResourceSpot(hx-8-(i%3)*2.4,hz-9-Math.floor(i/3)*2.2);if(!spot)continue;
        const {x,z}=spot;
        this.state.forage.push({
          id: this.id(),
          kind: "forage",
          x,
          z,
          y: this.height(x, z),
          amount: 12,
          maxAmt: 12,
          regenT: 0,
          scale: 1,
          rich: 0.85 + Math.random() * 0.4,
        });
      }
      for (let i = 0; i < nExtra; i++) {
        const spot=startingResourceSpot(hx+10+(i%3)*2.6,hz-7-Math.floor(i/3)*2.4);if(!spot)continue;
        const {x,z}=spot;
        this.state.trees.push({
          id: this.id(),
          kind: "tree",
          x,
          z,
          y: this.height(x, z),
          amount: 12,
          maxAmt: 12,
          regenT: 0,
          scale: 1,
          rich: 0.8 + Math.random() * 0.45,
        });
      }
    }

    // Initial structures predate supplemental resources. Relocate covered
    // natural nodes once during world creation, never during saved-game play.
    for(const n of [...this.state.trees,...this.state.forage]){
      if(!this.state.buildings.some(b=>this.solidBuilding(b)&&Math.abs(n.x-b.x)<b.w*.4&&Math.abs(n.z-b.z)<b.d*.4))continue;
      const spot=startingResourceSpot(n.x,n.z);if(spot){n.x=spot.x;n.z=spot.z;n.y=this.height(n.x,n.z);}
    }
    yield 0.6;
    this.spawnRegions();
    yield 0.65;
    // Existing neighbors begin with a worked landscape and protected stores.
    // These are generated starting assets, not supplies granted during play.
    for (const camp of this.world.camps.filter(c=>worldgenVersion<CAMP_RULES.unbuiltGeneration&&isRivalTeam(c.team))) {
      for (const type of ["warehouse","warehouse","farm","farm","farm"] as BldType[]) {
        const spot=this.findOpenSpot(camp.x,camp.z,type,camp.team);
        if(spot)this.state.buildings.push(this.makeBld(type,spot.x,spot.z,camp.team));
      }
    }
    this.state.richRes = (["food", "wood", "stone"] as ResKind[])[(Math.random() * 3) | 0];
    initializeCultivation(this);
    yield 0.7;
    yield* scaleSteps(this.warmTerrainWalkSteps(),0.7,0.75);
    this.spawnWildlife();
    yield 0.75;
    this.rebuildWalk();
    yield 0.8;
    establishRaiderCamps(this);
    yield 0.85;
    this.rebuildWalk();
    yield 0.9;
    // Starting landscape is assembled before people receive their final positions.
    // Residents need a dry walk cell connected to their hearth, including when
    // a newly generated hearth moved away from an unusable cliff or shoreline.
    for(const u of this.state.units){
      if(u.team===0&&this.state.autoWorkEnabled===false){u.order="hold";u.node=null;u.job=null;u.jobLock=false;u.workReason="Waiting for your orders · Auto work is off";}
      const home=this.campOf(u.team);
      if(this.walkable(u.x,u.z)&&this.workBoard.connected(this,u.x,u.z,home.x,home.z)&&!this.state.buildings.some(b=>this.solidBuilding(b)&&Math.abs(u.x-b.x)<b.w*.4+u.r&&Math.abs(u.z-b.z)<b.d*.4+u.r))continue;
      search:for(let radius=1;radius<=16;radius++)for(let i=0;i<24;i++){
        const x=u.x+Math.sin(i*Math.PI/12)*radius,z=u.z+Math.cos(i*Math.PI/12)*radius;
        if(!this.walkable(x,z)||!this.workBoard.connected(this,x,z,home.x,home.z)||this.state.buildings.some(b=>this.solidBuilding(b)&&Math.abs(x-b.x)<b.w*.4+u.r&&Math.abs(z-b.z)<b.d*.4+u.r))continue;
        u.x=x;u.z=z;u.y=this.height(x,z);u.tx=x;u.tz=z;break search;
      }
    }
    yield 0.92;
    this.vision.fill(0);
    this.observedFog = undefined;
    this.territory.fill(255);
    this.chopMarks.clear();
    const home = this.campOf(0);
    this.stampVision(home.x, home.z, 26, 1);
    this.updateVision(0);
    if(worldgenVersion>=10)initializeSurvival(this);
    initializeDifficultyOpening(this);
    enableRivalCompetence(this); // new worlds roll each rival's abilities from the seed; saves without the field keep uniform rivals
    for(const t of this.state.tribes)if(isRivalTeam(t.id))t.food=Math.max(t.food,Math.ceil(foodDemand(this,t.id)*RIVAL_FIRST_HARVEST_SECONDS)); // enough to reach the first autumn harvest
    if(worldgenVersion>=14)initializeWildPlants(this);
    yield 0.95;
    initializeSheep(this);
    initializeHorses(this);
    initializeCattle(this);
    initializeBiomeFauna(this);
    initializeMegafauna(this);
    initializeStartingClothes(this);
    if(request.startAge||request.raiders||request.lastAge!==undefined||request.others&&request.others!=='same')settleWorld(this,request);else delete this.state.lastAge;
    this.banner("C selects a gatherer · ] finds resources · R gives an order", 4.5);
  }

  /** Relocate the unbuilt camp to the best nearby scenic town-hall site (GW-15). */
  applyScenicHallSuggestion(){
    if((this.state.worldgenVersion??1)<CAMP_RULES.unbuiltGeneration)return null;
    if(this.state.buildings.some(b=>b.team===0&&b.type==='townhall'&&b.hp>0))return null;
    const report=scenicStartReport(this);if(!report?.bestNearby)return report??null;
    const p=report.bestNearby;
    this.state.campSites=[{team:0,x:p.x,z:p.z}];
    for(const u of this.state.units){
      if(u.team!==0||u.hp<=0)continue;
      u.order='move';u.tx=p.x+(Math.random()-.5)*6;u.tz=p.z+(Math.random()-.5)*6;
    }
    return report;
  }

  enterIsland() {
    this.awaitingStart = false;
    this.state.paused = false;
    this.state.founding = false;
    // Player starts only: node:test and testMode leave the generated camp in place
    // (units and cache stay together). enterAsBand still applies the scenic pick.
    const underTest=this.testMode||(typeof process!=='undefined'&&!!process.env?.NODE_TEST_CONTEXT);
    // V20 already ranks physical starts. Moving only the cache after spawning
    // would focus the camera on unseen land and send the band away unasked.
    if(!underTest&&(this.state.worldgenVersion??1)<20)this.applyScenicHallSuggestion();
    this.banner("C selects a gatherer · ] finds resources · R gives an order", 4.2);
  }

  enterAsBand() {
    this.enterIsland();
    for (const b of this.state.buildings) {
      if (b.team === 0 && (b.type === "townhall" || b.type === "hut")) b.hp = 0;
    }
    this.state.walkDirty = true;
    const camp=isStoneCamp(this.state);
    this.state.founding = !camp;
    this.state.placing = camp?"hearth":"townhall";
    const scenic=this.applyScenicHallSuggestion();
    const home = this.campOf(0);
    for (const u of this.state.units) {
      if (u.team !== 0 || u.hp <= 0) continue;
      u.order = "move";
      u.tx = home.x + (Math.random() - 0.5) * 6;
      u.tz = home.z + (Math.random() - 0.5) * 6;
    }
    if(camp){this.banner(stoneProgress(this,0).next,5);return;}
    this.banner(scenic?.bestNearby?"The band is walking toward a fine view. Plant the hall on open ground nearby.":"The band is still walking. Plant the hall on berries or timber.", 5);
  }

  nearClump(x: number, z: number) {
    let trees = 0;
    let stones = 0;
    let food = 0;
    let ore = 0;
    for (const n of this.state.trees) if (n.amount > 0 && Math.hypot(n.x - x, n.z - z) < 20) trees++;
    for (const n of this.state.stones)
      if (n.amount > 0 && Math.hypot(n.x - x, n.z - z) < 18) stones++;
    for (const n of this.state.forage)
      if (n.amount > 0 && Math.hypot(n.x - x, n.z - z) < 16) food++;
    for (const n of this.state.copper)
      if (n.amount > 0 && Math.hypot(n.x - x, n.z - z) < 16) ore++;
    for (const n of this.state.iron) if (n.amount > 0 && Math.hypot(n.x - x, n.z - z) < 16) ore++;
    return trees >= 5 || stones >= 2 || food >= 3 || ore >= 2;
  }

  makeBld(type: BldType, x: number, z: number, team: number, y?: number,span?:BridgeSpan): Building {
    const d = BUILDINGS[type];
    const bridge=type==="bridge"?attachBridgeTechnique(this,team,span??planTeamBridge(this,team,x,z)):null;
    const hp = bridge?Math.round(d.hp*bridgeHpMultiplier(bridge)):d.hp;
    if(bridge){x=(bridge.ax+bridge.bx)/2;z=(bridge.az+bridge.bz)/2;}
    return shapeBuilding({
      id: this.id(),
      kind: "building",
      type,
      team,
      x,
      y: bridge?bridgeHeight(this,bridge,x,z):y ?? this.height(x, z),
      z,
      bridge: bridge || undefined,
      w: bridge?Math.abs(bridge.bx-bridge.ax)+5.2:d.w,
      d: bridge?Math.abs(bridge.bz-bridge.az)+5.2:d.d,
      hp,
      maxHp: hp,
      ...(supportsEraUpgrade(type)?{fabric:newBuildingFabric(Math.min(10,this.state.tribes[team]?.age??this.state.age),hp)}:{}),
      selected: false,
      queue: [],
      rally: null,
      cd: 0,
      build: 1,
      reclaimed: false,
      ...(type==="farm"?{cerealProcessingVersion:1 as const}:{}),
    });
  }

  finished(b: Building) {
    return b.hp > 0 && b.build >= 1;
  }

  spawnUnit(type: UnitType, x: number, z: number, team: number): Unit {
    const d = UNITS[type];
    // Recruitment and initial camp layouts must never place people inside walls.
    const free = (px: number, pz: number) =>
      this.withinWorld(px, pz, 1) &&
      this.height(px, pz) > this.waterAt(px,pz) + 0.3 &&
      !this.state.buildings.some(
        (b) =>
          this.solidBuilding(b) &&
          Math.abs(px - b.x) < b.w * 0.4 + d.r + 0.8 &&
          Math.abs(pz - b.z) < b.d * 0.4 + d.r + 0.8,
      );
    if (!free(x, z)) {
      const originX = x,
        originZ = z;
      search: for (let radius = 2; radius <= 40; radius += 2) {
        for (let step = 0; step < 24; step++) {
          const a = (step * Math.PI) / 12,
            px = originX + Math.cos(a) * radius,
            pz = originZ + Math.sin(a) * radius;
          if (free(px, pz)) {
            x = px;
            z = pz;
            break search;
          }
        }
      }
    }
    const tribe = this.state.tribes[team];
    const mul = AGE_STAT[tribe?.age ?? 0];
    const u: Unit = shapeUnit({
      id: this.id(),
      kind: "unit",
      type,
      team,
      x,
      y: this.height(x, z),
      z,
      vx: 0,
      vz: 0,
      facing: 0,
      hp: Math.round(d.hp * mul),
      maxHp: Math.round(d.hp * mul),
      speed: d.speed,
      range: d.range,
      dmg: d.dmg * mul,
      rof: d.rof,
      cd: 0,
      r: d.r,
      selected: false,
      order: team===0&&this.state.autoWorkEnabled===false?"hold":"idle",
      tx: x,
      tz: z,
      job: null,
      node: null,
      gatherT: 0,
      carry: 0,
      carryType: null,
      target: null,
      wanderT: 2,
      aggroT: 20 + Math.random() * 20,
      stride: Math.random() * Math.PI * 2,
      trade: null,
      tradeTeam: 0,
      ageT: (18 + Math.random() * 24) * LIFE_YEAR_SECONDS,
      jobLock: false,
      huntOnly: false,
      stuckT: 0,
      pillage: -1,
      stature: 0.86 + Math.random() * 0.3,
      tint: Math.random(),
      militia: false,
    });
    u.stature = predisposition(u).size;
    if (team === 1 && type !== "worker") {
      u.hp = Math.round(u.hp * 1.15);
      u.maxHp = u.hp;
      u.dmg *= 1.08;
    }
    if (team === 2) {
      if (type === "worker") u.speed *= 1.1;
      if (type === "archer") u.range += 2;
    }
    if(SHIELD_BEARERS.has(type)||team===3&&type==='spearman'&&u.id%5<2)u.shield={kind:shieldOfAge(this.tribe(team)?.age??0),condition:1};
    if(team!==3)u.homeHall=residentHall(this,u);
    u.name=citizenName(this.state.seed,u.id,team);
    {const age=this.tribe(team)?.age??0;if(age>=3){const n=nameOfAge(u.name,societyPhonologyOf(this.state.seed,team),age,this.state.seed,u.id);if(!this.state.units.some(o=>o.team===team&&o.name===n))u.name=n;}}
    u.sex=scarcerSex(this.state.units,team,u.id); // whoever comes is of the sex their people has fewer of
    this.state.units.push(u);
    return u;
  }

  tribe(team: number) {
    return this.state.tribes[team];
  }

  popCap(team = 0) {
    let cap = (this.state.worldgenVersion??1)>=CAMP_RULES.unbuiltGeneration?CAMP_RULES.peopleSupported:0;
    for (const b of this.state.buildings) {
      if (this.finished(b) && b.team === team) cap += buildingHousingPlaces(b);
    }
    return cap;
  }

  popNow(team = 0) {
    let n = 0;
    for (const u of this.state.units) if (u.team === team && u.hp > 0 && u.type !== "leader") n++;
    return n;
  }

  queued(team = 0) {
    let n = 0;
    for (const b of this.state.buildings) {
      if (b.team === team && this.finished(b)) for(const q of b.queue)if(!q.recruit)n++;
    }
    return n;
  }

  canAfford(team: number, cost: Cost) {
    const t = this.tribe(team);
    if (!t) return false;
    return (
      (t.seeds || 0) >= (cost.seeds || 0) &&
      t.food >= (cost.food || 0) &&
      t.wood >= (cost.wood || 0) &&
      t.stone >= (cost.stone || 0) &&
      t.copper >= (cost.copper || 0) &&
      t.iron >= (cost.iron || 0)
    );
  }

  spend(team: number, cost: Cost) {
    const t = this.tribe(team);
    if (!t) return;
    t.seeds = Math.max(0,(t.seeds || 0)-(cost.seeds || 0));
    t.food -= cost.food || 0;
    t.wood -= cost.wood || 0;
    t.stone -= cost.stone || 0;
    t.copper -= cost.copper || 0;
    t.iron -= cost.iron || 0;
  }

  hasBld(team: number, type: BldType) {
    return this.state.buildings.some((b) => b.team === team && b.type === type && this.finished(b));
  }

  gatherMul(team: number) {
    let m = 1;
    if (this.hasBld(team, "market")) m *= 0.88;
    if (this.state.weather === "frost") m *= 1.22;
    if (this.state.weather === "storm") m *= 1.24;
    if (this.state.weather === "rain") m *= 0.92;
    if (this.state.weather === "golden") m *= 0.9;
    if (this.state.weather === "flood") m *= 1.18;
    if (this.state.weather === "drought") m *= 1.16;
    for (const tr of this.state.tribes) {
      if (tr.ally && !tr.hostile && tr.id !== 0 && tr.id !== 3) m *= 0.94;
    }
    return m;
  }

  dmgMul(team: number, x?: number, z?: number) {
    let m = (this.hasBld(team, "forge") ? 1.12 : 1) * governanceDmgMul(this, team) * soldierHeart(this, team);
    if (team === 0) {
      for (const p of this.state.agePicks) if (p === "army") m *= 1.08;
    }
    if (x != null && z != null) {
      const reg = this.regionAt(x, z);
      if (reg && reg.owner === team) m *= 1.16;
    }
    return m;
  }

  hpMul(team: number) {
    let m = 1;
    if (team === 0) {
      for (const p of this.state.agePicks) if (p === "army") m *= 1.1;
    }
    return m;
  }

  thinStoresNoticeAt = 0;
  /** Routine work Auto arranges by itself is seen in the village, not announced. */
  private hushed=0;
  quietly<T>(work:()=>T):T{this.hushed++;try{return work();}finally{this.hushed--;}}
  get quiet(){return this.hushed>0;}
  banner(text: string, t = 2) {
    if(this.hushed>0)return;
    this.state.banner = eraText(text, this.state.tribes?.[0]?.age ?? this.state.age);
    this.state.bannerT = t;
  }

  addFloater(x: number, y: number, z: number, text: string, color: string) {
    if (this.state.floaters.length > 36) this.state.floaters.splice(0, 8);
    this.state.floaters.push({ x, y, z, text, color, life: 1.4, max: 1.4 });
  }

  // Particle lifetimes use presentation time. Hitting the particle cap must
  // never change the random sequence used by foraging, combat or weather.
  private readonly burstRandom = mulberry32(0x6b31e57a);
  addBurst(x: number, y: number, z: number, color: string, n = 8) {
    if (this.state.particles.length > 160) return;
    const count = Math.min(n, 160 - this.state.particles.length);
    for (let i = 0; i < count; i++) {
      this.state.particles.push({
        x,
        y,
        z,
        vx: (this.burstRandom() - 0.5) * 4,
        vy: 2 + this.burstRandom() * 3,
        vz: (this.burstRandom() - 0.5) * 4,
        life: 0.5 + this.burstRandom() * 0.4,
        max: 0.8,
        r: 0.08 + this.burstRandom() * 0.08,
        color,
      });
    }
  }

  solidBuilding(b: Building) {
    return b.hp > 0 && !pendingSitePreparation(b) && !b.plannedCost && !(b.type === "gate" && b.gateOpen) && !b.crossing && !["trainingGround", "threshingFloor", "trench", "moat", "farm", "pen", "quarry", "dock", "bridge", "lumber", "grove", "cairn", "cornerstone", "snare", "stakePit", "graves", "vineyard"].includes(b.type);
  }

  /** The terrain-only walk raster for rows iz0..iz1-1 into `out`, at the current sea level, cuts and decks (buildings are rasterized afterwards). Shared by rebuildWalk and the tide warm-up. */
  /** World creation: rasterize the static terrain walk grid in row slices and seed the terrain-walk cache with it, so the rebuildWalk() that follows is a cache hit instead of one long task. The grid is the one rebuildWalk would have built (same rows, same sampler). */
  *warmTerrainWalkSteps():Steps<void>{
    bindLocalWaterChanges(this);
    this.bridges=this.state.buildings.filter(b=>b.type==="bridge"&&this.finished(b)&&b.bridge);
    const WALK=walkCells(this.world.size),grid=new Uint8Array(WALK*WALK),rows=Math.max(1,Math.ceil(WALK/48));
    for(let row=0;row<WALK;row+=rows){this.rasterTerrainWalk(grid,row,Math.min(WALK,row+rows));yield row/WALK;}
    terrainWalkBase(this,()=>grid);
  }
  /** How far the ground must stand above the water to be walked on; below nought where people wade. */
  get wades(){return this.state?.worldOptions?.flowFieldVersion===1&&!this.fieldOnly;}
  private get dryBy(){return this.wades?-WADE.depth:WALK_CLEARANCE;}
  rasterTerrainWalk(out:Uint8Array,iz0:number,iz1:number,bounds?:{higher?:Uint8Array;lower?:Uint8Array}){
    const clear=this.dryBy,WALK = walkCells(this.world.size), cell = ((this.world.size/2) * 2) / WALK;
    // Custom worlds can supply stateful samplers. Keep their full sequence of
    // height and water calls, including the original centre and failed edges.
    const nativeSamplers=this.travelHeight===Game.prototype.travelHeight&&this.height===Game.prototype.height&&
      this.waterAt===Game.prototype.waterAt&&this.withinWorld===Game.prototype.withinWorld&&this.finished===Game.prototype.finished;
    const offsets=[-.48,0,.48],pad=BRIDGE_WIDTH+cell;
    for (let iz = iz0; iz < iz1; iz++) {
      const z = -(this.world.size/2) + (iz + 0.5) * cell;
      // A deck lies within half its width of the segment. Allow a full width
      // plus one cell for the east/north slope and all eight footprint samples.
      // No index persists across slices, tide changes or destroyed crossings.
      let left=Infinity,right=-Infinity;
      if(nativeSamplers)for(const b of this.bridges){
        const span=b.bridge!;
        if(z<Math.min(span.az,span.bz)-pad||z>Math.max(span.az,span.bz)+pad)continue;
        left=Math.min(left,span.ax,span.bx);right=Math.max(right,span.ax,span.bx);
      }
      left-=pad;right+=pad;
      for (let ix = 0; ix < WALK; ix++) {
        const x = -(this.world.size/2) + (ix + 0.5) * cell;
        const ground=nativeSamplers&&(x<left||x>right);
        // Fixed ground and slope: dry at higher water stays dry, blocked at
        // lower water stays blocked. Always resample decks and their margins.
        if(ground&&bounds){
          const i=iz*WALK+ix;
          if(bounds.higher?.[i]===1){out[i]=1;continue;}
          if(bounds.lower?.[i]===0){out[i]=0;continue;}
        }
        const h = ground?this.height(x,z):this.travelHeight(x,z);
        let ok = h >= this.waterAt(x,z) + clear && this.withinWorld(x, z, 1.5);
        // A finished deck cell is judged by the deck alone: its cross-axis neighbour is river bed, not a cliff to step down.
        if (ok && (ground||!(this.bridges.length&&this.bridges.some(b=>onBridge(b.bridge!,x,z))))) {
          const hE = ground?this.height(x+cell,z):this.travelHeight(x+cell,z);
          const hN = ground?this.height(x,z+cell):this.travelHeight(x,z+cell);
          if (Math.abs(h - hE) > 2.45 || Math.abs(h - hN) > 2.45) ok = false;
          // The centre already passed the same clearance check. Any failed
          // bank sample excludes the cell, regardless of the remaining edges.
          if(ok&&this.world.waterHeights){
            footprint: for(const dz of offsets)for(const dx of offsets){
              if(nativeSamplers&&dx===0&&dz===0)continue;
              const px=x+dx*cell,pz=z+dz*cell;
              if((ground?this.height(px,pz):this.travelHeight(px,pz))<this.waterAt(px,pz)+clear){
                ok=false;
                if(nativeSamplers)break footprint;
                break;
              }
            }
          }
        }
        out[iz * WALK + ix] = ok ? 1 : 0;
      }
    }
  }

  rebuildWalk() {
    bindLocalWaterChanges(this);
    const before=this.paths.size?this.walk.slice():null,wasRevision=this.navRevision,decks=this.bridges.length;
    this.navRevision++;
    const stood=this.bridges;this.bridges=this.state.buildings.filter(b=>b.type==="bridge"&&this.finished(b)&&b.bridge);
    const WALK = walkCells(this.world.size);
    if (this.walk.length !== WALK * WALK) this.walk = new Uint8Array(walkCells(this.world.size) ** 2);
    const cell = ((this.world.size/2) * 2) / WALK;
    const terrainBase=terrainWalkBase(this,bounds=>{
      this.rasterTerrainWalk(this.walk,0,WALK,bounds);
      return this.walk.slice();
    });
    this.walk.set(terrainBase);
    // Rasterize each footprint once instead of checking every building against
    // every terrain cell. Keep the exact original center/strict-edge rule.
    for(const b of this.state.buildings){
      if(!this.solidBuilding(b))continue;
      const rx=b.w*.4+.75,rz=b.d*.4+.75;
      const x0=Math.max(0,Math.floor((b.x-rx+(this.world.size/2))/cell)),x1=Math.min(WALK-1,Math.floor((b.x+rx+(this.world.size/2))/cell));
      const z0=Math.max(0,Math.floor((b.z-rz+(this.world.size/2))/cell)),z1=Math.min(WALK-1,Math.floor((b.z+rz+(this.world.size/2))/cell));
      for(let iz=z0;iz<=z1;iz++)for(let ix=x0;ix<=x1;ix++){
        const x=-(this.world.size/2)+(ix+.5)*cell,z=-(this.world.size/2)+(iz+.5)*cell;
        if(Math.abs(b.x-x)<rx&&Math.abs(b.z-z)<rz)this.walk[iz*WALK+ix]=0;
      }
    }
    if(this.state.away)closeStrangeGround(this,this.walk,WALK);
    this.state.walkDirty = false;
    for(const b of stood)if(b.hp<=0&&!this.bridges.includes(b))dropBridge(this,b);
    if(before&&before.length===this.walk.length&&decks===this.bridges.length)this.keepUntouchedRoutes(before,wasRevision,WALK,cell);
  }

  /** A new wall or a shut gate concerns those whose way leads through it, not everybody: the others walk on, instead of the whole world stopping to ask the way again. */
  private keepUntouchedRoutes(before:Uint8Array,revision:number,WALK:number,cell:number){
    const shut=new Set<number>();let opened=false;
    for(let i=0;i<before.length;i++)if(before[i]!==this.walk[i]){if(this.walk[i])opened=true;else{shut.add(i);if(shut.size>600)return;}}
    const half=this.world.size/2,near=(x:number,z:number)=>{const ix=Math.floor((x+half)/cell),iz=Math.floor((z+half)/cell);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)if(shut.has((iz+a)*WALK+ix+b))return true;return false;};
    const at=new Map<number,Unit>();if(shut.size)for(const u of this.state.units)at.set(u.id,u);
    routes:for(const [id,route] of this.paths){
      if(route.revision!==revision||route.failed&&opened)continue;
      if(shut.size&&!route.failed){
        const u=at.get(id);if(!u)continue;let x=u.x,z=u.z;
        for(const p of route.points){const d=Math.hypot(p.x-x,p.z-z),n=Math.max(1,Math.ceil(d/cell));for(let i=0;i<=n;i++)if(near(x+(p.x-x)*i/n,z+(p.z-z)*i/n))continue routes;x=p.x;z=p.z;}
      }
      route.revision=this.navRevision;
    }
  }

  /** Permanent cuts are append-only within a world; reset/load changes world identity. */
  terrainRevision(){return (this.state.excavations?.length||0)+(this.state.levels?.length||0);}

  /** Read-only diagnostic; observing it never spends path searches. */
  navigationBudgetRemaining(){return this.navBudget;}

  navigationRevision() {
    return this.navRevision;
  }

  /** Read existing waypoints for diagnostics; never plans or advances a route. */
  peekMovementRoute(id:number):Readonly<{tx:number;tz:number;revision:number;failed:boolean;points:ReadonlyArray<Readonly<{x:number;z:number}>>}>|undefined {return this.paths.get(id);}

  /** PERF1: travelHeight when the caller already holds the bridge-free ground height at (x,z). */
  travelHeightFrom(x:number,z:number,base:number) {
    for(const b of this.bridges)if(this.finished(b)&&b.bridge&&onBridge(b.bridge,x,z))return bridgeHeight(this,b.bridge,x,z);
    return base;
  }

  walkable(x: number, z: number) {
    if (!this.withinWorld(x, z, 1.2)) return false;
    if (!this.bridges.length) { // PERF2: without decks the answer needs the grid cell to be open as well, so a closed cell skips the height and water lookups
      const WALK = this.walkW, cell = this.world.size / WALK;
      const ix = Math.max(0, Math.min(WALK - 1, Math.floor((x + (this.world.size/2)) / cell)));
      const iz = Math.max(0, Math.min(WALK - 1, Math.floor((z + (this.world.size/2)) / cell)));
      if (this.walk[iz * WALK + ix] !== 1) return false;
    }
    return this.walkableFrom(x, z, this.travelHeight(x, z), this.waterAt(x,z));
  }

  /** PERF1: walkable() for callers that already hold travelHeight(x,z) and waterAt(x,z) and have checked withinWorld(x,z,1.2). */
  walkableFrom(x: number, z: number, th: number, wa: number) {
    if (th < wa + this.dryBy) return false;
    // A deck edge can share a coarse cell with water; physical deck points remain safe.
    if(this.bridges.some(b=>this.finished(b)&&b.bridge&&onBridge(b.bridge,x,z)))return true;
    const WALK = this.walkW;
    const cell = ((this.world.size/2) * 2) / WALK;
    const ix = Math.max(0, Math.min(WALK - 1, Math.floor((x + (this.world.size/2)) / cell)));
    const iz = Math.max(0, Math.min(WALK - 1, Math.floor((z + (this.world.size/2)) / cell)));
    return this.walk[iz * WALK + ix] === 1;
  }

  canStep(u: Unit, x: number, z: number) {
    if (!this.withinWorld(x, z, 1)) return false;
    if(this.state.forces&&this.bridges.length&&bridgeStepRefused(this,u,x,z))return false; // F1: closed or under-rated bridge deck
    const h = u.hullRecovery?recoverySurfaceHeight(this,x,z):canoeHeight(this,u,x,z);
    if(u.boat?.phase==='aboard'&&this.height(x,z)>=this.waterAt(x,z)+.3)return false;
    if ((!u.hullRecovery&&u.haulage!=="canoe"&&h < this.waterAt(x,z) + this.dryBy) || u.boat?.phase!=='aboard'&&Math.abs(h - u.y) > MAX_STEP_HEIGHT) return false;
    for (const b of nearbyStepBuildings(this,x,z,u.r,this.navRevision)) {
      const w = b.w * 0.4 + u.r,
        d = b.d * 0.4 + u.r;
      const depth = Math.min(w - Math.abs(x - b.x), d - Math.abs(z - b.z));
      if (depth <= 0 || !this.solidBuilding(b)) continue;
      const old = Math.min(w - Math.abs(u.x - b.x), d - Math.abs(u.z - b.z));
      if (old <= 0 || depth >= old) return false;
    }
    return true;
  }

  nearestWalk(u: Unit, x: number, z: number) {
    // From afar the ground is judged where it lies. Measured against the height the walker stands at now, a tree up the slope had another
    // nearest place at every step, and people went to and fro below it for twenty minutes.
    const far=Math.hypot(x-u.x,z-u.z)>3.2,b=far?{...u,x,z,y:this.travelHeight(x,z)}:u,land=far&&u.haulage!=="canoe"&&!u.boat&&!u.hullRecovery;
    const good=(px:number,pz:number)=>this.walkable(px,pz)&&this.workBoard.connected(this,u.x,u.z,px,pz);let spare:{x:number;z:number}|null=null;
    if (this.canStep(b, x, z)) { if(!land||good(x,z))return { x, z }; spare={x,z}; }
    for (const dist of [1.6, 2.8, 4.2, 6]) {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const tx = x + Math.sin(a) * dist;
        const tz = z + Math.cos(a) * dist;
        if (this.canStep(b, tx, tz) && Math.abs(this.height(tx, tz) - b.y) < 2.2) {
          if(!land||good(tx,tz))return { x: tx, z: tz };
          spare??={x:tx,z:tz};
        }
      }
    }
    return spare??{x,z};
  }

  settlementIssue(type: BldType, x: number, z: number, team = 0): string | null {
    if (team !== 0 || (type !== "townhall" && type !== "cornerstone")) return null;
    const settlements = this.state.buildings.filter(
      (b) => b.team === team && b.hp > 0 && (b.type === "townhall" || b.type === "cornerstone"),
    );
    const hall = settlements.find((b) => b.type === "townhall");
    if(type==="townhall"&&hall){
      if(!this.state.settlements&&settlements.filter(b=>b.type==="townhall").length>=5)return "Five settlements need regional administration before further expansion";
      {const near=roomIssue(this,team,'townhall',{x,z},75);if(near)return near;}
    }
    if (type === "cornerstone") {
      if (!hall || !this.finished(hall)) return "Plant the home hall first";
      return roomIssue(this,team,'cornerstone',{x,z},SETTLEMENT_GAP);
    }
    // A real nomadic camp is already a supplied settlement anchor. A first
    // hall there still needs valid terrain, clearance and builders below.
    const camp=this.campOf(team);
    if(type==='townhall'&&(hall||Math.hypot(x-camp.x,z-camp.z)<=24))return null;
    return this.nearClump(x, z) ? null : "Plant beside a clump — berries, timber, stone, or ore";
  }

  cornerstoneAt(x: number, z: number, team: number) {
    return this.state.buildings.find(
      (b) => b.team === team && b.type === "cornerstone" && this.finished(b) &&
        Math.hypot(b.x - x, b.z - z) <= CORNERSTONE_R,
    );
  }

  /** Shared by player placement, generated villages and arriving founders. */
  dryFoundation(type: BldType, x: number, z: number, margin = 0, size?:PlotSize) {
    const d = size??BUILDINGS[type];
    if (!this.withinWorld(x, z, Math.max(d.w, d.d) * 0.5 + margin + 1)) return false;
    const nx=Math.max(4,Math.ceil(d.w/2)),nz=Math.max(4,Math.ceil(d.d/2));
    const shallows=type==='palisade'; // stakes are driven into a boggy bank or the shallows, so a wall can run down to deep water without a gap
    for (let iz = 0; iz <= nz; iz++) for (let ix = 0; ix <= nx; ix++) {
      const px = x - d.w / 2 - margin + ix * (d.w + margin * 2) / nx;
      const pz = z - d.d / 2 - margin + iz * (d.d + margin * 2) / nz;
      if (this.height(px, pz) < this.waterAt(px,pz)+(shallows?-1.5:Math.max(0,highWaterLevel(this.world.baseWaterY)-this.world.waterY) + 0.28)) return false;
    }
    return true;
  }

  findDryFoundation(type: BldType, x: number, z: number, radius = 80,
    accept: (x: number, z: number) => boolean = () => true,
    reserved: { x: number; z: number; w: number; d: number }[] = []) {
    const d = BUILDINGS[type];
    const occupied = [...this.state.buildings.filter(b => b.hp > 0), ...reserved];
    for (let ring = 0; ring <= Math.ceil(radius / 4); ring++) {
      const points = ring === 0 ? 1 : Math.max(12, ring * 8);
      for (let i = 0; i < points; i++) {
        const angle = i / points * Math.PI * 2;
        const px = x + Math.cos(angle) * ring * 4, pz = z + Math.sin(angle) * ring * 4;
        // Include a dry apron: a valid roof must also have space for people to
        // approach it, rather than occupying the whole of a tiny river island.
        if (!this.dryFoundation(type, px, pz, 2)) continue;
        const grade = Math.max(Math.abs(this.height(px + 3, pz) - this.height(px - 3, pz)),
          Math.abs(this.height(px, pz + 3) - this.height(px, pz - 3))) / 6;
        if (grade > 0.6 || occupied.some(b => Math.abs(b.x - px) < (b.w + d.w) / 2 + 1 &&
          Math.abs(b.z - pz) < (b.d + d.d) / 2 + 1) || !accept(px, pz)) continue;
        return { x: px, z: pz };
      }
    }
    return null;
  }

  private addStartingBuilding(type: BldType, x: number, z: number, team: number) {
    // Keep valid historical layouts unchanged; only repair invalid new starts.
    // decodeGame restores the actual saved buildings after reset completes.
    const spot = this.dryFoundation(type, x, z) ? { x, z } : this.findDryFoundation(type, x, z);
    if (!spot) return null;
    const b = this.makeBld(type, spot.x, spot.z, team);
    this.state.buildings.push(b);
    return b;
  }

  /** Graded slope model (slopeTiers.ts): tier, foundation, extra goods and labour for a footprint. Pure reads of terrain and geology. */
  /** Where the ores of later ages may lie: anywhere, or on the island in the middle of a world made so (mapgen/presets RICH_HEART). */
  lodeGround():(x:number,z:number)=>number{const only=this.state.worldOptions?.preset==='rich-heart'?RICH_HEART.heart*this.world.size:0;return (x,z)=>only&&Math.hypot(x,z)>only?this.world.waterY-9:this.height(x,z);}
  siteAssessment(type:BldType,x:number,z:number,w:number,d:number,hint=false):SiteAssessment{
    let ground:{rockName?:string;hardness?:number;soilDepthMeters?:number;landformTag?:string}|null=null;
    try{const r=geologyAt({size:this.world.size,mapgen:this.world.mapgen as never},x,z);if(r)ground={rockName:r.rockName,hardness:r.hardness,soilDepthMeters:r.soilDepthMeters,landformTag:r.landformTag};}catch{ground=null;}
    const pile=pileDwellingClass(slopeClassOf(type),type),wetland=pile&&!!this.world.ecology&&provinceAt(this.world.ecology,x,z).kind==='wetland',flood=pile&&floodSite((px,pz)=>this.height(px,pz),(px,pz)=>this.waterAt(px,pz),x,z,w,d,wetland);
    if(terrainV2(this))return withBearing(this,assessSiteV2((px,pz)=>this.height(px,pz),type,x,z,w,d,{flood,model:terrainV3(this)?'v3':'v2',ground,water:(px,pz)=>this.waterAt(px,pz),baseWork:(BUILD_TIME[type]||16)*plotArea({type,w,d}),capability:type==='farm'?terraceCapability(this,0):undefined,altitude:altitudeAt(this,x,z),waterDistance:riverDistance(this,x,z),hint}),type,x,z,w,d); // F2 bearing: identity without state.forces
    return withBearing(this,assessSite((px,pz)=>this.height(px,pz),type,x,z,w,d,{flood,ground,water:(px,pz)=>this.waterAt(px,pz),baseWork:(BUILD_TIME[type]||16)*plotArea({type,w,d})}),type,x,z,w,d);
  }

  placementIssue(type: BldType, x: number, z: number, _team = 0, size?:PlotSize,ignoreId?:number,drawnSpan?:BridgeSpan,quarterTurn=false,tier?:SizeTierId): string | null {
    if(_team===0&&this.state.campMove&&!['complete','cancelled'].includes(this.state.campMove.phase))return 'Finish or cancel the camp move before spending the cache on buildings';
    if(type==="house"){const learned=housingAdoptionIssue(this,_team);if(learned)return learned;}
    if(_team===0&&this.state.settlements){const refused=settlementsBuildRefusal(this,x,z);if(refused)return refused;} // S2: autonomous/breakaway halls refuse orders
    {const leaving=leavingIssue(this,_team,x,z);if(leaving)return leaving;}
    const issue = this.settlementIssue(type, x, z, _team);
    if (issue) return issue;
    if(this.state.away){const b=size??BUILDINGS[type],solid=strangeGroundIssue(this,x,z,b.w,b.d);if(solid)return solid;}
    if(size&&!validPlot(type,size))return "Invalid plot size";
    if(quarterTurn&&(size||!turnableBuilding(type)))return "That building can't be turned"; // GW-08 (Grok): quarter turn = swapped footprint
    if(tier&&(size||!validSizeTier(type,tier)))return "That building does not come in that size";
    if(size?.shape)return paintedFieldIssue(this,{x,z,w:size.w,d:size.d,shape:size.shape},_team,ignoreId); // painted field: every cultivated cell is judged by the rectangle rules, the box is not
    const d = size??(tier?placementFootprint(type,{tier,quarterTurn}):quarterTurn?turnedFootprint(type):BUILDINGS[type]);
    const touch=Math.max(d.w,d.d)/2+2;
    if(this.state.airways&&onRunway(this,x,z,d.w,d.d,ignoreId))return 'The runway needs this ground';
    if(type==='airport'&&ignoreId===undefined){const no=airportIssue(this,x,z,_team);if(no)return no;}
    if(anyNear(this,x,z,touch,b=>b.id!==ignoreId&&b.hp>0&&b.renovation?.mode==='extend'&&rectanglesOverlap({x,z,w:d.w,d:d.d},reservedBuildingFootprint(b),.5)))return 'A paid building wing reserves that full footprint';
    const alike=buildsAlike(this,_team),knows=alike&&_team!==0?knownTo(this,_team):(px:number,pz:number)=>this.exploredAt(px,pz);
    const prep=alike&&ignoreId===undefined&&!['bridge','quarry','trench','moat','snare','stakePit','graves','vineyard'].includes(type)?sitePreparationSurvey(this,{x,z,w:d.w,d:d.d,team:_team} as Building):undefined;
    if(prep?.issue)return prep.issue;
    if(prep&&plotSurveyPoints({x,z,w:d.w,d:d.d}).some(p=>!knows(p.x,p.z)))return 'Explore the whole site first';
    const excavation=type==='trench'?excavationIssue(this,{id:ignoreId??-1,team:_team,x,z,w:d.w,d:d.d}):excavationConstructionIssue(this,type,x,z,d.w,d.d);
    if(excavation)return excavation;
    if(type==='canal')return waterWorksPlacementIssue(this,type,x,z,_team);
    if(type==="bridge"){
      const span=drawnSpan??planTeamBridge(this,_team,x,z);
      if(!span)return bridgeRefusal(this,_team,x,z);
      const spanIssue=bridgeSpanIssue(this,_team,span,!!drawnSpan);if(spanIssue)return spanIssue;
      if(_team===0&&(!this.exploredAt(span.ax,span.az)||!this.exploredAt(span.bx,span.bz)))return "Explore both banks before planning a crossing";
      if(!this.withinWorld(span.ax,span.az,4)||!this.withinWorld(span.bx,span.bz,4))return "A bridge needs safe banks inside the map";
      return null;
    }
    if (!this.withinWorld(x, z, Math.max(d.w, d.d) * 0.5 + 1)) return "Too close to the shore";
    if (!this.world.options && type !== "dock" && Math.hypot(x, z) > this.world.islandR - 10)
      return "Too close to the shore";
    if (type !== "dock" && type !== "aqueduct" && !this.dryFoundation(type, x, z,0,size??(quarterTurn||tier?d:undefined))&&!(type==="trench"&&breachPlacementPermit(this,x,z,_team))) return "Can't raise that in the water"; // Grok W7: only a ready canal breach dig (canalBreach.ts). Aqueducts may finish on low delivery ground; the route query refuses a submerged target.
    const slopeIssue=type==='airport'?null/* its ground is levelled with the runway */:alike?(this.state.slopeModel==='graded'?this.siteAssessment(type,x,z,d.w,d.d).issue:siteSlopeIssue((px,pz)=>this.height(px,pz),type,x,z,d.w,d.d)):null;
    if(slopeIssue)return slopeIssue;
    {const lane=this.walkwayIssue(type,x,z,d,_team,ignoreId);if(lane)return lane;}
    const compactGrainSite = compactGrainWorkplace(type);
    if(size||scalablePlot(type)||compactGrainSite){
      const clearance = type === "farm" || type === "warehouse" || compactGrainSite ? 0.25 : 1;
      if(alike&&plotSurveyPoints({x,z,w:d.w,d:d.d}).some(p=>!knows(p.x,p.z)))return "Explore the whole plot first";
      {const hw=d.w/2+clearance,hd=d.d/2+clearance; // PERF1: no spread array per probe
      const blocks=(list:readonly {amount:number;x:number;z:number}[])=>scanNodesIn(list,x-hw,x+hw,z-hd,z+hd,n=>n.amount>0&&Math.abs(n.x-x)<hw&&Math.abs(n.z-z)<hd&&!prep?.clearable.includes(n as never));
      if(blocks(this.state.trees)||blocks(this.state.stones)||blocks(this.state.forage))return "Clear resources from the plot first";}
      if(anyNear(this,x,z,touch,b=>{if(b.id===ignoreId||b.hp<=0)return false;const gap=type==='farm'&&b.team===_team?(b.type==='farm'?-1e-6:0):clearance;const o=reservedPlot(b);return Math.abs(o.x-x)<(o.w+d.w)/2+gap&&Math.abs(o.z-z)<(o.d+d.d)/2+gap;}))return "Too close to another building";
      if(type==="farm")return fieldTopographyIssue(this,{x,z,w:d.w,d:d.d},terrainV2(this)&&(!terrainV3(this)||alike)?TERRACE_CLIFF_GRADE:undefined);
      if(compactGrainSite)return null;
    }
    // a tree or rock on the join of two wall sections is cleared once, by the section that claimed it, and stops neither
    const walling=type==="palisade"||type==="stonewall"||type==="gate",goes=(n:{id:number})=>!!prep&&(prep.clearable.some(c=>c.id===n.id)||walling&&prep.claimed.has(n.id));
    if (type !== "quarry") {
      {const r=Math.max(d.w, d.d) * 0.38 + 1.1;
      if(scanNodesIn(this.state.stones,x-r,x+r,z-r,z+r,n=>n.amount>0&&!goes(n)&&Math.hypot(n.x - x, n.z - z) < r))return "Too close to a stone outcrop";}
    }
    if(type==="moat"&&![4,8,12,14].some(r=>Array.from({length:16},(_,i)=>{const a=i*Math.PI/8;return this.height(x+Math.cos(a)*r,z+Math.sin(a)*r)<this.waterAt(x+Math.cos(a)*r,z+Math.sin(a)*r);}).some(Boolean)))return "A flooded moat needs a river or shore within 14m";
    if (type !== "quarry" && type !== "lumber") {
      {const r=Math.max(d.w, d.d) * 0.28 + 1.15;
      if(scanNodesIn(this.state.trees,x-r,x+r,z-r,z+r,n=>n.amount>0&&!goes(n)&&Math.hypot(n.x - x, n.z - z) < r))return "Too close to the trees — clear a plot first";}
    }
    if (type !== "quarry") {
      if(scanNodesIn(this.state.forage,x-1.85,x+1.85,z-1.85,z+1.85,n=>n.amount>0&&!goes(n)&&Math.hypot(n.x - x, n.z - z) < 1.85))return "That's a berry thicket";
    }
    if (type !== "warehouse") {
      // Physical footprints exist for every society, independently of player fog.
      const b=firstNear(this,x,z,touch,b=>{
        if (b.hp <= 0 || b.id===ignoreId) return false;
        const factor=b.expansion?.5:.42,apron=b.expansion?1:0,o=reservedPlot(b);
        return Math.abs(o.x - x) < (o.w + d.w) * factor+apron && Math.abs(o.z - z) < (o.d + d.d) * factor+apron;
      });
      if (b) {
        if(type==='townhall'&&b.team!==_team)return canReclaimSite(this,b,_team)?'An empty town stands here. Select one of its buildings and choose Reclaim':`${this.tribe(b.team)?.name??'Another people'}'s ${BUILDINGS[b.type].name.toLowerCase()} stands here`;
        return type==='townhall'||type==='cornerstone'?`Too close to your ${BUILDINGS[b.type].name.toLowerCase()}`:"Too close to another building";
      }
    }
    if (type === "quarry") {
      return quarryPlacementIssue(this,x,z,_team);
    }
    if (type === "colliery") {
      const issue=collieryPlacementIssue(this,type,x,z);if(issue)return issue; // LATE2: beside a coal seam
    }
    if (type === "lumber") {
      let n = 0;
      scanNodesIn(this.state.trees,x-14,x+14,z-14,z+14,t=>{if (t.amount > 0 && Math.hypot(t.x - x, t.z - z) < 14) n++;return false;});
      if (n < 4) return "A lumber camp needs a stand of pines";
    }
    if (type === "vineyard") {
      const issue=vineyardIssue(this,_team,{x,z});if(issue)return issue;
    }
    if (type === "pen") {
      const issue=fieldTopographyIssue(this,{x,z,w:d.w,d:d.d},PLOT_TOPOGRAPHY_RULES.maximumPastureGrade);
      if(issue)return issue.replaceAll('field','pasture');
    }
    if (type === "dock") {
      if (this.height(x, z) < this.waterAt(x,z) - 0.12) return "The dock would sink";
      const nearSite = (this.world.dockSites || []).some((s) => Math.hypot(s.x - x, s.z - z) < 7);
      let shore = nearSite;
      for (let i = 0; !shore && i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const h = this.height(x + Math.cos(a) * 7, z + Math.sin(a) * 7);
        if (h < this.waterAt(x+Math.cos(a)*7,z+Math.sin(a)*7) + 0.38) {
          shore = true;
          break;
        }
      }
      if (!shore) return "Put the dock on the white posts by the water";
      // A shore marker or a single wet sample can be a narrow inlet.
      // Use the same clearance as the boatwright before committing timber.
      if (!riverboatWaterPoint(this,x,z)) return "Move the dock closer to open water to launch boats";
    }
    if((type as string)==='fishpond'){const wet=pondSiteIssue(this,x,z);if(wet)return wet;}
    if(isWaterWorksType(type))return waterWorksPlacementIssue(this,type,x,z,_team);
    return null;
  }

  /** MAN2 / BT9-4 (shared-routes worlds): a second well stood sealed by four huts at 4-6 m for 1900 s and hearths 4 m apart had no free entrance. Placement left almost no gap
   * between footprints (.42 of the summed widths), so nothing kept a doorway clear. In these worlds a new building keeps a walking lane between it and every solid neighbour (and a
   * hearth keeps its distance from other hearths), for every society; fences may touch one another and gates sit in walls. Reads only footprints. */
  walkwayIssue(type: BldType, x: number, z: number, d: {w:number;d:number}, team: number, ignoreId?: number): string | null {
    if (this.state.worldOptions?.flowFieldVersion !== 1) return null;
    const open = ["trainingGround", "threshingFloor", "trench", "moat", "farm", "pen", "quarry", "dock", "bridge", "lumber", "grove", "cairn", "cornerstone", "snare", "stakePit", "graves", "vineyard", "aqueduct", "canal", "gate", "cistern", "greatCistern"];
    const fence = ["palisade", "stonewall"];
    if (open.includes(type)) return null;
    if (type === "hearth" && this.state.buildings.some(o => o.type === "hearth" && o.team === team && o.hp > 0 && o.id !== ignoreId && Math.hypot(o.x - x, o.z - z) < HEARTH_SPACING)) return "Too close to another hearth: cooks need room, keep hearths 8 m apart";
    const b = firstNear(this, x, z, Math.max(d.w, d.d) / 2 + WALKWAY_METERS, b => {
      if (b.hp <= 0 || b.id === ignoreId || open.includes(b.type)) return false;
      if (fence.includes(type) && fence.includes(b.type)) return false;
      const o = reservedPlot(b), gx = Math.abs(o.x - x) - (o.w + d.w) * 0.4, gz = Math.abs(o.z - z) - (o.d + d.d) * 0.4;
      // a wall may pass close to one of our own houses, as long as people can still get in at its door; else a town that built up to the line could never close it
      if (gx < WALKWAY_METERS && gz < WALKWAY_METERS && fence.includes(type) && b.team === team && entranceOpen(this, b, { x, z, w: d.w, d: d.d })) return false;
      return gx < WALKWAY_METERS && gz < WALKWAY_METERS;
    });
    if (b) return `Too close to the ${BUILDINGS[b.type]?.name?.toLowerCase() ?? "building"}: leave room to walk between`;
    return null;
  }

  /** What the player's build ghost should show: the era gate placeBuilding enforces, then the age-agnostic site check. */
  playerPlacementIssue(type: BldType, x: number, z: number, team = 0,size?:PlotSize,span?:BridgeSpan,quarterTurn=false,tier?:SizeTierId): string | null {
    const d=BUILDINGS[type];
    if(d){const era=buildingEraIssue(this,type,team);if(era)return era;}
    return this.placementIssue(type, x, z, team,size,undefined,span,quarterTurn,tier);
  }

  placementValid(type: BldType, x: number, z: number, team = 0,size?:PlotSize,span?:BridgeSpan,quarterTurn=false,tier?:SizeTierId) {
    return this.placementIssue(type, x, z, team,size,undefined,span,quarterTurn,tier) === null;
  }

  recycleSelected() {
    const b = this.state.selBld;
    if (!b || b.team !== 0 || b.hp <= 0) {
      this.onSfx("invalid");
      return;
    }
    if(cancelSitePreparation(this,b)){b.dismantled=true;this.clearSelect();this.banner('Site cancelled — reserved construction materials returned; gathered goods stay with their carriers',3);return;}
    if(b.plannedCost){
      cancelManualHall(this,b);
      retainHousingProject(this,b,"Unpaid home blueprint cancelled");
      b.hp=0;b.dismantled=true;this.clearSelect();this.workBoard.reset();
      this.banner("Plan cancelled — no materials were spent",2);this.onSfx("click");return;
    }
    if(b.type==="bridge"&&b.bridge&&this.state.units.some(u=>u.hp>0&&onBridge(b.bridge!,u.x,u.z))){this.banner("Wait until everyone has left the bridge before reclaiming it",3);return;}
    if(b.type==='townhall'&&!this.finished(b)){
      const receipt=b.hallPaidCost??b.sitePreparation?.paid;
      const refund=receipt??{wood:this.state.buildings.some(h=>h!==b&&h.team===0&&h.type==='townhall'&&this.finished(h))?20:0};
      const share=Math.max(0,1-b.build*.65);
      for(const k of ['wood','stone','food','copper','iron','seeds'] as const)this.tribe(0)[k]=(this.tribe(0)[k]||0)+Math.floor((refund[k]||0)*share);
      cancelManualHall(this,b);completeConstructionTarget(this,b);delete b.hallPaidCost;
      b.hp=0;b.dismantled=true;this.state.walkDirty=true;this.workBoard.reset();this.clearSelect();
      this.banner('Town hall cancelled — settlers released and unused materials returned',4);return;
    }
    if (b.type === "townhall") {
      this.banner("The completed hall cannot be pulled down", 1.5);
      this.onSfx("invalid");
      return;
    }
    const reservedNewHome=this.reclaimBuilding(b),d=BUILDINGS[b.type];
    this.banner(reservedNewHome?"Paid new-home inputs retained at their actual locations; no duplicate salvage refund":"Reclaimed " + (d?.name || "building") + " — most timber and stone returned", 1.8);
    this.onSfx("place");
  }
  /** Taken down in order: most of its timber and stone comes back. */
  reclaimBuilding(b:Building):boolean {
    if(b.expansion&&!b.expansion.paid)cancelExpansion(this,b);
    const reservedNewHome=b.renovation?.mode==='new';
    retainHousingProject(this,b,"Home reclaimed; paid renovation inputs remain in their actual locations");
    const d = BUILDINGS[b.type];
    const t = this.tribe(b.team);
    if (d && t && !reservedNewHome) {
      t.wood += Math.round((d.wood || 0) * 0.65);
      t.stone += Math.round((d.stone || 0) * 0.65);
      t.copper += Math.round((d.copper || 0) * 0.65);
      t.iron += Math.round((d.iron || 0) * 0.65);
      for (const q of b.queue) {
        const u = UNITS[q.unit];
        if (!u) continue;
        t.food += u.food;
        t.wood += u.wood;
        t.stone += u.stone;
      }
    }
    recycleBuildingStore(this,b);
    b.queue = [];
    b.hp = 0;b.dismantled=true;
    this.workBoard.reset();
    this.state.walkDirty = true;
    if(this.state.selBld===b)this.state.selBld = null;
    this.addBurst(b.x, b.y + 1, b.z, "#c4b494", 12);
    if(b.team===0)this.addFloater(b.x, b.y + 2.4, b.z, "Reclaimed", "#efe4b0");
    return reservedNewHome;
  }

  raidThreat(team = 0) {
    const t = this.tribe(team);
    if (!t) return 0.04;
    let blds = 0;
    for (const b of this.state.buildings) if (b.team === team && this.finished(b) && !FORTIFICATIONS.includes(b.type)) blds++;
    const wealth = blds * 8 + (t.food + t.wood + t.stone) / 32;
    const armed = this.state.units.filter(
      (u) => u.team === team && u.hp > 0 && u.type !== "worker" && u.type !== "leader",
    ).length;
    const cover = 10 + armed * 7;
    const ageP = 0.035 + t.age * 0.09;
    return Math.max(0.025, Math.min(0.78, ageP * (wealth / cover) + foodAttention(this,team)*.24 + Math.min(.1,(wealthTeam(this.state,team)?.show??0)*.005))); // dyed clothes are seen from the road
  }

  tribeFortune(team: number) {
    const t = this.tribe(team);
    if (!t || !t.alive) return 0;
    let blds = 0;
    for (const b of this.state.buildings) if (b.team === team && this.finished(b) && !FORTIFICATIONS.includes(b.type)) blds++;
    const pop = this.popNow(team);
    return t.food / 70 + t.wood / 80 + pop / 7 + blds / 5 + t.age * 0.35;
  }

  musicMood(): "peace" | "raid" | "pillage" {
    return combatMusicMood(this);
  }

  craftFarmTool(kind: FarmToolKind, workplaceId?:number) {
    return beginFarmToolWork(this,kind,0,workplaceId);
  }

  craftHaulage(kind: "sled" | "cart" | "canoe" | "pack", workplaceId?:number) {
    return beginHaulageWork(this,kind,0,workplaceId);
  }

  craftWeapon(kind: WeaponKind, workplaceId?:number) {
    return beginWeaponWork(this,kind,0,workplaceId);
  }

  soundDefenseHorn(hallId?:number){return soundDefenseHorn(this,hallId);}

  /** `limit` and `candidates` are for Auto work's measured arming (AUTO3); the Arm button passes neither and arms everyone it can. */
  callToArms(team = 0, limit = Infinity, candidates?: Unit[]) {
    const t = this.tribe(team);
    if (!t) return 0;
    let n = 0;
    // Auto leaves people at their work for a while after the player sent soldiers home, unless a host is on its way.
    if(candidates&&team===0&&armyResting(this)&&!campaignsAgainst(this,0).some(c=>c.phase==='marching'||c.phase==='siege'))return 0;
    const selected = team===0&&!candidates ? this.selectedUnits() : [];
    const pool = candidates ?? (selected.length ? selected : this.state.units);
    // Those who keep arms at home come first.
    const ready=(candidates?this.state.units:pool).filter(u=>u.team===team&&u.reserve).slice(0,limit===Infinity?undefined:limit),left0=new Map(ready.map(u=>[u,workOf(u)]));
    n+=callUp(this,ready);if(!candidates)for(const u of ready)if(!u.reserve)callAway(this,u,left0.get(u)!,'reserve');
    if(!candidates)for(const u of pool)if(u.team===team&&u.militia&&completeWeaponKit(this,u))n++;
    const workers = pool.filter(u => armEligible(this,u,team,false)&&nearStores(this,u));
    for (const u of workers) { if (n >= limit || !weaponStockTotal(this,team)) break; const work=workOf(u);this.interruptMission(u); if (!armFromStock(this,u,team)) break; if(!candidates)callAway(this,u,work,'stock');n++; }
    // Adults who are not at the stores yet walk there and arm themselves on arrival (no second press needed).
    const pending = armingWalkersForReissue(this,team);
    const slots = ARMING_CALL_RULES.maximumIds - pending.size;
    const stock = weaponStockTotal(this,team);
    const left = Math.min(stock - pending.size, limit - n, slots);
    if (left > 0) {
      const stores=armingStores(this,team),far:{unit:Unit;destination:{x:number;z:number}}[]=[];
      // Validate a reachable pickup point before interrupting any civilian work.
      for(const u of pool){
        if(far.length>=left)break;
        if(pending.has(u.id)||!armEligible(this,u,team,false)||nearStores(this,u))continue;
        const destination=armingDestination(this,u,stores,far.length);
        if(destination)far.push({unit:u,destination});
      }
      if (far.length) {
        for(const {unit:u,destination} of far){
          const work=workOf(u);this.interruptMission(u);if(!candidates)callAway(this,u,work,'stock');
          u.tx=destination.x;u.tz=destination.z;u.pillage=-1;u.stationOnArrival=true;
          u.workReason="Walking to the stores to take up arms";u.order="move";u.attackDestination=null;u.target=null;u.node=null;
        }
        rememberArmingCall(this,team,far.map(({unit})=>unit.id));
        this.state.walkDirty=true;
        if (team===0) this.banner((n?n+" villagers take up arms; ":"")+far.length+" more are walking to the stores and will arm on arrival.",4);
      }
    }
    if (team===0 && !n && slots<=0) this.banner(`${ARMING_CALL_RULES.maximumIds} villagers are already walking to the stores`,3);
    else if (team===0 && !n && stock>0 && stock<=pending.size) this.banner("The weapons in store are already spoken for",3);
    else if (team===0 && !n && !armingCallStatus(this,team).waiting) this.banner(left>0?"No free adults are available to arm":"Craft weapons first; the stores are empty",3);
    if (team === 0 && n) this.banner(n + " villagers take up arms", 1.8);
    return n;
  }

  standDown(team = 0) {
    if(this.tribe(team))standDownMilitia(this,team);
  }

  findPlaceSpot(type: BldType, x: number, z: number, team = 0) {
    const sx = Math.round(x / TILE) * TILE;
    const sz = Math.round(z / TILE) * TILE;
    if (this.placementValid(type, sx, sz, team)) return { x: sx, z: sz };
    for (let ring = 1; ring <= 5; ring++) {
      const r = ring * TILE;
      for (let i = 0; i < ring * 8; i++) {
        const a = (i / (ring * 8)) * Math.PI * 2;
        const px = Math.round((sx + Math.cos(a) * r) / TILE) * TILE;
        const pz = Math.round((sz + Math.sin(a) * r) / TILE) * TILE;
        if (this.placementValid(type, px, pz, team)) return { x: px, z: pz };
      }
    }
    return null;
  }

  placeBuilding(type: BldType, x: number, z: number, team = 0,size?:PlotSize,span?:BridgeSpan,quarterTurn=false,turn=0,tier?:SizeTierId,localCrew=false) {
    if (this.state.ended || (size&&(!scalablePlot(type)||!validPlot(type,size)))) return false;
    const d = BUILDINGS[type];
    const tribe = this.tribe(team);
    if (!d || !tribe) return false;
    const eraIssue = buildingEraIssue(this, type, team);
    if (eraIssue) {
      if (team === 0) this.banner(eraIssue, isStoneCamp(this.state)?4:1.4);
      return false;
    }
    if(this.ticking&&beyondMeans(this,team,type))return false;
    if(!(team===0&&this.state.placing)&&heldForCraft(this,team,type,buildingCost(type,this,team)))return false;
    if(type==="house")return planAdvancedHome(this,x,z,team);
    if(type==="farm"&&cultivationIssue(this,team)){
      if(team===0)this.banner(cultivationIssue(this,team)!,5);return false;
    }
    // Ordinary construction is constrained by land, logistics and resources.
    // Only halls retain the separate saved settlement-record bound.
    if(type==='townhall'&&this.state.buildings.filter(b=>b.team===team&&b.type===type&&b.hp>0).length>=56){
      if(team===0)this.banner("This civilization has reached its 56-hall limit",4);
      return false;
    }
    if(team===0&&type!=='townhall'){
      const a=constructionAuthority(this,team);
      if(a.used>=a.maximum){this.banner(`Authority ${a.used}/${a.maximum} · raise another hall or appoint a governor to expand`,6);return false;}
    }
    if(this.state.buildings.length>=19990){
      if(team===0)this.banner("The world has reached its current simulation building capacity",4);
      return false;
    }
    const halls =
      type === "townhall"
        ? this.state.buildings.filter((b) => b.team === team && b.type === "townhall" && b.hp > 0)
        : [];
    const founding = type === "townhall" && team === 0 && (!!this.state.founding || halls.length === 0);
    const settlementIssue = this.settlementIssue(type, x, z, team);
    if (settlementIssue) {
      if (team === 0) {
        this.banner(settlementIssue, 1.8);
        this.onSfx("invalid");
      }
      return false;
    }
    const crossing=type==="bridge"?attachBridgeTechnique(this,team,span??planTeamBridge(this,team,x,z)):undefined;
    if(crossing)span=crossing;
    let cost = founding ? {} : tierCost(buildingCost(type,this,team,size,crossing??undefined),tier&&validSizeTier(type,tier)?tier:'small');
    // Graded slope model: levelling, terraces or posts are real goods and labour added to this bill (never for the free founding hall).
    const dims=size??(tier?placementFootprint(type,{tier,quarterTurn}):quarterTurn?turnedFootprint(type):d),siteInfo=buildsAlike(this,team)&&!founding&&!crossing&&!size?.shape&&this.state.slopeModel==='graded'?this.siteAssessment(type,x,z,dims.w,dims.d):null;
    if(siteInfo?.ok&&(siteInfo.tier!=='level'||siteInfo.bearing)){const c=cost as Record<string,number>;c.wood=(c.wood||0)+siteInfo.extraWood;c.stone=(c.stone||0)+siteInfo.extraStone;}
    const aisle=!founding&&!crossing?aisleQuote(this,type,dims.w,dims.d,team):null; // wide hall: interior posts are real wood for every society
    if(aisle)(cost as Record<string,number>).wood=((cost as Record<string,number>).wood||0)+aisle.wood;
    cost=noTimber(this.state,cost as {wood?:number;stone?:number;iron?:number}) as typeof cost;
    const planned=type!=="farm"&&team===0&&!founding&&(!this.canAfford(team,cost)||this.state.weather==="storm");
    if(!planned&&!this.canAfford(team,cost)){if(type==="farm"&&team===0)this.banner(fieldSeedIssue(tribe.seeds||0,cost.seeds||0)!,4);return false;}
    if(planned&&!this.exploredAt(x,z)){this.banner("Explore the site before laying out a plan",3);return false;}
    const spot = this.placementValid(type, x, z, team,size,span,quarterTurn,tier)
      ? { x, z }
      : team===0||size||span||quarterTurn||tier||type==="bridge"||type==="quarry"?null:this.findPlaceSpot(type, x, z, team);
    if (!spot) {
      if (team === 0) {
        this.banner(this.placementIssue(type, x, z, team,size,undefined,span,quarterTurn,tier) || "Can't build there", 1.8);
        this.onSfx("invalid");
      }
      return false;
    }
    const b = this.makeBld(type, spot.x, spot.z, team,undefined,span);
    if(type==='pen')b.penPolicy='surplus';
    if(type==='hut'&&!tier&&b.fabric&&isStoneCamp(this.state,team))b.fabric.built.camp=true;
    configureTowerPlatform(this,b);
    configureExcavation(this,b);
    const siteRec=siteInfo&&siteRecord(siteInfo);if(siteRec)b.site=siteRec;
    if(size){b.w=size.w;b.d=size.d;if(size.shape)b.shape={...size.shape};}
    if(tier&&validSizeTier(type,tier)){const t=placementFootprint(type,{tier,quarterTurn});b.w=t.w;b.d=t.d;if(tier!=="small")b.tier=tier;}
    else if(quarterTurn){const t=turnedFootprint(type);b.w=t.w;b.d=t.d;}
    if(turn>0&&turn<4&&orientableBuilding(type))b.turn=turn as 1|2|3;
    if(aisle)b.aisled=aisle.rows;
    if(type==="farm"){b.cropType=team===0?defaultFieldCrop(this,0,b):tribe.cultivated?.[0]||"grain";crop(this,b);}
    if(planned)b.plannedCost=cost;
    if (type!=="farm"&&(planned || BUILD_TIME[type] > 0 || type === "townhall")) {
      b.build = 0;
      b.hp = Math.max(16, Math.floor(b.maxHp * 0.14));
    }
    const clearing=buildsAlike(this,team)&&!['bridge','quarry','trench','moat'].includes(type)&&sitePreparationSurvey(this,b).clearable.length>0;
    if(clearing){if(!reserveSitePreparation(this,b,planned?'unpaid':'fresh',planned?{}:cost))return false;}else if(!planned){this.spend(team,cost);if(type==="townhall"&&team===0)b.hallPaidCost={...cost};}
    if(b.bridge)payBridgeItems(this,team,b.bridge); // cordage, dressed stone and lime leave the stores when the span is laid out
    this.state.buildings.push(b);
    if(type==="farm"&&team===0)warnFieldSpread(this);
    const manualHall=type==='townhall'&&team===0&&!founding&&!localCrew;
    if(clearing&&!localCrew&&!manualHall)reviewSitePreparations(this,true);
    if(team!==0&&b.build<1)this.assignBuilders(b);
    this.state.walkDirty = true;
    if (type === "townhall" && team === 0) {
      this.state.founding = false;
      this.state.placing = null;
    }
    this.addBurst(spot.x, b.y + 1, spot.z, "#c4b494", 10);
    if (team === 0) {
      this.addFloater(spot.x, b.y + 3, spot.z, d.name, "#efe4b0");
      this.onSfx("place");
      if(manualHall){startManualHall(this,b);return true;}
      if (b.build < 1&&!localCrew) assignPlacedConstruction(this, b);
      if(clearing)this.banner('Site reserved — clearing resources before construction or planting',4);
      else if(planned)this.banner(`${d.name} planned — ${planStatus(this,b)}`,4);
      else if(type==="farm")this.banner("Field marked — assign farmers to sow in spring",4);
      else if(compactGrainWorkplace(type))this.banner(`${d.name} placed. Select it to see construction progress.`,4);
    }
    return true;
  }

  /** Preview and commit share `planAqueductWorks` / `executeAqueductWorks` (same checks). */
  commissionAqueduct(source:{x:number;z:number},target:{x:number;z:number},team=0){
    const plan=planAqueductWorks(this,source,target,team);if(plan.issues.length){if(team===0)this.banner(plan.issues[0],3);return{ok:false as const,reason:plan.issues[0],buildingIds:[] as number[]};}
    const r=executeAqueductWorks(this,plan);if(!r.ok&&team===0)this.banner(r.reason??'A dig could not be laid out',3);return r;}
  /** Preview and commit share `planCanalWorks` / `executeCanalWorks` (same checks). */
  commissionCanal(a:{x:number;z:number},b:{x:number;z:number},team=0,line?:{x:number;z:number}[]){
    const plan=planCanalWorks(this,a,b,team,line);if(plan.issues.length){if(team===0)this.banner(plan.issues[0],3);return{ok:false as const,reason:plan.issues[0],buildingIds:[] as number[],canalId:undefined};}
    const r=executeCanalWorks(this,plan);if(!r.ok&&team===0)this.banner(r.reason??'A dig could not be laid out',3);return r;}

  orderConstruction(b:Building){return orderConstruction(this,b);}
  queueConstruction(b:Building){const result=queueConstruction(this,b);this.banner(result.reason,3);return result.accepted;}

  assignBuilders(b: Building) {
    if(b.plannedCost||noWayIn(this,b))return;
    if(b.renovation&&!b.renovation.paid&&housingFundingIssue(this,b.team,b.renovation.quote))return;
    let n = 0;
    for (const u of this.state.units) {
      if(b.renovation?.mode==='new'&&!knowsHousing(u))continue;
      if (u.team !== b.team || u.type !== "worker" || u.hp <= 0 || isDependent(this, u)) continue;
      if (hasTaskCommitment(u) || u.tributeJourney || u.buildOrder || u.drill!=null) continue;
      if (u.envoy || u.scout || u.expedition || u.foundingJourney || u.visit || u.recalled || u.order === "explore" || u.order === "build" || u.order === "hold" || u.order === "trade" || u.order === "attack" || u.carry > 0)
        continue;
      if (u.team===0 ? !availableToPlanner(u) : u.jobLock && (u.order==="gather"||!!u.stationOnArrival)) continue; // somebody sent somewhere, a war scout for one, is not called to a building site
      if(b.renovation&&!housingApproach(this,u,b))continue;
      u.order = "build";
      if(b.type==="townhall")u.homeHall=b.id;
      u.node = b;
      u.tx = b.x;
      u.tz = b.z;
      u.target = null;
      n++;
      if (n >= (b.renovation?1:2)) break;
    }
  }

  nearestUnbuilt(u: Unit) {
    let best: Building | null = null;
    let bd = 1e9;
    for (const b of this.state.buildings) {
      if (b.team !== u.team || b.hp <= 0 || !hasConstructionWork(b) || b.plannedCost || noWayIn(this,b)) continue;
      if(b.renovation&&!b.renovation.paid&&housingFundingIssue(this,u.team,b.renovation.quote))continue;
      const d = Math.hypot(b.x - u.x, b.z - u.z);
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
    return best;
  }

  buildAI(u: Unit, dt: number) {
    const b = u.node && "type" in u.node ? (u.node as Building) : this.nearestUnbuilt(u);
    if(b&&pendingSitePreparation(b)){if(!assignSitePreparation(this,u,b)){if(this.state.worldOptions?.flowFieldVersion===1&&u.buildOrder===undefined&&!u.constructionQueue?.sites?.length&&!u.jobLock){releaseConstructionWorker(this,u);u.node=null;u.order='idle';u.workCheckAt=0;u.workReason='Site clearing must finish: back to the work board';}else u.workReason='Site clearing must finish before construction';}return;} // START1: a board-assigned builder with no clearing seat goes back to the board instead of standing at the site
    if(b?.renovation){housingAI(this,u,b,dt);return;}
    if(b?.expansion){if(!reserveConstructionWorker(this,u,b))return;if(expansionWork(this,u,b,dt)){if(!b.expansion)completeConstructionTarget(this,b);else if(u.order!=='build')releaseConstructionWorker(this,u);return;}}
    if (!b || b.hp <= 0 || b.build >= 1 || b.plannedCost) {
      releaseConstructionWorker(this,u);
      u.order = "idle";
      u.node = null;
      return;
    }
    if(rivalSiteClearance(this,u,b))return;
    if(!reserveConstructionWorker(this,u,b,"traveling"))return;
    u.node = b;
    if (!this.buildingWorkReached(u,b)) {
      const approach=b.type==="bridge"?bridgeApproach(this,u,b):this.interactionSpot(u,b);
      if(!approach){releaseConstructionWorker(this,u);reportNoWay(this,b);u.buildOrder=undefined;if(u.constructionQueue){u.constructionQueue.sites=u.constructionQueue.sites.filter(id=>id!==b.id);if(!u.constructionQueue.sites.length)delete u.constructionQueue;}u.workCheckAt=0;u.node=null;u.order="idle";u.blockedTask=b.id;u.retryWorkAt=this.state.time+30;u.workReason="No reachable construction approach — clear a route to the site";return;}
      u.tx = approach.x;
      u.tz = approach.z;
      this.steer(u, dt);
      return;
    }
    reserveConstructionWorker(this,u,b,"working");
    u.vx = 0;
    u.vz = 0;
    settleAtWorkface(this,u,b,dt);
    u.stride += dt * 8;
    u.facing = Math.atan2(b.x - u.x, b.z - u.z);
    // AUTO6: real construction is building practice (before, only a once-a-day sample counted, so the best builder sat at 11% for 3400 s and timber frame never unlocked)
    if(sharedAuto(this,u.team))recordPractice(this,u,'building',dt*(practiceBuilder(this,undefined,u.team)===u?PRACTICE_BUILDER_RULES.learnRate:1));
    const need = b.type==='trench'?excavationWorkNeed(this,b):waterWorksLabour(this,b)??(b.bridge?bridgeWorkSeconds(b.bridge):towerBuildWorkSeconds(b,BUILD_TIME[b.type] || 16)*plotArea(b))+(b.site?.extraWork||0)+aisleLabour(b);
    b.build = Math.min(1, b.build + dt * predisposition(u).strength * (u.team>0&&!sharedAuto(this,u.team)?rivalMultipliers(this,u.team).econ:1) * nailPace(this,b) / need);
    b.hp = Math.max(b.hp, Math.floor(b.maxHp * (0.14 + 0.86 * b.build)));
    if (u.team === 0 && Math.random() < 0.08) this.onSfx("hammer");
    if (b.build >= 1) {
      if(b.type==='trench'&&!commitExcavation(this,b)){b.build=1-1e-6;u.workReason=excavationIssue(this,b)||'Digging cannot safely change this ground yet';return;}
      b.build = 1;
      b.hp = b.maxHp;
      completeConstructionTarget(this,b);
      spendNails(this,b);
      if(b.settlerOrigin)delete b.settlerOrigin;delete b.hallPaidCost;
      if(b.type==="townhall")notifySocietyEvent(this,{kind:"hallFounded",team:b.team,hallId:b.id,via:"built"});
      if(['hearth','dryrack','smokehouse'].includes(b.type))activateAnimalProcessing(this,b.team);
      const campMilestone=(b.type==='hut'||b.type==='hearth')&&isStoneCamp(this.state,b.team);
      if(b.type==="bridge"){this.state.walkDirty=true;this.workBoard.reset();}
      if (u.team === 0) {
        const hallId=u.homeHall, localSite=hallId!==undefined&&localAuto(this,hallId)&&b.type!=='townhall'&&this.state.buildings.some(h=>h.id===hallId&&Math.hypot(h.x-b.x,h.z-b.z)<=90);
        if(localSite&&hallId!==undefined){
          fileReport(this,{scope:{kind:'village',hallId},severity:'info',cause:'settlements:completed',text:(hearthOf(this,hallId)?.name??'Town')+' completed '+BUILDINGS[b.type].name.toLowerCase(),jump:{x:b.x,z:b.z},announce:false});
        } else this.banner(
          b.type === "quarry"
            ? (this.height(b.x,b.z)>=10?"Quarry stands: four miners can start on the seam, more as it goes deeper":"Quarry stands — gatherers will haul stone from the outcrop")
            : BUILDINGS[b.type].name + " stands",
          1.8,
        );
        this.onSfx("place");
        this.addFloater(b.x, b.y + 3, b.z, "Raised", "#efe4b0");
        if (b.type === "quarry") {
          let n = 0;
          for (const w of this.state.units) {
            if (w.team !== 0 || w.hp <= 0 || w.type !== "worker") continue;
            if (!availableToPlanner(w) || isDependent(this,w) || w.militia) continue;
            if (n >= 2) break;
            w.job = "stone";
            w.jobLock = false;
            w.order = "idle";
            n++;
          }
        }
      }
      if(campMilestone)updateStoneStage(this,b.team);
      u.order = "idle";
      u.node = null;
    }
  }

  clearSelect() {
    this.selectedBoat = null;
    this.selectedForeignBoat = null;
    this.selectedResource = null;
    this.selectedWaterReach = null;this.selectedPlotId=null;
    this.selectedCritter = null;this.selectedCritters = [];
    for (const u of this.state.units) u.selected = false;
    for (const c of this.state.air?.list??[]) c.picked = false;
    for (const b of this.state.buildings) b.selected = false;
    this.state.selBld = null;
  }

  setGrowthPolicy(policy:NonNullable<GameState["growthPolicy"]>){
    this.state.growthPolicy=policy;
    if(policy!=="stable")this.seaT=Math.min(this.seaT,migrationSettings(policy).baseIntervalSeconds/2);
  }

  setFullAutonomy(enabled:boolean){
    if(enabled)this.state.fullAutonomy=true;
    this.setAutoWork(enabled);
    if(enabled)this.banner('Council in charge · Your orders come first',3);
  }

  setAutoWork(enabled:boolean){
    if(!enabled)delete this.state.fullAutonomy;
    this.state.autoWorkEnabled=enabled;
    if(enabled)this.state.keepWardrobe=true,this.state.wardrobeByDefault=1;
    this.workBoard.reset();
    for(const u of this.state.units){
      if(u.team!==0||u.hp<=0||u.type!=='worker'||u.militia||u.conflictIntent==='occupy'||u.conflictIntent==='capture'||u.jobLock||hasTaskCommitment(u)||u.emergency||u.expedition||u.envoy||u.visit||u.scout||u.foundingJourney||u.recalled||u.buildOrder||u.escortId!==undefined||u.drill!=null)continue;
      if(enabled&&!u.stationOnArrival&&!u.constructionQueue&&['hold','idle'].includes(u.order)){u.resting=undefined;u.order='idle';u.workCheckAt=0;this.workBoard.assign(this,u);}
      else if(!enabled&&['idle','gather'].includes(u.order)){const loaded=u.carry>0||Object.values(u.itemCargo||{}).some(n=>(n||0)>0);releaseTreeWorker(this,u);u.node=null;u.job=null;u.order=loaded?'return':'hold';u.workReason=loaded?'Delivering supplies before waiting for your order':'Manual work — waiting for your order';}
    }
    this.workBoard.reset();this.banner(enabled?'Auto work enabled — available residents follow village priorities':'Manual work — give orders to selected residents; existing commitments continue',5);
  }

  setLaborPriority(policy: NonNullable<GameState["laborPolicy"]>) {
    applyLaborPriority(this,policy);
    if(policy==='food')this.banner('Food priority — every available adult seeks food and cooking supplies',5);
    else if(this.state.autoWorkEnabled===false)this.banner('Village focus selected; enable Auto work or give individual orders to assign it',5);
  }

  cycleVillager(direction=1) {
    const people=this.state.units.filter(u=>u.team===0&&u.hp>0).sort((a,b)=>a.id-b.id);
    if(!people.length)return null;
    const current=people.findIndex(u=>u.selected);
    const index=current<0?(direction<0?people.length-1:0):(current+direction+people.length)%people.length;
    this.selectEntity(people[index]);return people[index];
  }

  selectBoat(id: number) {
    const boat = this.state.boats?.find(b => b.id === id && b.team === 0 && b.hp > 0);
    if (!boat) return false;
    const toggle = this.selectedBoat === id;
    this.clearSelect();
    if (!toggle) this.selectedBoat = id;
    return true;
  }

  /** Select a visible foreign hull to inspect or to name as a target. Own hulls use selectBoat; a foreign hull never takes orders. */
  selectForeignBoat(id: number) {
    const boat = this.state.boats?.find(b => b.id === id && b.team !== 0 && b.hp > 0);
    if (!boat || !this.visibleAt(boat.x, boat.z)) return false;
    const toggle = this.selectedForeignBoat === id;
    this.clearSelect();
    if (!toggle) this.selectedForeignBoat = id;
    return true;
  }

  selectedUnits() {
    return this.state.units.filter((u) => u.selected && u.team === 0 && u.hp > 0);
  }

  visibleAt(x: number, z: number) {
    const FOW = this.fowW,
      gx = Math.floor(((x + (this.world.size/2)) / this.world.size) * FOW),
      gz = Math.floor(((z + (this.world.size/2)) / this.world.size) * FOW);
    return gx >= 0 && gz >= 0 && gx < FOW && gz < FOW && this.vision[gz * FOW + gx] === 2;
  }

  exploredAt(x: number, z: number) {
    const FOW = this.fowW,
      gx = Math.floor(((x + (this.world.size/2)) / this.world.size) * FOW),
      gz = Math.floor(((z + (this.world.size/2)) / this.world.size) * FOW);
    return gx >= 0 && gz >= 0 && gx < FOW && gz < FOW && this.vision[gz * FOW + gx] >= 1;
  }

  selectCritter(animal:Critter,additive=false){
    if(!this.state.wildlife.includes(animal)||!huntable(this,animal,0)||(animal.hp>0?!this.visibleAt(animal.x,animal.z):!this.exploredAt(animal.x,animal.z)))return;
    if(!additive)this.clearSelect();this.selectedCritter=animal;if(!this.selectedCritters.includes(animal))this.selectedCritters=[...this.selectedCritters,animal];
  }


  selectEntity(entity: Unit | Building, additive = false, toggle = false) {
    if (entity.hp <= 0 || (entity.team !== 0 && !this.visibleAt(entity.x, entity.z))) return;
    // One of a chosen crowd clicked: that one alone. Clicked again: nobody.
    if(toggle&&entity.selected&&(additive||entity.kind==='building'||this.selectedUnits().length<2)){
      if(!additive)this.clearSelect();
      else {entity.selected=false;if(this.state.selBld===entity)this.state.selBld=null;}
      return;
    }
    if (!additive || entity.kind === "building") this.clearSelect();
    this.selectedBoat = null;this.selectedForeignBoat = null;
    entity.selected = true;
    if (entity.kind === "building") this.state.selBld = entity;
  }

  selectAt(x: number, z: number, additive: boolean) {
    this.selectedBoat = null;this.selectedForeignBoat = null;
    let bestU: Unit | null = null;
    let bd = 2.2;
    for (const u of this.state.units) {
      if (u.hp <= 0 || (u.team !== 0 && !this.visibleAt(u.x, u.z))) continue;
      const d = Math.hypot(u.x - x, u.z - z);
      if (d < bd) {
        bd = d;
        bestU = u;
      }
    }
    let bestB: Building | null = null;
    let bb = 1e9;
    for (const b of this.state.buildings) {
      if (b.hp <= 0 || (b.team !== 0 && !this.visibleAt(b.x, b.z))) continue;
      if (Math.abs(b.x - x) < b.w * 0.55 && Math.abs(b.z - z) < b.d * 0.55) {
        const d = Math.hypot(b.x - x, b.z - z);
        if (d < bb) {
          bb = d;
          bestB = b;
        }
      }
    }
    if (bestU && (!bestB || bd < 1.6)) {
      if (!additive) this.clearSelect();
      if (bestU.team === 0) bestU.selected = true;
      else {
        this.clearSelect();
        bestU.selected = true;
      }
      return;
    }
    if (bestB) {
      if (!additive) this.clearSelect();
      bestB.selected = true;
      this.state.selBld = bestB;
      return;
    }
    if (!additive) this.clearSelect();
    const resource = this.exploredAt(x,z) ? this.resourceAt(x,z,true) : null;
    this.selectedResource = resource && "amount" in resource ? resource : null;
  }

  selectBox(x0: number, z0: number, x1: number, z1: number) {
    const minx = Math.min(x0, x1),
      maxx = Math.max(x0, x1);
    const minz = Math.min(z0, z1),
      maxz = Math.max(z0, z1);
    this.clearSelect();
    for (const u of this.state.units) {
      if (u.team !== 0 || u.hp <= 0) continue;
      if (u.x >= minx && u.x <= maxx && u.z >= minz && u.z <= maxz) u.selected = true;
    }
  }

  slotOffsets(units: Unit[], x: number, z: number, raiding = false) {
    const slots=this.placesOf(units,x,z,raiding);if(units.length<4)leaveRanks(this,units);keepLanes(units,slots,x,z);return slots;
  }
  private placesOf(units: Unit[], x: number, z: number, raiding: boolean) {
    const formed = assignCompanies(this, units, x, z, undefined, false, raiding);
    if (formed) return formed;
    const line =
      units.length >= 4 && units.every((u) => u.type !== "worker" && u.type !== "leader");
    if (!line) {
      if(units.length>=4)return crowdSlots(units,x,z);
      const ring = Math.max(1, Math.ceil(Math.sqrt(units.length)));
      return units.map((_, i) => ({
        ox: ((i % ring) - (ring - 1) / 2) * 1.35,
        oz: (Math.floor(i / ring) - (ring - 1) / 2) * 1.35,
      }));
    }
    let cx = 0;
    let cz = 0;
    for (const u of units) {
      cx += u.x;
      cz += u.z;
    }
    cx /= units.length;
    cz /= units.length;
    const len = Math.hypot(x - cx, z - cz) || 1;
    const fx = (x - cx) / len;
    const fz = (z - cz) / len;
    const px = -fz;
    const pz = fx;
    const tight = ageHas(this.state,3,'army');
    const gap = tight ? 1.15 : 1.7;
    const ranks = units.length > 8 ? 2 : 1;
    const cols = Math.ceil(units.length / ranks);
    return units.map((_, i) => {
      const rank = Math.floor(i / cols);
      const col = i % cols;
      const across = Math.min(cols, units.length - rank * cols);
      const mid = (across - 1) / 2;
      return {
        ox: px * (col - mid) * gap - fx * rank * (tight ? 1.3 : 1.85),
        oz: pz * (col - mid) * gap - fz * rank * (tight ? 1.3 : 1.85),
      };
    });
  }

  invalidateRoute(u:Unit){this.paths.delete(u.id);u.stuckT=0;}

  /** Commit a fully validated command draft without regenerating the world. */
  commitCommunityState(next:GameState){
    restoreReportedDeaths(next.units,this.state.units);
    this.state=next;this.paths.clear();this.approachCache=new WeakMap();this.approachHistory=new WeakMap();this.workBoard=new WorkBoard();
    this.selectedResource=null;this.selectedWaterReach=null;this.selectedPlotId=null;this.selectedCritter=null;this.selectedCritters=[];this.selectedBoat=null;this.rebuildWalk();workRuntime(this);
  }

  interruptMission(u:Unit,reason?:'defense-return') {
    delete u.pursuit;
    releaseRustledAnimal(this,u);
    cancelHenTrip(u,this.state.time);
    releaseArmorCollection(this,u);
    if(u.recruitingAt!==undefined){delete u.recruitingAt;u.jobLock=false;}
    releaseOrder(u);delete u.playerTactical;delete u.withdraw;delete u.townGoal;delete u.prowl;delete u.nab;delete u.assault;delete u.disbanding;delete u.drilling;delete u.onCall;if(reason!=='defense-return')delete u.called;
    delete u.autoDefenseHunt;
    delete u.wildlifeStandDown;
    // A newer order supersedes the walk to the armoury, including an automatic call.
    removeArmingCaller(this,u.id);
    cancelMethodRecordTrade(this,u);
    cancelMethodRecordPickup(this,u);
    cancelTownEquipment(this,u);
    interruptDraftCartOrder(this,u);
    pauseNavalWork(this,u);
    leaveShipBuild(this,u);
    leaveRoadWork(u);
    cancelTownRun(u);
    cancelPackPasture(this,u);
    interruptSiegeRam(this,u);
    if(u.sitePreparationId!==undefined)releaseSitePreparationWorker(this,u);
    u.foodRole=undefined;
    u.tradeLoading=undefined;
    delete u.goatSearchPen;
    pauseHousingWorker(this,u);
    pauseBuildingRepair(this,u);
    delete u.huntTrail;
    pausePracticalHelper(this,u);
    if(u.boat){const hull=this.state.boats?.find(b=>b.id===u.boat!.id&&b.captain===u.id);if(hull)delete hull.exploration;}
    if(u.tradedTeaching)cancelTradedTeaching(this,u.id);
    pauseProductionLesson(this,u);
    pauseConstructionQueue(this,u);
    releaseConstructionWorker(this,u);
    pauseCoastalTrade(this,u);
    pauseArmorRepair(this,u);
    pauseGarmentRepair(this,u);
    // A temporary weapon loan doesn't replace the maker's paid assignment.
    if(reason!=='defense-return')pauseProduction(this,u);
    pauseWildWork(this,u);
    pauseFibreWork(this,u);
    if(u.clayWork)u.clayWork.paused=true;
    delete u.herdWork;
    if(u.seasonCampId!==undefined)leaveCamp(this,u);
    u.exploreAfterDelivery=undefined;
    interruptCampRelocation(this,u);
    u.contactDemand=undefined;u.contactAttackTargetId=undefined;u.contactSurrender=undefined;u.stationOnArrival=undefined;
    cancelSocietyMission(this,u);
    releaseConflictAssignment(this,u);
    releaseTreeWorker(this,u);
    // Returning a borrowed weapon leaves the original trip active or paused as it was.
    if(reason!=='defense-return')pauseWaterCollection(u);
    cancelPlanting(this,u);
    if(u.copperStudy)pauseCopperStudy(this,u);
    u.repatriating=undefined;
    u.tributeJourney=undefined;u.buildOrder=undefined;u.escortId=undefined;u.demobilizing=undefined;u.returnAfterCombat=undefined;u.massRaidTarget=undefined;
    releaseTradeReservation(this,u);
    u.resting=undefined;u.envoy=undefined;u.searchJob=undefined;u.recalled=undefined;u.scout=undefined;u.visit=undefined;
    u.foundingJourney=undefined;u.drill=undefined;delete u.drillHall;delete u.drillField;u.studyCrop=undefined;delete u.tryWork;u.emergency=undefined;
    u.trade=null;u.tradeTeam=0;u.procurement=undefined;u.customOffer=undefined;u.shelterId=undefined;
    if(u.expedition)u.expedition.returning=false;
    if(u.weaponWork)u.weaponWork.paused=true;
    if(u.tamingWork)u.tamingWork.paused=true;
    if(u.husbandryWork)u.husbandryWork.paused=true;
    pauseHaulageWork(u,this);
    pauseFarmToolWork(u,this);
    this.paths.delete(u.id);u.stuckT=0;
  }

  /** Gun crews stay with their piece: it gets the order. Others sent to a piece of ours without hands serve it. Returns who is left for the order itself. */
  private toGuns(units:Unit[],x:number,z:number,attackMove:boolean){
    if(!this.state.guns)return units;
    const piece=gunNear(this,{x,z}),rest=piece?.team===0&&!units.some(u=>u.gunId===piece.id)?units.filter(u=>!(u.gunId===undefined&&u.type!=='leader'&&u.type!=='cavalry'&&join(this,piece,u))):units;
    for(const u of rest)delete u.storm;
    const left=gunOrder(this,rest,attackMove&&this.state.units.some(u=>u.hp>0&&this.isFoe(0,u.team)&&Math.hypot(u.x-x,u.z-z)<9)?{ground:{x,z}}:{move:{x,z}});if(left.length<units.length)this.onSfx('move');return left;
  }
  issueMove(x: number, z: number, attackMove = false) {
    if (this.selectedBoat !== null) {
      const b = this.state.boats?.find(b => b.id === this.selectedBoat && b.hp > 0 && b.team === 0);
      if (!b) this.selectedBoat = null;
      else { sailShips(this,chosenShips(this),{x,z},attackMove); return; }
    }
    const selected=this.selectedUnits().filter(u=>!u.prisoner);
    for(const u of selected)delete u.nextManualJob;
    if(!selected.length&&this.selectedUnits().some(u=>u.prisoner)){this.banner('Use prisoner escort or release actions for a person in custody',4);return;}
    const ships=chosenShips(this);if(ships.length)sailShips(this,ships,{x,z},attackMove);
    const units = this.toGuns(selected.filter(u=>u.boat?.phase!=='aboard'),x,z,attackMove);
    if(selected.length&&!units.length)return;
    if (!units.length) {
      if (this.state.selBld && this.state.selBld.team === 0) {
        this.state.selBld.rally = { x, z };
      }
      return;
    }
    heed(this,units.filter(fighter));
    if(units.every(u=>isRouted(u))){this.banner('They have broken and will not listen until they rally',4);return;}
    if(!attackMove&&intoTheEnemy(this,units,x,z))attackMove=true; // sent among the enemy they go in fighting, not with their backs to the spears
    tellTwice(this,units,x,z);
    const slots = this.slotOffsets(units, x, z);
    units.forEach((u, i) => {
      if(isRouted(u))return;
      const priorOwner=commandOwnerBefore(this,u);
      delete u.standingGuard;releaseGuardDuty(this,u.id);
      this.interruptMission(u);
      const { ox, oz } = slots[i];
      u.tx = x + ox;
      u.tz = z + oz;
      u.pillage = -1;
      u.stationOnArrival = !attackMove;
      u.workReason = attackMove ? "Advancing toward the ordered destination" : "Moving to your destination, then waiting for orders";
      u.order = attackMove ? "attackmove" : "move";
      u.attackDestination = attackMove ? { x: u.tx, z: u.tz } : null;
      if(attackMove&&playerCombatant(u)){
        const tactic=newAdvanceTactic(this,{x:u.tx,z:u.tz},{x:ox,z:oz},i);
        u.playerTactical=tactic;u.attackDestination={...tactic.rally};u.tx=tactic.rally.x;u.tz=tactic.rally.z;u.stationOnArrival=true;
      }
      u.target = null;
      u.node = null;
      if(!attackMove)commandIssued(this,u,'move',undefined,priorOwner,{x:u.tx,z:u.tz});
    });
    if(attackMove)standAdvance(this,units);
    this.onSfx("move");
  }

  /** A direct player attack is not the separate Raid/Pillage campaign command. */
  issuePlayerAttack(target:Unit|Building){
    if(target.team===0||target.hp<=0||!this.visibleAt(target.x,target.z))return false;
    heed(this,this.selectedUnits().filter(fighter));const units=this.selectedUnits().filter(u=>!u.prisoner&&!u.shelterId&&u.boat?.phase!=='aboard'&&!isDependent(this,u)&&!isRouted(u));
    if(!units.length)return false;
    for(const u of units)delete u.storm;
    if(this.state.guns){const left=gunOrder(this,units,{at:target});if(left.length<units.length){this.onSfx('move');if(!left.length)return true;units.splice(0,units.length,...left);}}
    if(target.kind==='unit'){target.contactSurrender=undefined;if(target.repatriating)target.repatriating=undefined;}
    // Pointed at one man of a fighting band, foot and horse go for the band, and so does a company of shooters: five hundred guns are not all for one man. A few bows or guns keep the mark.
    const many=units.filter(u=>u.range>=8&&fighter(u)).length>8,band=inBand(this,target)?units.filter(u=>(many||u.range<8)&&fighter(u)):[];
    if(band.length>=4){for(const u of band)releaseGuardDuty(this,u.id);orderAssault(this,band,{x:target.x,z:target.z});}
    const closing=new Set(band.length>=4?band:[]),rest=units.filter(u=>!closing.has(u));
    const slots=this.slotOffsets(rest,target.x,target.z),ranks={melee:0,ranged:0};
    rest.forEach((u,i)=>{
      delete u.standingGuard;releaseGuardDuty(this,u.id);this.interruptMission(u);
      const t=newFocusTactic(this,u,target,{x:slots[i].ox,z:slots[i].oz},ranks[u.range>=8?'ranged':'melee']++);
      u.playerTactical=t;u.pillage=-1;u.attackDestination=null;u.stationOnArrival=true;u.target=target;u.node=null;
      u.order='attack';const p=tacticalApproach(this,u,target,t);u.tx=p.x;u.tz=p.z;
      u.workReason='Attacking the selected target';
    });
    standOrder(this,units,target,target.team);
    this.onSfx('move');return true;
  }

  /** Attack: a named target, a place, or whoever is nearest in sight. Returns how many went. */
  issueAssault(target?:Unit|Building|{x:number;z:number}){
    const ships=chosenShips(this);if(ships.length){const n=shipsAssault(this,ships,target);if(n)return n;}
    heed(this,this.selectedUnits().filter(fighter));const all=this.selectedUnits().filter(u=>!u.prisoner&&!u.shelterId&&!u.boat&&!isDependent(this,u)&&fighter(u)&&!isRouted(u)),units=this.state.guns?gunOrder(this,all,!target?{free:true}:'kind' in target?{at:target as Unit|Building}:{ground:target}):all;for(const u of units)delete u.storm;if(!units.length)return all.length;
    let at=target??nearestEnemy(this,units);if(!at)return 0;
    const owner=(at as Partial<Unit|Building>).team;if(owner!==undefined&&owner!==0&&owner!==3)this.makeHostile(owner);
    for(const u of units)releaseGuardDuty(this,u.id);
    // Against a band they come on in their ranks; at one man or a wall they go straight.
    if('kind' in at&&(!target||at.kind==='unit'&&units.length>5)&&inBand(this,at as Unit|Building))at={x:at.x,z:at.z};
    const n=orderAssault(this,units,at);if(n)this.onSfx("move");{const foe=owner??nearestEnemy(this,units)?.team;if(n&&foe!==undefined&&foe!==3)standOrder(this,units,at,foe);}return n;
  }
  /** Break off and go home together: the player's own order, by the same rule every people uses. */
  issueRetreat(){
    const ships=chosenShips(this);if(ships.length)return shipsHome(this,ships);
    const units=this.selectedUnits().filter(u=>!u.prisoner&&!u.shelterId&&!u.boat&&!isDependent(this,u)&&fighter(u));
    if(!units.length)return 0;
    for(const u of units)delete u.storm;
    if(this.state.guns){const home=this.campOf(0),a=units[0],d=Math.hypot(home.x-a.x,home.z-a.z)||1,k=Math.min(1,45/d),left=gunOrder(this,units,{back:{x:a.x+(home.x-a.x)*k,z:a.z+(home.z-a.z)*k}});if(!left.length)return units.length;units.splice(0,units.length,...left);}
    for(const u of units){delete u.standingGuard;releaseGuardDuty(this,u.id);}
    const n=withdrawFighters(this,units,'order');
    if(n)this.onSfx("move");return n;
  }

  issueAttack(target: Unit | Building) {
    if (target.hp <= 0 || (target.team !== 0 && !this.visibleAt(target.x, target.z))) return;
    if(target.kind==='unit'){target.contactSurrender=undefined;if(target.repatriating)target.repatriating=undefined;}
    for (const u of this.selectedUnits().filter(u=>!u.prisoner)) { delete u.standingGuard;releaseGuardDuty(this,u.id);this.interruptMission(u);u.attackDestination = null; u.pillage = -1; }
    const selected = this.selectedUnits().filter(u=>!u.prisoner);
    const anyMil = selected.some((u) => u.type !== "worker" && u.type !== "leader");
    if (target.kind === "building" && target.team !== 0 && (anyMil || !selected.length)) {
      this.issuePillage(target,true);
      return;
    }
    if (target.team !== 0 && (anyMil || !selected.length)) {
      if (this.marchMilitary(target.x, target.z, target, "attack")) {
        for(const u of this.commandedMilitary())u.pillage=target.team;
        standOrder(this,this.commandedMilitary(),target,target.team);
        this.onSfx("move");
        return;
      }
    }
    const units = selected;
    const slots = this.slotOffsets(units, target.x, target.z);
    units.forEach((u, i) => {
      const { ox, oz } = slots[i];
      u.target = target;
      u.order = "attack";
      u.tx = target.x + ox;
      u.tz = target.z + oz;
    });
    if (target.team !== 0)for(const u of units)u.pillage=target.team;
    if (units.length) this.onSfx("move");
  }

  commandedMilitary() {
    const selected = this.selectedUnits();
    return (selected.length ? selected : this.state.units).filter(
      u => u.team === 0 && u.hp > 0 && !u.prisoner && u.type !== "leader" && !isDependent(this, u) &&
        (u.type !== "worker" || selected.length > 0),
    );
  }

  marchMilitary(
    tx: number,
    tz: number,
    target: Unit | Building | null,
    order: "attack" | "attackmove",
    raiding = false,
  ) {
    const mil = this.commandedMilitary();
    const marchingWork = new Map<Unit,NonNullable<Unit['called']>>();
    if(raiding)for(const u of mil){
      if(u.called&&u.militia&&!protectedStandingService(this,u)&&u.escortId===undefined&&!hasPrisonerGuardDuty(this,u.id))marchingWork.set(u,u.called);
    }
    for(const u of mil){delete u.standingGuard;releaseGuardDuty(this,u.id);}
    if (!mil.length) return false;
    const slots = this.slotOffsets(mil, tx, tz, raiding);
    mil.forEach((u, i) => {
      this.interruptMission(u);
      const savedWork=marchingWork.get(u);
      if(savedWork)u.called=savedWork;
      const { ox, oz } = slots[i];
      u.tx = tx + ox;
      u.tz = tz + oz;
      u.order = order;
      u.attackDestination = order === "attackmove" ? { x: u.tx, z: u.tz } : null;
      u.target = order === "attackmove" ? null : target;
      u.node = null;
      u.selected = true;
    });
    return true;
  }

  connectedCamp(start: Building) {
    const team = start.team;
    const pool = this.state.buildings.filter((b) => b.team === team && b.hp > 0);
    const seen = new Set<number>([start.id]);
    const out: Building[] = [start];
    let i = 0;
    while (i < out.length) {
      const cur = out[i++];
      for (const b of pool) {
        if (seen.has(b.id)) continue;
        if (Math.hypot(b.x - cur.x, b.z - cur.z) > 20) continue;
        seen.add(b.id);
        out.push(b);
      }
    }
    return out;
  }

  nextPillage(u: Unit): Building | null {
    if (u.pillage < 0) return null;
    let best: Building | null = null;
    let bd = 1e12;
    for (const b of this.state.buildings) {
      if (!missionMayTargetBuilding(this,u,b) || leaveToFire(this,u,b) || b.hp>0&&raidWarAblaze(this,b) || b.plannedCost || earthwork(b) || (b.hp<=0 && !(u.townGoal!=='burn'&&u.townGoal!=='prisoners'&&b.lootTeam===u.team&&b.raidLoot&&Object.values(b.raidLoot).some(n=>(n||0)>0))) || b.team !== u.pillage || (u.team === 0 && !this.exploredAt(b.x, b.z))) continue;
      const d = u.townGoal==='burn'?(Math.hypot(b.x-u.x,b.z-u.z)+burnOrder(b))**2:(b.x - u.x) ** 2 + (b.z - u.z) ** 2;
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
    return best;
  }

  /** A raid on a village is not over while its people still stand: the nearest visible, reachable living person of the raided society. */
  raidFoeNear(u: Unit, radius = 45): Unit | null {
    if (u.pillage < 0 || u.pillage === 3 && u.team === 3) return null;
    let best: Unit | null = null, bd = radius * radius;
    for (const o of this.state.units) {
      if (o.hp <= 0 || o.team !== u.pillage || o.shelterId || o.prisoner || !this.isFoe(u.team, o.team)) continue;
      if (u.team === 0 && !this.visibleAt(o.x, o.z)) continue;
      if (!missionMayTargetCivilian(this, u, o)) continue;
      const d = (o.x - u.x) ** 2 + (o.z - u.z) ** 2;
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }

  issuePillage(target: Building,standingAttack=false) {
    if (target.team === 0 || (target.hp<=0 && !(target.lootTeam===0&&target.raidLoot&&Object.values(target.raidLoot).some(n=>(n||0)>0))) || !this.exploredAt(target.x, target.z)) {
      this.banner("Explore a rival settlement before ordering a raid", 1.8);
      return;
    }
    const mil = this.commandedMilitary();
    if (!this.marchMilitary(target.x, target.z, target, "attackmove", true)) {
      this.banner("Select adults to raid", 1.8);
      this.onSfx("invalid");
      return;
    }
    for (const u of mil) {u.pillage = target.team;u.returnAfterCombat=true;}
    if(standingAttack)standOrder(this,mil,target,target.team);
    const name = this.tribe(target.team)?.name || "the camp";
    this.banner(mil.length + " villagers raid " + name + " — move or stop to withdraw", 2.2);
    this.onSfx("pillage");
  }

  defendHome(team: number) {
    const hall = this.state.buildings.find(
      (b) => b.team === team && b.type === "townhall" && b.hp > 0,
    );
    if (!hall) return;
    let threat: Unit | Building | null = null;
    let bd = 28 * 28;
    for (const u of this.state.units) {
      const d = (u.x - hall.x) ** 2 + (u.z - hall.z) ** 2;
      if(d>=bd||u.team===team||u.hp<=0||u.prisoner||u.boat?.phase==='aboard'||(team===0&&!this.visibleAt(u.x,u.z))||contactYieldingTo(this,u,team)||isSocietyPeaceMessengerFor(this,u,team)||!this.isFoe(team,u.team)||peacefulTraderFor(this,u,team))continue;
      if (d < bd) {
        bd = d;
        threat = u;
      }
    }
    if (!threat) return;
    const mil = this.state.units.filter(
      (u) => u.team === team && u.hp > 0 && u.type !== "worker" && u.type !== "leader",
    );
    for (const u of mil) {
      if(team===0&&explicitArmedOrder(this,u))continue;
      if (u.societyMissionId || u.escortId!==undefined || u.visit || u.trade || u.recalled || u.order === "hold" || u.pillage >= 0 || Math.hypot(u.x - hall.x, u.z - hall.z) > 36)
        continue;
      if (
        u.order === "attack" &&
        u.target &&
        u.target.hp > 0 &&
        Math.hypot(u.x - hall.x, u.z - hall.z) < 22
      )
        continue;
      if (u.pillage >= 0 && Math.hypot(u.x - hall.x, u.z - hall.z) > 36) {
        u.pillage = -1;
      }
      u.order = "attackmove";
      u.target = threat;
      u.tx = threat.x;
      u.tz = threat.z;
    }
  }

  makeHostile(team: number) {
    if (team === 3) return;
    const tr = this.tribe(team);
    if (!tr || team === 0) return;
    if(tr.hostile){recordDiplomaticLegal(this,team,true);return;}
    declareSocietyHostility(this,0,team);
    tr.ally = false;
    tr.trust = 0;
    tr.hostile = true;
    tr.aggro = team === 1 ? 0.75 : 0.35;
    tr.lastRaid = 50;
    this.banner(tr.name + " takes up arms", 2.4);
  }

  isAlly(team: number) {
    if (team === 0) return true;
    const tr = this.tribe(team);
    return !!tr && tr.ally && !tr.hostile && team !== 3;
  }

  isFoe(a: number, b: number) {
    if(a===b)return false;
    if(a===3||b===3)return true;
    if(a===0)return !!this.tribe(b)?.hostile;
    if(b===0)return !!this.tribe(a)?.hostile;
    if(!this.state.societyRelations?.length)return false;
    return societiesAreFoes(this,a,b);
  }

  agreeTruce(team: number) {
    const rival = this.tribe(team);
    if (!rival || team === 0 || team === 3) return;
    agreeSocietyTruce(this,0,team);
    rival.hostile = false;
    rival.tension = 0;
    rival.trust = Math.max(0.4, rival.trust || 0);
    rival.recoveryUntil = this.state.time + 600;
    rival.lastRaid = 600;
    for (const u of this.state.units) {
      if (u.team !== team && u.team !== 0) continue;
      if(u.massRaidTarget!==undefined&&this.state.buildings.some(b=>b.id===u.massRaidTarget&&b.team===team)){
        u.massRaidTarget=undefined;u.returnAfterCombat=true;
      }
      if (u.emergency) u.emergency.until = this.state.time;
      if (u.type === "worker" && !u.target && u.pillage < 0) continue;
      u.target = null;
      u.pillage = -1;
      u.attackDestination = null;
      const home = this.campOf(u.team);
      u.tx = home.x;
      u.tz = home.z;
      u.order = "move";
    }
    this.state.projectiles = this.state.projectiles.filter(
      (p) =>
        !((p.team === team && p.target?.team === 0) || (p.team === 0 && p.target?.team === team)),
    );
    this.banner("Truce agreed with " + rival.name + " — forces withdraw for ten minutes", 4);
  }

  offerCompact(team: number) {
    if(team<=0||team===3||!this.tribe(team)||this.tribe(0).food<COMPACT_RULES.food)return false;
    if(knownDiplomaticRelation(this,team).compactUntil>this.state.time){this.banner('The known grazing compact still holds',4);return false;}
    return this.sendDelegation(team,'compact');
  }

  offerPact(team?: number) {
    const rival = team != null ? this.tribe(team) : this.pickTradeRival();
    if (!rival || rival.id === 0 || rival.id === 3 || !rival.alive) return;
    if (rival.hostile) {
      this.banner(rival.name + " will not treat while at war", 1.6);
      return;
    }
    if (rival.ally) {
      this.banner("The pact with " + rival.name + " already holds", 1.4);
      return;
    }
    const gift = { food: 36, wood: 16 };
    if (!this.canAfford(0, gift)) {
      this.banner("A pact needs a gift of berries and logs", 1.7);
      this.onSfx("invalid");
      return;
    }
    this.spend(0, gift);
    rival.ally = true;
    rival.aggro = 0;recordDiplomaticLegal(this,rival.id,false);
    this.banner("Pact with " + rival.name + " — we stand together", 2.4);
    this.onSfx("age");
    const hall = this.state.buildings.find(
      (b) => b.team === 0 && b.type === "townhall" && b.hp > 0,
    );
    const theirs = this.state.buildings.find(
      (b) => b.team === rival.id && b.type === "townhall" && b.hp > 0,
    );
    if (hall && theirs) {
      const u = this.spawnUnit("spearman", theirs.x + 4, theirs.z + 3, rival.id);
      u.order = "move";
      u.tx = hall.x - 6;
      u.tz = hall.z;
    }
  }

  callAlliesTo(x: number, z: number) {
    for (const tr of this.state.tribes) {
      if (!tr.ally || tr.hostile || !tr.alive || tr.id === 0 || tr.id === 3) continue;
      const mil = this.state.units.filter(
        (u) => u.team === tr.id && u.hp > 0 && u.type !== "worker" && u.type !== "leader",
      );
      for (const u of mil.slice(0, 4)) {
        u.order = "attackmove";
        u.tx = x;
        u.tz = z;
      }
    }
  }

  spawnRaid() {
    const sent=dispatchExistingCampRaid(this);
    this.state.raidT=sent?(480+Math.random()*240)/difficulty(this).raid:60;
  }

  /** Retire pointers to removed units without changing orders or arrows already in flight. */
  clearDepartedTargets(departed: ReadonlySet<Unit>) {
    for (const unit of this.state.units) {
      if (unit.target?.kind === "unit" && departed.has(unit.target)) unit.target = null;
    }
    for (const arrow of this.state.projectiles) {
      if (arrow.target?.kind === "unit" && departed.has(arrow.target)) arrow.target = null;
    }
  }

  tickRaiders(dt: number) {
    removeDepartedFrontierRaiders(this);tickBands(this);
    finishSeaRaid(this);
    if(!canScheduleSeaRaid(this))return;
    this.state.raidT -= dt*unrest(this);
    if (this.state.raidT > 0) return;
    if(this.state.units.filter(u=>u.team===3&&u.hp>0&&!u.prisoner).length<4){
      // Avoid scanning the entire coastline repeatedly when isolated geography has no route.
      this.spawnRaid();this.state.raidT=Math.max(90,this.state.raidT);return;
    }
    // A finite camp has already paid for a real scout and must still pass
    // every route, defence and supply check. Give the first report a chance
    // before it expires. Later raids retain the usual threat roll and respite.
    if(this.state.finiteRaiderCampVersion===1 && this.state.raidWave===0 &&
        (this.state.worldgenVersion??1)>=21 && difficulty(this).raid>=1){
      this.spawnRaid();
      return;
    }
    const threat = this.raidThreat(0);
    this.state.raidT = 5 + Math.random() * 7;
    if (Math.random() < Math.min(.95,seaRaidArrivalChance(threat,this.isNight())*difficulty(this).raid)) this.spawnRaid();
    else this.state.raidT = 10 + Math.random() * 22;
  }

  spawnWildlife() {
    const list: Critter[] = [];
    const random = mulberry32(this.state.seed ^ 0x48e2ad);
    const r = this.world.islandR || 140;
    const camps = this.world.camps.map(c => {
      const home = this.campOf(c.team);
      return { ...c, x: home.x, z: home.z };
    });
    const habitatCamp = (kind: "plains" | "forest" | "hills") => {
      const biome = this.world.biomes.find(b => b.kind === kind);
      if (!biome) return 0;
      let best = 0, distance = Infinity;
      for (let i = 0; i < camps.length; i++) {
        const d = Math.hypot(camps[i].x - biome.x, camps[i].z - biome.z);
        if (d < distance) { distance = d; best = i; }
      }
      return best;
    };
    // Grazing needs the same reachable land as hunters. A height check alone
    // could populate an inaccessible riverbank or the side of a sheer cliff.
    this.rebuildWalk();
    const accessible = (home: {x:number;z:number}, x:number, z:number) => {
      if (!this.walkable(x,z) || !this.workBoard.connected(this,home.x,home.z,x,z)) return false;
      const distance = Math.hypot(x-home.x,z-home.z);
      if(distance<18 || distance>72 || (!this.world.options&&Math.hypot(x,z)>r-6))return false;
      const steps=Math.ceil(distance/2);
      let previous=this.height(home.x,home.z);
      for(let i=1;i<=steps;i++){
        const h=this.height(home.x+(x-home.x)*i/steps,home.z+(z-home.z)*i/steps);
        if(h<this.waterAt(home.x+(x-home.x)*i/steps,home.z+(z-home.z)*i/steps)+.35 || Math.abs(h-previous)>1.4)return false;
        previous=h;
      }
      return true;
    };
    const kinds: {
      species: Critter["species"];
      n: number;
      hp: number;
      scale: number;
      near: number;
    }[] = [
      { species: "deer", n: 12 + ((random() * 9) | 0), hp: 3, scale: 1.15, near: habitatCamp("plains") },
      { species: "boar", n: 10 + ((random() * 7) | 0), hp: 4, scale: 1.05, near: habitatCamp("forest") },
      { species: "goat", n: 16 + ((random() * 11) | 0), hp: 2, scale: 0.95, near: habitatCamp("hills") },
      { species: "bird", n: 10 + ((random() * 8) | 0), hp: 1, scale: 0.7, near: -1 },
    ];
    // generated maps (v20) size each wild group from the matching biome area; older worlds keep the fixed counts
    const plan = this.world.mapgen?.wildlife?.counts;
    if (plan) for (const kind of kinds) { const n = plan[kind.species as keyof typeof plan]; if (n !== undefined) kind.n = n; }
    const playerCamp = camps.findIndex(camp => camp.team === 0);
    const goats = kinds.find(kind => kind.species === 'goat');
    if ((this.state.worldgenVersion ?? 1) >= 18 && goats && playerCamp >= 0 && goats.near !== playerCamp) {
      const localHerdSize = Math.min(8,Math.floor(goats.n/2));
      goats.n -= localHerdSize;
      kinds.splice(kinds.indexOf(goats), 0, { ...goats, n: localHerdSize, near: playerCamp });
    }
    for (const k of kinds) {
      let placed = 0;
      let tries = 0;
      const home = k.near >= 0 ? camps[k.near] : null;
      const grazing: {x:number;z:number}[]=[];
      if(home)for(let attempt=0;attempt<180 && grazing.length<3;attempt++){
        const a=random()*Math.PI*2,d=grazing.length===0?24+random()*10:34+random()*20;
        const x=home.x+Math.sin(a)*d,z=home.z+Math.cos(a)*d;
        if(!accessible(home,x,z)||grazing.some(p=>Math.hypot(p.x-x,p.z-z)<14))continue;
        grazing.push({x,z});
      }
      while (placed < k.n && tries < k.n * 18) {
        tries++;
        const anchor=grazing.length?grazing[Math.min(grazing.length-1,Math.floor(placed*grazing.length/k.n))]:null;
        const a = random() * Math.PI * 2;
        const d = anchor ? 2 + random()*8 : home ? 22 + random() * 50 : 18 + random() * (r - 22);
        const x = (anchor?.x ?? home?.x ?? 0) + Math.sin(a) * d;
        const z = (anchor?.z ?? home?.z ?? 0) + Math.cos(a) * d;
        const h = this.height(x, z);
        if (k.species !== "bird" && h < this.waterAt(x,z) + 0.35) continue;
        if(home && (!accessible(home,x,z)||list.some(c=>Math.hypot(c.x-x,c.z-z)<1.2)))continue;
        if (this.world.camps.some((c) => Math.hypot(c.x - x, c.z - z) < 12) && k.species !== "goat")
          continue;
        list.push({
          id: this.id(),
          species: k.species,
          grazing: k.species!=="bird"?{x:anchor?.x??x,z:anchor?.z??z}:undefined,
          x,
          y: k.species === "bird" ? h + 7 + random() * 5 : h,
          z,
          facing: random() * Math.PI * 2,
          vx: 0,
          vz: 0,
          wanderT: random() * 4,
          hp: k.hp,
          maxHp: k.hp,
          fly: random() * Math.PI * 2,
          scale: k.scale * (0.88 + random() * 0.22),
        });
        placed++;
      }
    }
    this.state.wildlife = list;
    // New games use the activity-based behaviour model; saves without the flag keep the legacy random walk.
    initAnimalGroups(this);
    spawnWolfPacks(this,Math.max(1,Math.round(list.filter(c=>c.species==='deer'||c.species==='goat').length/18)));
  }

  spawnRegions() {
    const ir = this.world.islandR || 160;
    const camps = this.world.camps;
    const p = camps[0] || { x: 0, z: 38 };
    const red = camps[1] || { x: ir * 0.5, z: -ir * 0.4 };
    const ash = camps[2] || { x: -ir * 0.5, z: -ir * 0.4 };
    const rx = this.world.ridgeNx || 1;
    const rz = this.world.ridgeNz || 0;
    const high = { x: rx * ir * 0.42, z: rz * ir * 0.42 };
    const river = this.world.rivers?.[0];
    const mid = river?.pts?.[Math.floor((river.pts.length - 1) / 2)];
    const mouth = mid || { x: ir * 0.5, z: 0 };
    const coastA = Math.atan2(p.x, p.z) + Math.PI;
    const coast = { x: Math.sin(coastA) * ir * 0.58, z: Math.cos(coastA) * ir * 0.58 };
    const pine = { x: (ash.x + high.x) * 0.5, z: (ash.z + p.z) * 0.35 };
    const rad = ir * 0.3;
    const specs: {
      name: string;
      x: number;
      z: number;
      res: ResKind;
      cluster: number;
      clusterName: string;
    }[] = [
      { name: "Home Vale", x: p.x, z: p.z, res: "food", cluster: 1, clusterName: "Riverlands" },
      { name: "Redridge", x: red.x, z: red.z, res: "stone", cluster: 0, clusterName: "Highlands" },
      { name: "Ashwood", x: ash.x, z: ash.z, res: "wood", cluster: 2, clusterName: "Wildwood" },
      {
        name: "Highspire",
        x: high.x,
        z: high.z,
        res: "stone",
        cluster: 0,
        clusterName: "Highlands",
      },
      {
        name: "Rivermouth",
        x: mouth.x,
        z: mouth.z,
        res: "food",
        cluster: 1,
        clusterName: "Riverlands",
      },
      {
        name: "Copper Coast",
        x: coast.x,
        z: coast.z,
        res: "copper",
        cluster: 2,
        clusterName: "Wildwood",
      },
      { name: "Pinehold", x: pine.x, z: pine.z, res: "wood", cluster: 2, clusterName: "Wildwood" },
    ];
    this.state.regions = specs.map((n) => ({
      id: this.id(),
      name: n.name,
      x: n.x,
      z: n.z,
      r: rad,
      res: n.res,
      owner: -1,
      cluster: n.cluster,
      clusterName: n.clusterName,
    }));
    this.tickRegions();
  }

  regionAt(x: number, z: number): Region | null {
    let best: Region | null = null;
    let bd = 1e12;
    for (const r of this.state.regions) {
      const d = (r.x - x) ** 2 + (r.z - z) ** 2;
      if (d < r.r * r.r && d < bd) {
        bd = d;
        best = r;
      }
    }
    return best;
  }

  tickRegions() {
    const claims=new Map(this.state.buildings.filter(b=>b.type==="cornerstone"&&this.finished(b)).map(b=>[b.id,frontierStatus(this,b).strength]));
    for (const r of this.state.regions) {
      const counts = this.state.tribes.map(()=>0);
      for (const b of this.state.buildings) {
        if (!this.finished(b) || b.team === 3) continue;
        if (Math.hypot(b.x - r.x, b.z - r.z) < r.r) counts[b.team] += claims.get(b.id)??1;
      }
      for (const u of this.state.units) {
        if (u.hp <= 0 || u.team === 3) continue;
        if (Math.hypot(u.x - r.x, u.z - r.z) < r.r) counts[u.team] += 0.35;
      }
      let owner = -1;
      let best = 0;
      for (let t = 0; t < this.state.tribes.length; t++) {
        if (counts[t] > best) {
          best = counts[t];
          owner = t;
        } else if (counts[t] === best && counts[t] > 0) owner = -1;
      }
      if (best === 0) owner = -1;
      r.owner = owner;
    }
  }

  clusterHeld(cluster: number, team = 0) {
    const parts = this.state.regions.filter((r) => r.cluster === cluster);
    return parts.length > 0 && parts.every((r) => r.owner === team);
  }

  tickYields(dt: number) {
    this.state.yieldT -= dt;
    if (this.state.yieldT > 0) return;
    this.state.yieldT = 48 + Math.random() * 28;
    const reroll = (list: import("./types").ResourceNode[]) => {
      for (const n of list) {
        if (n.amount <= 0) continue;
        const roll = Math.random();
        n.rich = roll < 0.34 ? 0.52 : roll < 0.78 ? 1 : 1.48;
      }
    };
    reroll(this.state.trees);
    reroll(this.state.forage);
    reroll(this.state.fish);
  }

  influenceAt(x: number, z: number, team: number) {
    return geographicInfluenceAt(this,x,z,team);
  }

  tickInfluence(dt: number) {
    const hall0 = this.state.buildings.find(
      (b) => b.team === 0 && b.type === "townhall" && b.hp > 0,
    );
    if (!hall0) return;
    for (const tr of this.state.tribes) {
      if (tr.id === 0 || tr.id === 3 || !tr.alive) continue;
      if(!geographicInfluenceReady(this,0)||!geographicInfluenceReady(this,tr.id)){
        // Fields still computing must not invent overlap anger. Natural cooling
        // continues only when the tribe has no witnessed claim; a known old claim
        // remains a grievance until an observer revises it.
        const known=this.state.observedClaims?.some(m=>m.observer===tr.id&&m.active);
        if(!known){
          tr.tension=Math.max(0,Math.min(1,tr.tension+difficultyGrievance(this,grievanceChange(dt,tr.aggro,tr.expand,tr.trust||0,0,0))));
        }
        continue;
      }
      if (!tr.hostile && (tr.peaceTerm==='puppet' || (tr.recoveryUntil||0)>this.state.time)) continue;
      const hall = this.state.buildings.find(
        (b) => b.team === tr.id && b.type === "townhall" && b.hp > 0,
      );
      if (!hall) {
        tr.tension = Math.max(0, tr.tension - 0.001 * dt);
        continue;
      }
      const samples = [
        { x: hall0.x, z: hall0.z },
        { x: hall.x, z: hall.z },
        { x: (hall0.x + hall.x) / 2, z: (hall0.z + hall.z) / 2 },
      ];
      let overlap = 0;
      for (const s of samples) {
        overlap += Math.min(this.influenceAt(s.x, s.z, 0), this.influenceAt(s.x, s.z, tr.id));
      }
      // Only known overlapping claims can cause diplomatic pressure.
      if (!rivalKnows(this,tr.id,hall0.x,hall0.z)) overlap=0;
      const trespassers = this.state.units.filter(u => u.team === 0 && u.hp > 0 && u.order === "gather" && u.node &&
        !("type" in u.node && u.node.team === 0) && this.influenceAt(u.node.x,u.node.z,tr.id)>Math.max(0,this.influenceAt(u.node.x,u.node.z,0)) && rivalKnows(this,tr.id,u.x,u.z) &&
        !tr.ally && !((tr.compactUntil || 0)>this.state.time && u.job === "food"));
      const previous = tr.tension;
      tr.tension += difficultyGrievance(this,grievanceChange(dt,tr.aggro,tr.expand,tr.trust||0,trespassers.length,overlap));
      if(!tr.hostile)tr.tension=Math.min(tr.tension,Math.max(previous,frontierGraceCap(this.state.time,grievanceTemper(tr.aggro,tr.expand,tr.trust||0).warThreshold,yearSecondsOf(this.state))));
      if (trespassers.length) {
        tr.trust = Math.max(0,(tr.trust || 0)-0.008*dt);
        if (previous < 0.28 && tr.tension >= 0.28) queueDiplomaticMessage(this,tr.id,'frontier',undefined,undefined,'resources');
        if (tr.tension >= grievanceTemper(tr.aggro,tr.expand,tr.trust||0).warThreshold && !tr.hostile && frontierGraceCap(this.state.time,1,yearSecondsOf(this.state))===Infinity) {
          tr.hostile = true;
          queueDiplomaticMessage(this,tr.id,'frontier',undefined,undefined,'resources');
        }
      }
      tr.tension = Math.max(0, Math.min(1, tr.tension));
      const band = tr.tension > 0.72 ? 3 : tr.tension > 0.52 ? 2 : tr.tension > 0.28 ? 1 : 0;
      if (band > tr.tensionBand && this.started && band >= 3) {
        queueDiplomaticMessage(this,tr.id,'frontier',undefined,undefined,'border');
      }
      tr.tensionBand = band;
    }
  }

  tickHarvest() {
    const day = this.clockState().day;
    if (day === this.state.harvestDay) return;
    this.state.harvestDay = day;
    this.tickRegions();
    // Territory improves work on local deposits; it does not generate daily stock.

  }

  tickWildlife(dt: number) {
    const obstacles=new WildlifeObstacles(this.state.buildings.filter(b=>this.solidBuilding(b)));
    const modern=this.state.animalBehaviourVersion===1,active:Critter[]=[];
    // Few residents are ever taming; scanning every unit per animal was O(wildlife x units) each tick.
    const tamers=this.state.units.filter(u=>u.hp>0&&u.tamingWork&&!u.tamingWork.paused&&u.order==='hold');
    for (const c of this.state.wildlife) {
      if (c.hp <= 0) {
        if(updateCarcass(this,c))continue;
        c.wanderT -= dt;
        if (c.wanderT <= 0) {
          c.wanderT = 60;
          // Recovery represents recruitment into a surviving local herd, not instant respawning.
          if (calendar(this).phase > 1) continue;
          if(this.state.megafauna&&!faunaAvailableAt(c.species,worldAge(this)))continue; // FAUNA1: an extinct-by-age species recruits no new herd
          const herd = this.state.wildlife.find(other =>
            other !== c && other.species === c.species && other.hp > 0 &&
            Math.hypot(other.x - c.x, other.z - c.z) < 120);
          if (!herd) continue;
          if (!faunaAllowsBirth(this,c.species)) continue; // populationVersion 1: births only from a viable, regrowing stock
          for (let attempt = 0; attempt < 24; attempt++) {
            const a = (modern?animalRand(this.state.seed,c.id,attempt+Math.floor(this.state.time/60)*31):Math.random()) * Math.PI * 2, d = 8 + (modern?animalRand(this.state.seed,c.id,attempt+7777+Math.floor(this.state.time/60)*31):Math.random()) * 14;
            const x = herd.x + Math.cos(a) * d, z = herd.z + Math.sin(a) * d;
            const y = this.height(x, z);
            if (!this.withinWorld(x,z,4) || !this.walkable(x,z) || !obstacles.clearAt({x,z},wildlifeBodyRadius(c)) || y <= this.waterAt(x,z) + 0.35 ||
                (!this.world.options&&Math.hypot(x, z) >= (this.world.islandR || 140) - 6) || this.visibleAt(x, z)) continue;
            c.hp = c.maxHp;
            c.carcass=undefined;delete c.huntDefense;
            c.grazing={x,z};
            c.x = x; c.z = z; c.y = y + (c.species === "bird" ? 8 : 0);
            c.vx = 0; c.vz = 0;
            faunaBirthSpent(this,c.species);
            break;
          }
        }
        continue;
      }
      const handler=tamers.find(u=>u.tamingWork?.animal===c.id&&Math.hypot(u.x-c.x,u.z-c.z)<24);
      if(handler){c.vx=0;c.vz=0;c.facing=Math.atan2(handler.x-c.x,handler.z-c.z);continue;}
      c.wanderT -= dt;
      // Externally placed animals pinned with a huge legacy wander timer (fixtures, scripted scenes) keep the old tick exactly.
      if(modern&&!(c.wanderT>5000&&!c.beh)){if(this.state.megafauna&&tickFaunaCharge(this,c,dt,obstacles,moveGroundWildlife))continue;if(tickHuntingHazard(this,c,dt,obstacles))continue;active.push(c);continue;}
      if (c.species === "bird") {
        c.fly += dt * 0.7;
        const homeA = c.fly;
        const rad = 10 + (c.id % 5) * 2;
        const cx = Math.sin(c.id) * 30;
        const cz = Math.cos(c.id * 1.3) * 30;
        c.x = cx + Math.sin(homeA) * rad;
        c.z = cz + Math.cos(homeA * 0.85) * rad;
        c.y = this.height(c.x, c.z) + 7 + Math.sin(homeA * 2) * 1.4;
        c.facing = homeA + Math.PI / 2;
        continue;
      }
      if(tickHuntingHazard(this,c,dt,obstacles))continue;
      c.grazing??={x:c.x,z:c.z};
      let near = false;
      for (const u of this.state.units) {
        if (u.hp <= 0) continue;
        if (Math.hypot(u.x - c.x, u.z - c.z) < 7) {
          near = true;
          const a = Math.atan2(c.x - u.x, c.z - u.z);
          c.vx += Math.sin(a) * 8 * dt;
          c.vz += Math.cos(a) * 8 * dt;
          break;
        }
      }
      if (c.wanderT <= 0 && !near) {
        c.wanderT = 2.5 + Math.random() * 5;
        let a = Math.random() * Math.PI * 2;
        // Grazing animals return to their range instead of random-walking away
        // forever. Nearby people still make them flee; no positions are snapped.
        if(Math.hypot(c.x-c.grazing.x,c.z-c.grazing.z)>32)
          a=Math.atan2(c.grazing.x-c.x,c.grazing.z-c.z);
        const spd = c.species === "cattle" || c.species === "ox" ? 2.4 : c.species === "donkey" || c.species === "camel" ? 3.2 : c.species === "horse" ? 3.6 : c.species === "deer" ? 3.4 : c.species === "boar" ? 2.4 : 2.1;
        c.vx = Math.sin(a) * spd;
        c.vz = Math.cos(a) * spd;
        c.facing = a;
      }
      c.vx *= 1 - dt * 0.6;
      c.vz *= 1 - dt * 0.6;
      // Fear accelerates an animal, but must not accumulate unbounded speed.
      // Primitive hunters can approach within spear reach; horses flee fastest.
      const fleeSpeed = wildlifeFleeSpeed(c);
      const velocity = Math.hypot(c.vx,c.vz);
      if (velocity > fleeSpeed) {c.vx *= fleeSpeed/velocity;c.vz *= fleeSpeed/velocity;}
      moveGroundWildlife(this,c,dt,obstacles);
      if (Math.hypot(c.vx, c.vz) > 0.15) c.facing = Math.atan2(c.vx, c.vz);
    }
    if(modern)tickAnimals(this,active,dt,obstacles);
    if(this.state.fauna)birthsWithoutCarcass(this,obstacles);
    return obstacles;
  }

  tickRoutes(dt: number) {
    tickCaravanRoutes(this,dt);
    for (const r of this.state.routes) {
      if(r.caravan)continue;
      if (r.paused) {
        r.status = "Departures paused; existing cargo continues home";
        continue;
      }
      const tr = this.tribe(r.team);
      if (!tr || !tr.alive || tr.hostile) {
        r.status = "Suspended by conflict";
        continue;
      }
      const active = this.state.units.find((u) => u.id === r.workerId && u.hp > 0);
      if (active && (active.order === "trade" || active.carry > 0)) {
        r.status = active.order === "trade" ? "Outbound caravan" : "Cargo returning";
        continue;
      }
      r.workerId = undefined;
      r.t -= dt;
      if (r.t > 0) {
        r.status = "Preparing next caravan";
        continue;
      }
      const cost = { [r.give]: r.giveAmt } as Cost;
      if (!this.canAfford(0, cost)) {
        r.status = "Waiting for available goods";
        continue;
      }
      if (!automaticTradeReady(this,r.give === "food" ? r.giveAmt : 0)) {
        r.status = "Keeping three adults and six minutes of food at home";
        continue;
      }
      const worker = tradeCarrier(this,true);
      if (!worker) {
        r.status = "Waiting for an available adult";
        continue;
      }
      if (this.dispatchTrade(worker, r, tr.id)) {
        r.workerId = worker.id;
        r.t = r.interval * (ageHas(this.state,2,'econ') ? 0.72 : 1);
        r.status = "Outbound caravan";
      }
    }
    if (this.state.routeOffer) return;
    if (this.state.pendingAge || this.state.ended) return;
    if (this.state.routePopups >= 2) {
      this.state.routeOfferT = 180;
      return;
    }
    this.state.routeOfferT -= dt;
    if (this.state.routeOfferT > 0) return;
    if (this.state.time < 180) {
      this.state.routeOfferT = 20;
      return;
    }
    const taken = new Set(this.state.routes.map((r) => r.team));
    const rivals = this.state.tribes.filter(
      (t) =>
        t.id !== 0 &&
        t.id !== 3 &&
        t.alive &&
        !t.hostile &&
        !taken.has(t.id) &&
        knownSettlement(this, t.id) &&
        ((t.trust || 0) >= 0.3 || this.tribe(0).age >= 1),
    );
    if (!rivals.length) {
      this.state.routeOfferT = 40;
      return;
    }
    const rival = rivals[(Math.random() * rivals.length) | 0];
    const spec = rival.spec || "wood";
    const give: ResKind = spec === "food" ? "wood" : "food";
    const get: ResKind =
      spec === "copper" ? "copper" : spec === "stone" ? "stone" : spec === "wood" ? "wood" : "food";
    const giveAmt = give === "food" ? 28 : 22;
    let getAmt = get === "copper" ? 6 : get === "stone" ? 12 : 18;
    if (rival.ally) getAmt = Math.round(getAmt * 1.15);
    if (ageHas(this.state,2,'econ')) getAmt = Math.round(getAmt * 1.12);
    const weights = ageHas(this.state,2,'econ');
    this.state.routeOffer = {
      team: rival.id,
      rival: rival.name,
      color: rival.color,
      give,
      giveAmt,
      get: get === give ? "wood" : get,
      getAmt: get === give ? (weights ? 18 : 16) : getAmt,
      interval: weights ? 30 : 42,
    };
    this.state.routePopups += 1;
  }

  acceptRoute() {
    const o = this.state.routeOffer;
    if (!o) return;
    if (this.state.routes.some((r) => r.team === o.team)) {
      this.banner("A route with " + o.rival + " already runs", 1.5);
      this.state.routeOffer = null;
      this.state.routeOfferT = 50;
      return;
    }
    this.state.routes.push({
      id: this.id(),
      team: o.team,
      rival: o.rival,
      give: o.give,
      giveAmt: o.giveAmt,
      get: o.get,
      getAmt: o.getAmt,
      interval: o.interval,
      t: 8,
    });
    this.state.routeOffer = null;
    this.state.routeOfferT = 90 + Math.random() * 40;
    this.onSfx("age");
  }

  declineRoute() {
    const o = this.state.routeOffer;
    this.state.routeOffer = null;
    this.state.routeOfferT = 35 + Math.random() * 20;
    if (o) this.banner(o.rival + " will ask again later", 1.5);
  }

  isArmed(ent: Unit | Building) {
    return (
      ent.kind === "building" ||
      (ent.kind === "unit" && ent.type !== "worker" && ent.order !== "trade")
    );
  }

  ironMiningIssue(): string | null {
    const gate=resolveGate(this,0,'mine:iron');
    if(gate!==undefined)return gate;
    return (this.tribe(0)?.age??0)<2?"Iron waits on the Iron Age":null;
  }

  assignJob(job: ResKind | "hold" | "hunt" | "drill" | "rest" | "auto", {sendSoldiersToWork=false}={}) {
    const selected=this.selectedUnits();
    // A rejected order must leave duties, goods and queued work with their current owners.
    if(job==="iron"&&selected.length){
      const reason=this.ironMiningIssue();
      if(reason!==null){this.banner(reason,3);return reason;}
    }
    if(job==="drill"&&selected.some(u=>u.type==="worker")){
      if(this.tribe(0).age<1){
        const reason="Villagers hunt and defend together. Dedicated soldiers require the Bronze Age.";
        this.banner(reason,3);return reason;
      }
      if(reserveSeconds(this,0)<420){
        const reason="Drill waits on a food surplus. Eat first, then train.";
        this.banner(reason,2);this.onSfx("invalid");return reason;
      }
    }
    const civilianOrder=job!=="hold"&&job!=="rest"&&job!=="drill";
    if(sendSoldiersToWork&&civilianOrder&&job!=="hunt"&&!this.fieldOnly){
      // Borrowed arms stay on the civilian return path, even while custody delays it.
      const civilians=selected.some(u=>u.militia?u.demobilizing||u.emergency?.autoArmed||u.returnAfterCombat:u.type==='worker');
      if(selected.length&&!civilians)standDownKeepArms(this,selected);
    }
    let units = selected.filter(u=>civilianOrder
      ? civilianWorkEligible(this,u)||(job==="hunt"&&u.militia)
      : u.type==="worker");
    if (!units.length) {
      this.banner("Select gatherers first", 1.4);
      return;
    }
    units = units.filter(u=>{
      if(u.hp<=0||u.prisoner||isDependent(this,u)||u.boat?.phase==='aboard')return acceptWorkerCommand(this,u,`assign:${job}`);
      if(productionOwnershipIssue(this,u)||wildOrderIssue(this,u)||fibreOrderIssue(u)){
        u.nextManualJob=job;
        if(u.productionProjectId!==undefined)unloadProductionProject(this,u.productionProjectId);
        if(u.fibreWork?.loaded)returnFibreLoad(this,u.id);
        if(u.wildWorkId!==undefined)resumeWildWork(this,u.id);
        u.workReason='New order queued · putting down the previous load first';
        return false;
      }
      delete u.nextManualJob;delete u.standingGuard;releaseGuardDuty(this,u.id);
      return acceptWorkerCommand(this,u,`assign:${job}`);
    });
    if (!units.length) return;
    // Update the saved job without cancelling the alarm, movement or weapon loan.
    if(civilianOrder){
      const next=job==="auto"?null:job==="hunt"?"food":job;
      units=units.filter(u=>{
        if(!prepareCivilianReturn(this,u))return true;
        pauseConstructionQueue(this,u);
        u.job=next;
        u.jobLock=next!==null;
        u.foodRole=job==="food"||undefined;
        u.huntOnly=job==="hunt";
        delete u.autoDefenseHunt;
        if(u.emergency){
          u.emergency.job=next;
          u.emergency.jobLock=u.jobLock;
        }
        return false;
      });
      if(job==="auto"&&this.state.autoWorkEnabled===false)this.setAutoWork(true);
      if(!units.length){this.banner("Work order saved for after stand-down",2);return;}
    }
    if(job === "rest" || job === "auto") {
      this.workBoard.reset();
      for(const u of units){
        this.interruptMission(u);
        u.order=u.carry>0?"return":"idle";
        u.job=null;u.jobLock=false;delete u.foodRole;u.huntOnly=false;u.node=null;u.target=null;
        u.pillage=-1;u.attackDestination=null;u.workCheckAt=0;
        u.resting=job==="rest"&&(u.fatigue||0)>.12?true:undefined;
        u.workReason=u.resting?"Seeking shelter for rest":"Resuming village priorities";
        if(!u.resting)this.workBoard.assign(this,u);
      }
      this.onSfx("click");
      return;
    }
    if (job === "hold") {
      for (const u of units) {
        this.interruptMission(u);
        u.order = "hold";
        u.stationOnArrival = true;
        u.job = null;
        u.jobLock = false;
        u.huntOnly = false;
        u.drill = undefined;
        u.node = null;
        u.target = null;
        u.trade = null;
      }
      this.onSfx("click");
      return;
    }
    if (job === "drill") {
      for (const u of units) {
        if (isDependent(this, u)) continue;
        this.interruptMission(u);
        u.drill = 0;
        u.job = null;
        u.jobLock = true;
        u.huntOnly = false;
        u.node = null;
        u.target = null;
        u.order = "hold";
        u.workReason = "Drilling";
      }
      this.onSfx("click");
      return;
    }

    const priorOwners=new Map(units.map(u=>[u.id,commandOwnerBefore(this,u)]));
    this.workBoard.reset();
    const huntOnly = job === "hunt";
    const real: ResKind = huntOnly ? "food" : job;
    for (const u of units) {
      this.interruptMission(u);
      u.pillage=-1;u.attackDestination=null;
      u.job = real;
      u.foodRole=job==="food"?true:undefined;
      u.jobLock = true;
      u.huntOnly = huntOnly;
      u.trade = null;
      u.target = null;
      u.node = null;
      u.order = "idle";
      u.workCheckAt = 0;
      if (u.emergency) u.emergency.resume = undefined;

    }
    for (const u of units) this.workBoard.assign(this, u);
    for(const u of units)if(['gather','explore','return'].includes(u.order))commandIssued(this,u,'gather',u.node??undefined,priorOwners.get(u.id)??null);
    this.onSfx("move");
  }

  resourceAt(x: number, z: number, inspect = false): ResourceNode | Building | null {
    let best: ResourceNode | Building | null = null;
    let bd = 5.2;
    const consider = (n: ResourceNode | Building, nx: number, nz: number, reach: number) => {
      if (!this.exploredAt(nx, nz)) return;
      const d = Math.hypot(nx - x, nz - z);
      if (d < reach && d < bd) {
        bd = d;
        best = n;
      }
    };
    for (const n of this.state.forage) if (n.amount > 0) consider(n, n.x, n.z, 3.6);
    const inspectWater = inspect && this.height(x,z) < this.waterAt(x,z);
    for (const n of this.state.fish) if (n.amount > 0 || inspectWater) consider(n, n.x, n.z, inspectWater ? 5.2 : 3.4);
    for (const n of this.state.trees) if (n.amount > 0) consider(n, n.x, n.z, 4.8);
    for (const n of this.state.stones) if (n.amount > 0) consider(n, n.x, n.z, 4.4);
    for (const n of this.state.copper) if (n.amount > 0) consider(n, n.x, n.z, 4);
    for (const n of this.state.iron) if (n.amount > 0) consider(n, n.x, n.z, 4);
    for(const n of this.state.lodes??[])if((n.kind==="gold"||n.kind==="flint")&&n.amount>=1)consider(n,n.x,n.z,4);
    for (const b of this.state.buildings) {
      if (b.hp > 0 && b.team === 0 && b.type === "farm" && this.finished(b))
        consider(b, b.x, b.z, Math.max(b.w, b.d) * 0.55);
    }
    return best;
  }

  /** Number of residents actually assigned to this target. */
  issueGather(node: ResourceNode | Building | Critter): number {
    const animal="species" in node;
    if (animal ? !huntable(this,node,0)||(node.hp>0?!this.visibleAt(node.x,node.z):!this.exploredAt(node.x,node.z)) : !this.exploredAt(node.x,node.z)) {this.banner(animal?"Choose an actual visible animal or an explored usable carcass":"Explore this resource first",3);return 0;}
    if("kind" in node&&node.kind==="flint"&&!flintOpen(this,0,node as ResourceNode)){this.banner("This flint must be dug: build a quarry beside it",4);this.onSfx("invalid");return 0;}
    const job=this.resKind(node);
    if(job==="iron"){
      const reason=this.ironMiningIssue();
      if(reason!==null){this.banner(reason,3);this.onSfx("invalid");return 0;}
    }
    const fish="kind" in node&&node.kind==="fish";
    if(fish&&node.amount<1){
      this.banner(`Fishing ground depleted · first catch in about ${Math.max(1,Math.ceil(fishRecoveryEstimateSeconds(this,node)/60))} min`,4);
      this.onSfx("invalid");
      return 0;
    }
    let workers = this.selectedUnits().filter((u) => u.type === "worker"||(animal&&u.militia));
    const fromIdle=workers.length===0;
    if(fromIdle)workers=this.idleWorkers();
    if (!workers.length) {
      this.banner("Select an available worker to gather here", 2);
      this.onSfx("invalid");
      return 0;
    }
    if(fish){
      workers=workers.filter(u=>!!fishingBank(this,u,node));
      if(!workers.length){
        this.banner("No reachable fishing bank for these workers · try another shore",4);
        this.onSfx("invalid");
        return 0;
      }
    }
    if(fromIdle)workers=workers.slice(0,4);
    const capacity="species" in node&&node.hp>0?1:"type" in node&&node.type==="farm"?handsOn(this,node):isRockFace(node)?Math.max(1,facePlaces(this,node,0)):2;
    const currentCrew=this.state.units.filter(u=>occupiesGathererSlot(this,u,node));
    const accept=(u:Unit)=>acceptWorkerCommand(this,u,"gather");
    let slots:number;
    if(job==="iron"){
      // Miners already on the seam keep their places. Only admit residents
      // with room to work, so overflow never interrupts their existing jobs.
      workers=workers.filter(u=>!currentCrew.includes(u));
      if(!workers.length){this.banner("Selected residents are already mining here",3);return 0;}
      slots=capacity-currentCrew.length;
      if(slots<=0){
        this.banner(IRON_FACE_FULL,3);
        this.onSfx("invalid");
        return 0;
      }
      const admitted:Unit[]=[];
      for(const u of workers){
        if(accept(u))admitted.push(u);
        if(admitted.length===slots)break;
      }
      workers=admitted;
    }else{
      workers=workers.filter(accept);
      slots=Math.max(0,capacity-currentCrew.filter(u=>!workers.includes(u)).length);
    }
    if (!workers.length) return 0;
    if (!job) {
      this.issueMove(node.x, node.z);
      return 0;
    }
    const priorOwners=new Map(workers.map(u=>[u.id,commandOwnerBefore(this,u)]));
    this.workBoard.reset();
    for (const u of workers) {
      this.interruptMission(u);
      u.selected = true; u.job = job; u.jobLock = true; u.huntOnly = animal;
      u.target = null; u.trade = null; u.node = null; u.order = "idle"; u.workCheckAt = 0;
      if (u.emergency) u.emergency.resume = undefined;
    }
    for (const u of workers) {
      if (slots > 0 && !('kind' in node&&node.kind==='tree'&&!reserveTreeWorker(this,node as ResourceNode,u))) {
        slots--; u.node = node; u.order = "gather"; u.tx = node.x; u.tz = node.z;
      }
    }
    this.workBoard.reset();
    for (const u of workers) if (!u.node) this.workBoard.assign(this, u);

    for(const u of workers)if(u.node)commandIssued(this,u,'gather',u.node,priorOwners.get(u.id)??null);
    this.onSfx("move");
    return workers.filter(u=>u.node===node&&u.order==="gather").length;
  }

  issueExplore() {
    const riding=this.selectedUnits().find(u=>u.boat?.phase==='aboard'),boat=this.selectedBoat??riding?.boat?.id;if(boat!==undefined&&boat!==null){const issue=beginBoatExploration(this,boat);this.banner(issue||'Exploring connected water; the crew will return to its departure mooring',4);return;}
    let units=this.selectedUnits();
    if(!units.length)units=this.idleWorkers().slice(0,2);
    // nobody picked and nobody idle: one who cuts wood goes, or whoever can be spared from the food
    if(!units.length){const free=this.state.units.filter(u=>u.team===0&&u.type==='worker'&&u.hp>0&&!u.prisoner&&!u.boat&&!u.emergency&&!u.standingGuard&&!u.buildOrder&&!isDependent(this,u));const one=free.find(u=>u.job!=='food')??(free.length>2?free[0]:undefined);if(one)units=[one];}
    let sent=0,queued=0,reason='Everybody is busy: select someone, then Explore (X)';
    for(const u of units){const issue=orderExploration(this,u);if(issue){reason=issue;continue;}sent++;if(u.exploreAfterDelivery)queued++;}
    this.banner(sent?(queued?`${queued} Explore orders queued — packing journey food at the cache first`:'Exploring the world'):reason,3);
    if(sent)this.onSfx('move');
  }

  /** PERF-EXPLORE: the unit-independent, vision-independent part of findExploreTarget (walkable, inside the island ring) for every 2nd fog cell, in the original row order,
   * with each cell's walk-region label and a per-label index list. Rebuilt only when the navigation revision, sea/tide level, cuts or deck set change, so an idle
   * worker's search no longer calls walkable()/component() per unexplored cell. Never touches Math.random. */
  private exploreCells:{key:string;board:WorkBoard;labels:Int32Array;xs:Float64Array;zs:Float64Array;vi:Int32Array;comp:Int32Array;byComp:Map<number,Int32Array>}|null=null;
  private exploreCellsFor(){
    const board=this.workBoard,labels=board.labelsFor(this),w=this.world as {waterY:number;seaTideY?:number;islandR:number;options?:unknown};
    let decks=0;for(const b of this.bridges)if(this.finished(b))decks++;
    const n=this.fowW,key=`${this.navRevision}|${w.waterY}|${w.seaTideY??0}|${this.state.excavations?.length??0}|${decks}|${n}|${this.world.size}|${w.islandR}|${w.options?1:0}`;
    const old=this.exploreCells;
    if(old&&old.key===key&&old.board===board&&old.labels===labels)return old;
    const cell=this.world.size/n,half=this.world.size/2,xs:number[]=[],zs:number[]=[],vi:number[]=[],comp:number[]=[];
    for(let iz=1;iz<n-1;iz+=2)for(let ix=1;ix<n-1;ix+=2){
      const wx=-half+(ix+.5)*cell,wz=-half+(iz+.5)*cell;
      if(!this.walkable(wx,wz))continue;
      if(!w.options&&Math.hypot(wx,wz)>w.islandR-8)continue;
      xs.push(wx);zs.push(wz);vi.push(iz*n+ix);comp.push(board.componentAt(this,wx,wz));
    }
    const groups=new Map<number,number[]>();
    for(let i=0;i<comp.length;i++){let l=groups.get(comp[i]);if(!l){l=[];groups.set(comp[i],l);}l.push(i);}
    const byComp=new Map<number,Int32Array>();for(const [k,l] of groups)byComp.set(k,Int32Array.from(l));
    const built={key,board,labels,xs:Float64Array.from(xs),zs:Float64Array.from(zs),vi:Int32Array.from(vi),comp:Int32Array.from(comp),byComp};
    this.exploreCells=built;return built;
  }

  findExploreTarget(u: Unit, goatPen?: Building): { x: number; z: number } | null {
    const n = this.fowW;
    let best: { x: number; z: number } | null = null;
    let bd = 1e12;
    const vision=this.vision;
    const C=this.exploreCellsFor(),xs=C.xs,zs=C.zs,vi=C.vi;
    // Same candidates in the same order as the old full-grid scan, so the Math.random() call sequence is unchanged.
    let list:Int32Array|null=null;
    if(u.haulage!=='canoe'){
      const a=this.workBoard.componentAt(this,u.x,u.z);
      if(a===0)return null; // connected() is false for every cell: the old scan found nothing and drew no random numbers
      list=C.byComp.get(a)||null;if(!list)return null;
    }
    const count=list?list.length:xs.length;
    for(let k=0;k<count;k++){
      const i=list?list[k]:k;
      if(vision[vi[i]]!==0)continue;
      const wx=xs[i],wz=zs[i];
      if(goatPen&&Math.hypot(wx-goatPen.x,wz-goatPen.z)>=HERD.searchRadiusMeters)continue;
      if(!list&&!connectedForUnit(this,u,wx,wz))continue;
      // Each axis bounds the walking score from below unless a goat habitat
      // can discount it. A losing cell still consumes its usual random draw.
      const dx=wx-u.x,dz=wz-u.z;
      if(!goatPen&&(Math.abs(dx)>=bd||Math.abs(dz)>=bd)){Math.random();continue;}
      const d = Math.hypot(dx,dz);
      if (d < 12) continue;
      const habitat = goatPen ? habitatKindAt(this, wx, wz) : undefined;
      const score = d * (habitat === 'hills' ? 0.6 : habitat === 'forest' ? 0.8 : 1) + Math.random() * 8;
      if (score < bd) {
        bd = score;
        best = { x: wx, z: wz };
      }
    }
    return best;
  }

  lootMegaliths(u: Unit) {
    if (u.team !== 0 || u.type !== "worker" || u.hp<=0 || u.carry>0 || Object.values(u.itemCargo??{}).some(n=>(n??0)>0)) return false;
    for (let i = 0; i < this.world.megaliths.length; i++) {
      if (this.looted.has(i)) continue;
      const m = this.world.megaliths[i];
      if (Math.hypot(u.x - m.x, u.z - m.z) > 5.2) continue;
      const reward=ancientSiteYield(this.state.seed,i);
      this.interruptMission(u);
      this.looted.add(i);
      u.carry=reward.amount;u.carryType=reward.kind;
      u.carryFood=reward.kind==='food'?'grain':undefined;
      if(reward.kind==='food')u.seedSamples={...u.seedSamples,grain:(u.seedSamples?.grain??0)+reward.seeds!};
      u.recalled=true;u.stationOnArrival=false;u.order='return';
      u.workReason=`Ancient find: ${reward.label} — carrying it home`;
      this.banner(u.workReason,7);this.onSfx('drop');
      return true;
    }
    return lootRuins(this,u);
  }

  private explorerPatrol(u:Unit){
    // Rotate the direction on every resolved leg. Low provisions bias toward
    // discovered patches instead of holding at an exhausted resource.
    const hungry=(u.expedition?.food??0)<3;
    if(hungry){const patch=this.state.forage.filter(n=>n.amount>=1&&this.exploredAt(n.x,n.z)&&Math.hypot(n.x-u.x,n.z-u.z)>12).sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z)).find(n=>connectedForUnit(this,u,n.x,n.z));if(patch)return{x:patch.x,z:patch.z};}
    for(let k=0;k<16;k++){const a=u.facing+(k+1)*2.399963,x=u.x+Math.cos(a)*36,z=u.z+Math.sin(a)*36;if(this.withinWorld(x,z,8)&&(u.haulage==='canoe'||this.walkable(x,z))&&connectedForUnit(this,u,x,z))return{x,z};}
    return null;
  }

  private askedAt=new Map<number,number>();
  exploreAI(u: Unit, dt: number) {
    const pen = u.goatSearchPen === undefined ? undefined : goatSearchPen(this, u.goatSearchPen);
    if (u.goatSearchPen !== undefined) {
      if (!pen) { finishGoatSearch(this, u, 'Search ended — the pen is gone'); return; }
      if (visibleGoatsForPen(this, pen).some(a=>Math.hypot(a.x-u.x,a.z-u.z)<22)) {
        captureGoatFromSearch(this, u, pen);
        return;
      }
      const sighting=visibleGoatsForPen(this,pen).sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z))[0];
      if(sighting&&Math.hypot(sighting.x-u.tx,sighting.z-u.tz)>8){u.tx=sighting.x;u.tz=sighting.z;this.invalidateRoute(u);}
    }
    if(u.searchJob) {
      const now=this.state.time,last=this.askedAt.get(u.id);if(last===undefined||now<last||now-last>=1){this.askedAt.set(u.id,now);this.workBoard.assign(this,u);} // somebody looking for work asks once a second, not at every step
      if(u.order!=="explore")return;
    }

    // A dedicated animal search must not be replaced by an unrelated ruin haul.
    const surveying=!pen&&surveyFor(this,u);
    if(!pen&&!surveying&&!u.expedition&&this.lootMegaliths(u))return;
    const onward=()=>pen?goatSearchTarget(this,u,pen):surveying?surveyTarget(this,u):this.findExploreTarget(u)??(u.expedition?this.explorerPatrol(u):null);
    if (u.stuckT > 8) {
      const next=onward();
      if(!next&&surveying&&returnSurveyor(this,u))return;
      if(next&&connectedForUnit(this,u,next.x,next.z)){u.tx=next.x;u.tz=next.z;u.stuckT=0;this.paths.delete(u.id);return;}
      if (pen) { finishGoatSearch(this,u,"Scout’s route is blocked — returning to camp"); return; }
      if(u.expedition&&!surveying){u.stuckT=0;u.tx=u.x;u.tz=u.z;this.invalidateRoute(u);return;}
      u.order = "return";
      u.workReason = "Scouting route blocked — returning toward the village";
      this.banner(u.workReason, 3);
      return;
    }
    // Several scouts may reach one fog cell together. Separation leaves them
    // just outside steer()'s point-sized arrival tolerance; recognize the area
    // as visited instead of walking back into one another forever.
    if (Math.hypot(u.x-u.tx,u.z-u.tz)<=Math.max(1.5,u.r*2) || this.steer(u, dt)) {
      const next = onward();
      if(!next&&surveying&&returnSurveyor(this,u))return;
      if (next) {
        u.tx = next.x;
        u.tz = next.z;
      } else {
        if (pen) { finishGoatSearch(this,u,"No wild "+searchSpecies(pen)+" found near this pen",true); return; }
        if(u.expedition&&!surveying){u.workReason="Looking for another trail";u.tx=u.x;u.tz=u.z;return;}
        u.order = "hold";
        u.workReason = "No unknown ground found — awaiting orders";
        u.gatherT = 0;
      }
    }
  }

  soundRecall(hallId?:number) {
    const hall=hallId===undefined?undefined:this.state.buildings.find(b=>b.id===hallId&&b.team===0&&b.type==='townhall'&&b.hp>0&&this.finished(b));
    if(hallId!==undefined&&!hall)return;
    const belongs=(u:Unit)=>u.team===0&&u.hp>0&&(hallId===undefined||u.homeHall===hallId);
    // A local recall cannot reverse a shared boat carrying residents of another town.
    const vessels=new Set(this.state.units.filter(u=>belongs(u)&&u.boat?.phase==='aboard').map(u=>u.boat!.id));
    for(const u of this.state.units)if(!belongs(u)&&u.hp>0&&u.boat?.phase==='aboard')vessels.delete(u.boat.id);
    for(const u of this.state.units) {
      if(!belongs(u)||u.boat?.phase==='aboard'&&!vessels.has(u.boat.id))continue;
      this.interruptMission(u);
      u.recalled=true;u.target=null;u.node=null;u.pillage=-1;u.attackDestination=null;
      u.jobLock=false;u.huntOnly=false;
      u.order="move";u.stationOnArrival=true;u.workCheckAt=0;
      u.workReason="Recall horn — returning to the village";
    }
    for(const id of vessels)recallRiverboat(this,id);
    this.banner(hallId===undefined?"Recall horn sounded — everyone returns with what they carry":"Local recall — residents return with what they carry",4);this.onSfx("pillage");
  }

  raidRival() {
    const rival = this.pickRaidRival();
    if (!rival) {
      this.banner("Explore to find a rival settlement", 1.4);
      return;
    }
    const hall = this.state.buildings.find(
      (b) => b.team === rival.id && b.type === "townhall" && b.hp > 0,
    );
    if (!hall) {this.issueCampLoot(rival.id);return;}
    this.issuePillage(hall);
  }

  /** Send the selected adults to loot a rival camp that has no buildings of its own: they march there, beat any armed defenders, then carry its stores home (warfare.campLootAI). */
  issueCampLoot(team: number) {
    const camp = lootableCamp(this, team);
    if (!camp || !this.exploredAt(camp.x, camp.z)) {this.banner("Explore a rival camp before sending a raid to loot it", 1.8);return;}
    const mil = this.commandedMilitary();
    if (!this.marchMilitary(camp.x, camp.z, null, "attackmove", true)) {this.banner("Select adults to loot the camp", 1.8);this.onSfx("invalid");return;}
    for (const u of mil) {u.pillage = team;u.returnAfterCombat = true;}
    this.makeHostile(team);
    this.banner(mil.length + " raiders go to loot " + (this.tribe(team)?.name || "the camp") + " — move or stop to withdraw", 2.2);
    this.onSfx("pillage");
  }

  pickRaidRival(): Tribe | null {
    const selU = this.state.units.find((u) => u.selected && u.team !== 0 && u.hp > 0);
    if (selU) {
      const tr = this.tribe(selU.team);
      if (tr?.alive) return tr;
    }
    const selB = this.state.selBld;
    if (selB && selB.team !== 0 && selB.hp > 0) {
      const tr = this.tribe(selB.team);
      if (tr?.alive) return tr;
    }
    const mil = this.selectedUnits().filter((u) => u.type !== "worker");
    const ox = mil.length ? mil.reduce((s, u) => s + u.x, 0) / mil.length : this.campOf(0).x;
    const oz = mil.length ? mil.reduce((s, u) => s + u.z, 0) / mil.length : this.campOf(0).z;
    let best: Tribe | null = null;
    let bd = 1e12;
    for (const tr of this.state.tribes) {
      if (tr.id === 0 || tr.id === 3 || !tr.alive) continue;
      const hall = this.state.buildings.find(
        (b) => b.team === tr.id && b.type === "townhall" && b.hp > 0,
      ) ?? lootableCamp(this, tr.id);
      if (!hall || !this.exploredAt(hall.x, hall.z)) continue;
      const d = (hall.x - ox) ** 2 + (hall.z - oz) ** 2;
      if (d < bd) {
        bd = d;
        best = tr;
      }
    }
    return best;
  }

  pickTradeRival(): Tribe | null {
    const focused = this.tribe(this.tradeTeam);
    if (focused && focused.id !== 0 && focused.id !== 3 && focused.peaceTerm!=="annexation" && knownDiplomaticRelation(this,focused.id).hostile!==true && knownSettlement(this,focused.id))
      return focused;
    const selU = this.state.units.find((u) => u.selected && u.team !== 0 && u.hp > 0);
    if (selU) {
      const tr = this.tribe(selU.team);
      if (tr && tr.peaceTerm!=="annexation" && knownDiplomaticRelation(this,tr.id).hostile!==true && knownSettlement(this,tr.id)) {
        this.tradeTeam = tr.id;
        return tr;
      }
    }
    const next =
      this.state.tribes.find((t) => t.id !== 0 && t.id !== 3 && t.peaceTerm!=="annexation" && knownDiplomaticRelation(this,t.id).hostile!==true && knownSettlement(this,t.id)) ||
      this.state.tribes.find((t) => t.id !== 0 && t.id !== 3 && t.peaceTerm!=="annexation" && knownSettlement(this,t.id)) ||
      null;
    if (next) this.tradeTeam = next.id;
    return next;
  }

  cycleTrade() {
    const rivals = this.state.tribes.filter((t) => t.id !== 0 && t.id !== 3 && t.peaceTerm!=="annexation" && knownSettlement(this,t.id));
    if (!rivals.length) {
      this.banner("No one left to trade with", 1.4);
      return;
    }
    const i = rivals.findIndex((t) => t.id === this.tradeTeam);
    const next = rivals[(i + 1 + rivals.length) % rivals.length];
    this.tradeTeam = next.id;
    this.banner(
      knownDiplomaticRelation(this,next.id).hostile===true ? next.name + " last reported hostilities" : "Trading with " + next.name,
      1.6,
    );
    this.onSfx("click");
  }

  setTradeTeam(id: number) {
    const tr = this.tribe(id);
    if (!tr || tr.id === 0) return;
    this.tradeTeam = id;
    this.banner(knownDiplomaticRelation(this,tr.id).hostile===true ? tr.name + " last reported hostilities" : "Trading with " + tr.name, 1.4);
  }

  tryTrade(deal: TradeDeal) {
    const rival = this.pickTradeRival();
    if (!rival) {
      this.banner("No one left to trade with", 1.4);
      return;
    }
    if (knownDiplomaticRelation(this,rival.id).hostile===true) {
      this.banner(rival.name + " will not trade while at war", 1.8);
      this.onSfx("invalid");
      return;
    }
    if (rival.tradeCd > 0) {
      this.banner("Traders are still on the path", 1.4);
      return;
    }
    const cost: Cost = { [deal.give]: deal.giveAmt };
    if (!this.canAfford(0, cost)) {
      this.banner("Not enough to trade", 1.4);
      this.onSfx("invalid");
      return;
    }
    const hall = knownSettlementSite(this,rival.id);
    if (!hall) return;
    const worker = tradeCarrier(this);
    if (!worker) {
      this.banner("Need a gatherer to carry the goods", 1.6);
      return;
    }
    if (this.dispatchTrade(worker, deal, rival.id)) {
      worker.selected = true;
      this.banner("A trader carries goods to " + rival.name, 1.8);
      this.onSfx("trade");
    }
  }

  dispatchTrade(worker: Unit, deal: TradeDeal, team: number, accepted = true, caravanRoute?: number) {
    const rival = this.tribe(team),
      hall = knownSettlementSite(this,team);
    if (
      !rival ||
      rival.peaceTerm==="annexation" ||
      knownDiplomaticRelation(this,team).hostile===true ||
      !hall ||
      !eligibleTradeCarrier(this,worker) ||
      !["food","wood","stone","copper","iron"].includes(deal.give) ||
      !["food","wood","stone","copper","iron"].includes(deal.get) || deal.give===deal.get ||
      !Number.isSafeInteger(deal.giveAmt) || deal.giveAmt<1 || deal.giveAmt>100 ||
      !Number.isSafeInteger(deal.getAmt) || deal.getAmt<1 || deal.getAmt>200 ||
      !this.canAfford(0, { [deal.give]: deal.giveAmt })
    )
      return false;
    if(deal.giveAmt>tradeCargoCapacity(worker,deal.give)||deal.getAmt>tradeCargoCapacity(worker,deal.get)){worker.workReason='Trade load needs more carriers or transport capacity';return false;}
    // The offer is unpaid until the real carrier reaches a friendly cache.
    return beginTradeLoading(this,worker,deal,team,hall,accepted,caravanRoute);
  }

  haltSelected() {
    for(const u of this.selectedUnits())delete u.storm;
    const units = this.state.guns?gunOrder(this,this.selectedUnits(),{stop:true}):this.selectedUnits();
    if (!units.length) return;
    for (const u of units) {
      this.interruptMission(u);
      u.order = u.type === "worker" ? "hold" : "idle";
      if(u.type==="worker")u.stationOnArrival=true;
      u.attackDestination = null;
      u.target = null;
      u.node = null;
      u.trade = null;
      u.pillage = -1;
    }
    this.onSfx("click");
  }

  idleWorkers() {
    return this.state.units.filter(
      (u) =>
        u.team === 0 &&
        u.hp > 0 &&
        u.type === "worker" &&
        !isDependent(this, u) && !hasTaskCommitment(u) && !u.militia &&
        !u.resting && !u.emergency && !u.recalled && !u.buildOrder && u.drill==null &&
        u.escortId===undefined && !u.scout && !u.expedition && !u.envoy && !u.visit &&
        !u.trade && !u.foundingJourney && !u.tributeJourney && u.carry===0 &&
        (u.order === "hold" || u.order === "idle"),
    );
  }

  focusIdleWorker() {
    const idle = this.idleWorkers();
    if (!idle.length) {
      this.banner("Everyone is already working.", 1.6);
      return null;
    }
    this.idleCursor = (this.idleCursor + 1) % idle.length;
    this.clearSelect();
    const u = idle[this.idleCursor];
    u.selected = true;
    this.banner("Idle gatherer", 1.1);
    return u;
  }

  selectTownHall() {
    const hall = this.state.buildings.find(
      (b) => b.team === 0 && b.type === "townhall" && b.hp > 0,
    );
    if (!hall) return null;
    this.clearSelect();
    hall.selected = true;
    this.state.selBld = hall;
    return hall;
  }

  tickEvents(dt: number) {
    tickIrrigation(this,dt);
    tickWaterEngineering(this); // Grok T3: lay deferred canal/aqueduct stages, keep digs queued
    this.tickWeather(dt);
    if(!advanceTide(this)){const nx=nextTideSeaLevel(this);if(nx)warmWalkLevel(this,nx.waterY,nx.tide);} // Grok W5/W6: no-op unless worldOptions.tideVersion is 1 (shared channel) or 2 (sea only)
    if (this.state.event === "herd") this.state.event = "none";
    this.state.eventT = 120;
    this.tickCalamity(dt);
    tickIllness(this,dt);
  }

  tickCalamity(dt: number) {
    if(this.state.away)return; // slides, wolves and wet stores belong to a living world; others have trials of their own (eras/solar/trials.ts)
    this.calamityT -= dt;
    if (this.calamityT > 0) return;
    this.calamityT = 240 + Math.random() * 240;
    if (this.state.time < 70) return;
    const live = this.state.tribes.filter((t) => t.alive && t.id !== 3);
    if (!live.length) return;
    const tr = live[(Math.random() * live.length) | 0];
    const fortune = this.tribeFortune(tr.id);
    const shrinking = fortune < 1;
    const growing = fortune > 2.2;
    const bad = Math.random() < (shrinking ? 0.72 : growing ? 0.38 : 0.52);
    const hall = this.state.buildings.find(
      (b) => b.team === tr.id && b.type === "townhall" && b.hp > 0,
    );
    if (bad) {
      const kind = (Math.random() * 4) | 0;
      if (kind === 0) {
        tr.food = Math.max(0, tr.food - (18 + ((Math.random() * 16) | 0)));
        this.banner(
          (tr.id === 0 ? "Blight on the stores" : tr.name + " — blight") + ". Berries rot.",
          2.2,
        );
      } else if (kind === 1) {
        const blds = this.state.buildings.filter(
          (b) => b.team === tr.id && b.hp > 0 && b.type !== "townhall",
        );
        const b = blds[(Math.random() * blds.length) | 0];
        if (b) {
          b.hp = Math.max(0, b.hp - 90);
          this.addBurst(b.x, b.y + 2, b.z, "#e07030", 16);
          this.banner(
            (tr.id === 0 ? "Fire in the camp" : tr.name + " — fire") +
              " takes a " +
              (BUILDINGS[b.type]?.name || "building"),
            2.2,
          );
          this.onSfx("fire");
        }
      } else if (kind === 2) {
        const sick = this.state.units.filter(
          (x) => x.team === tr.id && x.hp > 0 && x.type !== "leader",
        );
        const n = Math.min(sick.length, this.popNow(tr.id) > 8 ? 1 + ((Math.random() * 3) | 0) : 1);
        for (let i = 0; i < n; i++) {
          sick[i].hp = Math.max(1, sick[i].hp - sick[i].maxHp * 0.25);
          sick[i].sickUntil = this.state.time + 120;
        }
        this.banner(
          (tr.id === 0 ? "A fever moves through the huts" : tr.name + " — plague") +
            (n > 1 ? " — " + n + " fall ill" : " — one villager falls ill"),
          2.2,
        );
      } else {
        tr.wood = Math.max(0, tr.wood - 12);
        tr.stone = Math.max(0, tr.stone - 6);
        this.banner(
          (tr.id === 0 ? "A slide in the hills" : tr.name + " — a slide") + " swallows stores",
          2,
        );
      }
    }
    // Goods enter stores through work, trade or carried loot, never lucky event payouts.
  }

  tickWeather(dt: number) {
    this.turnWeather(dt);tickSnow(this);
  }
  private turnWeather(dt: number) {
    if ((this.state.worldOptions?.region??this.state.worldOptions?.preset) === 'desert') {
      const s=this.state;
      s.weatherT-=dt;
      if(s.weatherT>0 && s.time>dt && s.weather!=='frost')return;
      const spell=desertWeatherAt(s.seed,s.time,yearSecondsOf(s));
      s.weatherT=spell.remaining;
      if(s.weather===spell.weather)return;
      s.weather=spell.weather;
      const level=weatherWaterLevel(this.world.baseWaterY,s.weather);
      if(this.world.waterY!==level){this.world.waterY=level;this.rebuildWalk();}
      if(spell.message)this.banner(spell.message,4);
      if(s.weather==='storm')this.onSfx('thunder');
      return;
    }
    // Normalize legacy summer frosts immediately, even while the old weather timer is running.
    const frostSeason=calendar(this).phase!==1;
    if(!frostSeason&&this.state.weather==="frost"){this.state.weather="clear";this.state.weatherT=60;}
    // Severe storms are brief work interruptions, not months of enforced idleness.
    if(this.state.weather==="storm")this.state.weatherT=Math.min(50,this.state.weatherT);
    if((this.state.weather==="drought"||this.state.weather==="golden")&&this.seasonMix().winter>.5)this.state.weatherT=Math.min(15,this.state.weatherT);
    this.state.weatherT -= dt;
    if (this.state.weatherT > 0) return;
    const prev = this.state.weather;
    const sn = this.seasonMix();
    const cycle: Weather[] = [
      "clear",
      "mist",
      "rain",
      "storm",
      "frost",
      "golden",
      "flood",
      "drought",
    ];
    const weights = [
      0.14 + sn.summer * 0.16 + sn.spring * 0.06,
      0.1 + sn.spring * 0.08 + sn.winter * 0.08,
      0.1 + sn.spring * 0.12 + sn.autumn * 0.1,
      0.08 + sn.autumn * 0.08 + sn.summer * 0.04,
      frostSeason ? 0.02 + sn.winter * 0.28 : 0,
      0.06 + sn.summer * 0.14,
      0.06 + sn.spring * 0.08,
      0.04 + sn.summer * 0.12,
    ];
    for(let i=0;i<weights.length;i++)weights[i]+=(winterWeights(cycle[i])-weights[i])*sn.winter;
    const sum = weights.reduce((a, b) => a + b, 0);
    let roll = Math.random() * sum;
    let next: Weather = "clear";
    for (let i = 0; i < cycle.length; i++) {
      roll -= weights[i];
      if (roll <= 0) {
        next = cycle[i];
        break;
      }
    }
    if(next==="storm"&&prev==="storm")next=frostSeason&&sn.winter>.35?"frost":"rain";
    if (next === prev) {
      this.state.weatherT = 90 + Math.random() * 80;
      return;
    }
    this.state.weather = next;
    this.state.weatherT =
      next === "storm" ? 20 + Math.random()*30 : next === "flood" || next === "drought" ? 70 + Math.random() * 40 : 160 + Math.random() * 140;
    const water=weatherWaterLevel(this.world.baseWaterY,next);
    if(this.world.waterY!==water){this.world.waterY=water;this.rebuildWalk();}
    const line: Record<Weather, string> = {
      clear: "Skies open over the island",
      mist: "Mist rolls in from the sea",
      rain: "Rain on the pines — berries swell",
      storm: "A storm. Builders wait.",
      frost: "Hard frost. Foraging slows.",
      golden: "Golden light. The island is kind.",
      flood: "The river bursts its banks",
      drought: "The wells run low. Yields falter.",
    };
    this.banner(next==="rain"&&sn.winter>.5?airAt(this,this.campOf(0)?.x??0,this.campOf(0)?.z??0)<=WINTER_RULES.snowAt?"Snow begins to fall":"Rain and thaw":line[next], 2.2);
    if (next === "storm") this.onSfx("thunder");
    if (next === "rain") this.onSfx("splash");
  }

  tickMarket(dt: number) {
    this.state.marketT -= dt;
    if (this.state.marketT > 0) return;
    this.state.marketT = 34 + Math.random() * 22;
    const age = this.tribe(0)?.age ?? 0;
    const wobble = 0.9 + Math.sin(this.state.time * 0.017) * 0.1;
    const n = (v: number) => Math.max(8, Math.round(v * wobble));
    const deals: TradeDeal[] = [
      { give: "food", giveAmt: 40, get: "wood", getAmt: n(28) },
      { give: "wood", giveAmt: 32, get: "food", getAmt: n(26) },
      { give: "food", giveAmt: 48, get: "stone", getAmt: n(16) },
      { give: "wood", giveAmt: 36, get: "stone", getAmt: n(18) },
      { give: "stone", giveAmt: 16, get: "wood", getAmt: n(28) },
    ];
    if (age >= 1) {
      deals.push({ give: "food", giveAmt: 44, get: "copper", getAmt: n(8) });
      deals.push({ give: "copper", giveAmt: 6, get: "food", getAmt: n(36) });
    }
    if (age >= 2) deals.push({ give: "wood", giveAmt: 40, get: "iron", getAmt: n(7) });
    this.state.deals = deals;
  }

  offersFor(_spec: ResKind): TradeDeal[] {
    const rival=this.pickTradeRival();if(!rival)return [];
    return (this.state.tradeReports?.find(r=>r.team===rival.id)?.offers||[])
      .map(d=>reportedQuote(this,rival.id,d.give,d.get,d.giveAmt).deal)
      .filter((d):d is TradeDeal=>!!d).slice(0,3);
  }

  tickSea(dt: number) {
    this.seaT -= dt;
    if (this.seaT > 0) return;
    this.seaT = (migrationSettings(this.state.growthPolicy).baseIntervalSeconds + Math.random() * 240 + (1-villageAppeal(this))*240)/(1+foodAttention(this)*.65);
    if (this.state.time < 600) return;
    const dead = this.state.tribes.find((t) => isRivalTeam(t.id) && !t.alive && t.peaceTerm!=='annexation');
    if (dead && !this.state.civs && this.popNow(dead.id)===0 && this.state.time - (dead.fallenT || 0) > 1800) { // civsVersion: arrivals in src/game/civs take dead slots
      this.landSeaTribe(dead.id);
      return;
    }
    this.landSeaFolk();
  }

  landSeaFolk() {
    const you = this.tribe(0);
    const hearth=birthHall(this,0);if(hearth===null)return; // S3: hearth capacity (settlements only): arrivals go to the hall with room
    const hall = hearth ?? this.state.buildings.find(
      (b) => b.team === 0 && b.type === "townhall" && b.hp > 0,
    ) ?? this.state.buildings.find(b=>b.team===0&&b.type==="hearth"&&b.hp>0&&this.finished(b)); // FOOD1 (BT5-2): the hearth is home in a hall-less start
    if (!you || !hall || this.state.growthPolicy === "stable") return;
    const growth=migrationSettings(this.state.growthPolicy),appeal=villageAppeal(this);
    const reserve = reserveSeconds(this);
    // a people that has nobody left to marry makes room for one more, though the larder is not full
    const lack=lacksSex(this,0);
    if (reserve < growth.foodReserveSeconds||!canFeedMore(this,0,lack?1:2,lack?.15:undefined)||appeal<(this.state.growthPolicy==='eager'||this.state.growthPolicy==='open' ? .34:.44)) return;
    if (you.food < 16 || this.popNow(0) >= this.popCap(0)||!this.finished(hall)) return;
    // Hall centres are solid navigation obstacles. Connect arrivals to an
    // actual walkable approach, not the blocked centre cell.
    const approaches:{x:number;z:number}[]=[];
    for(const margin of [2,4,7,12])for(let i=0;i<24;i++){
      const a=i*Math.PI/12,x=hall.x+Math.cos(a)*(hall.w*.5+margin),z=hall.z+Math.sin(a)*(hall.d*.5+margin);
      if(this.walkable(x,z))approaches.push({x,z});
    }
    if(!approaches.length)return;
    const destination=(x:number,z:number)=>approaches.find(p=>this.workBoard.connected(this,x,z,p.x,p.z));
    const donors = this.state.tribes.filter(
      (t) => isRivalTeam(t.id),
    );
    const thriving = donors.find((t) => t.alive && this.popNow(t.id) > 6 && this.tribeFortune(t.id) > 1.6);
    const failing = donors.find((t) => t.alive && this.popNow(t.id) > 4 && this.tribeFortune(t.id) < 1);
    const takeFrom = (tr: (typeof donors)[number] | undefined) => {
      if (!tr) return null;
      return (
        this.state.units.find(
          (u) => u.team === tr.id && u.hp > 0 && (!lack||sexOf(u)===lack) && u.type === "worker" && !isDependent(this, u)&&!u.prisoner&&!u.militia&&!hasTaskCommitment(u)&&!u.recalled&&!u.emergency&&!u.trade&&!u.tributeJourney&&!u.buildOrder&&u.escortId===undefined&&!u.visit&&!u.scout&&!u.envoy&&!u.expedition&&!u.foundingJourney&&!!destination(u.x,u.z),
        ) || null
      );
    };
    const roll = Math.random();
    let label = "A wanderer from the sea stays";
    const migrant = roll < 0.4 ? takeFrom(thriving) : roll < 0.7 ? takeFrom(failing) : null;
    if (migrant) {
      const fromTeam = migrant.team, from = this.tribe(fromTeam);
      this.interruptMission(migrant);
      migrant.team = 0;
      migrant.order = "move";
      migrant.job = null;
      migrant.node = null;
      migrant.target = null;
      const to=destination(migrant.x,migrant.z)!;migrant.tx=to.x;migrant.tz=to.z;
      if(hearth)migrant.homeHall=hall.id; // S3: counted at the hall with room
      migrant.hp = Math.max(20, migrant.hp);
      label =
        roll < 0.4
          ? "Someone leaves " + (from?.name || "a village") + " and joins you"
          : "Refugees from " + (from?.name || "a failing village") + " ask to stay";
      noteArrivals(this,0,1,roll >= 0.4); // community identity (M2-11): who actually arrived
      if(fromTeam!==3)noteDepartures(this,fromTeam,1); // ...and the village they left loses them
    } else {
      // Arrivals begin on a reachable dry approach, never in deep water across the map.
      const arrivals:{x:number;z:number}[]=[];
      const start=Math.random()*Math.PI*2;
      for(const radius of [45,30,18,12]){
       for(let i=0;i<32;i++){
        const a=start+i*Math.PI/16,x=hall.x+Math.sin(a)*radius,z=hall.z+Math.cos(a)*radius;
        if(this.walkable(x,z)&&destination(x,z))arrivals.push({x,z});
       }
       if(arrivals.length)break;
      }
      if(!arrivals.length)return;
      const group=Math.min(hearth?(hearthOf(this,hall.id)?.room??0):Infinity,this.popCap(0)-this.popNow(0),Math.floor(you.food/8),1+Math.floor(Math.random()*(growth.groupSpread+Math.floor(foodAttention(this)*3))));
      for(let i=0;i<group;i++) {
        you.food-=8;
        const at=arrivals[i%arrivals.length],u=this.spawnUnit("worker",at.x,at.z,0);arriveClothed(this,u);
        const to=destination(u.x,u.z)??approaches[0];u.tx=to.x;u.tz=to.z;u.homeHall=hall.id;u.recalled=true;u.stationOnArrival=false;u.order="move";u.workReason="Walking to the welcoming village hearth";
      }
      if(group>1)label=`A group of ${group} wanderers is walking toward your village`;
      noteArrivals(this,0,Math.max(0,group),false);

      if(!label.startsWith("A group")) label = roll < 0.85 ? "A wanderer from the sea stays" : "Someone walking the shore asks to stay";
    }
    this.banner(label, 2.2);
  }

  landSeaTribe(slot: number) {
    const specs: ResKind[] = ["food", "wood", "stone", "copper"];
    const tr = this.tribe(slot);
    if (!tr || !isRivalTeam(slot) || this.popNow(slot) > 0 ||
      this.state.buildings.some(b => b.team === slot && b.type === "townhall" && b.hp > 0)) return false;
    const ir = this.world.islandR || 160;
    const a = slot === 1 ? 2.1 : slot===2 ? -2.1 : slot===4 ? 1.1 : -1.1;
    const site = this.findDryFoundation("townhall", Math.sin(a) * ir * 0.62, Math.cos(a) * ir * 0.62, 140,
      (x, z) => this.placementValid("townhall", x, z, slot) &&
        this.state.trees.filter(n => n.amount > 0 && Math.hypot(n.x - x, n.z - z) < 65).length >= 2 &&
        (this.state.forage.some(n => n.amount > 0 && Math.hypot(n.x - x, n.z - z) < 65) ||
          this.state.fish.some(n => n.amount >= 1 && Math.hypot(n.x - x, n.z - z) < 55) ||
          this.state.wildlife.some(n => n.hp > 0 && n.species !== "bird" && Math.hypot(n.x - x, n.z - z) < 65)));
    if (!site) return false;
    const { x, z } = site;
    const hallSize = BUILDINGS.townhall;
    const hut = this.findDryFoundation("hut", x + 9, z + 5, 32,
      (hx, hz) => this.placementValid("hut", hx, hz, slot) && this.workBoard.connected(this, x, z, hx, hz),
      [{ x, z, w: hallSize.w, d: hallSize.d }]);
    // Resolve both buildings before reviving the identity or allocating people
    // and starting supplies. A failed landing is retried later without damage.
    if (!hut) return false;
    const camp = this.world.camps.find((c) => c.team === slot);
    if (camp) {
      camp.x = x;
      camp.z = z;
    }
    tr.alive = true;
    tr.hostile = false;
    tr.ally = false;
    tr.age = Math.max(0, (this.tribe(0)?.age ?? 0) - 1);
    tr.food = 48;
    tr.wood = 40;
    tr.stone = 8;
    tr.copper = tr.age >= 1 ? 4 : 0;
    tr.iron = 0;
    tr.aggro = 0;
    tr.tension = 0;
    tr.spears = 2;
    tr.bows = 1;
    tr.blades = 0;
    if(this.state.skins?.phonology){callPeople(this.state,slot,newcomerName(this.state,soundsOf(this.state,slot),hash32('landed',this.state.seed,slot,Math.floor(this.state.time))));dressPeople(this.state,slot);}
    else tr.name = prehistoricName(this.state.seed,slot*977+Math.floor(this.state.time));
    tr.short = tr.name;
    tr.spec = specs[(Math.random() * (tr.age >= 1 ? 4 : 3)) | 0];
    const pool = CITY_LEADERS[tr.spec] || CITY_LEADERS.wood;
    const pick = pool[(Math.random() * pool.length) | 0];
    tr.leader = pick.name;
    tr.leaderTitle = pick.title;
    tr.csType = pick.csType;
    if(this.state.stoneCampVersion===1&&tr.age===0)tr.stoneStage=1;
    {const h=this.makeBld("townhall", x, z, slot);this.state.buildings.push(h);notifySocietyEvent(this,{kind:"hallFounded",team:slot,hallId:h.id,via:"landed"});}
    this.state.buildings.push(this.makeBld("hut", hut.x, hut.z, slot));
    this.state.walkDirty = true;
    for (let i = 0; i < 3; i++) {
      const u = this.spawnUnit("worker", x + Math.cos(i) * 5, z + Math.sin(i) * 5, slot);
      u.order = "idle";
    }
    this.spawnUnit("spearman", x + 4, z - 3, slot);
    this.banner(tr.name + " land from the sea — a new hall rises", 2.6);
    this.onSfx("age");
    return true;
  }

  tickRegen(dt: number) {
    tickManagedWoodland(this,dt);
    const rain = this.state.weather === "rain" || this.state.weather === "storm";
    const frost = this.state.weather === "frost";
    const drought = this.state.weather === "drought";
    const flood = this.state.weather === "flood";
    let picked:Set<unknown>|undefined;const gatheredNow=(n:ResourceNode)=>(picked??=new Set(this.state.units.filter(u=>u.hp>0&&u.order==="gather"&&u.node).map(u=>u.node))).has(n);
    const grow = (list: ResourceNode[]) => {
      for (const n of list) {
        if(n.amount<=0&&siteBlocksRegrowth(this,n))continue;
        if(tickWildPlant(this,n,dt))continue;
        if(n.kind==="fish"){renewFish(this,n,dt);continue;}
        if(n.pressure&&!gatheredNow(n))n.pressure=Math.max(0,n.pressure-dt/7200);
        if (n.kind === "forage" && calendar(this).phase === 3 && n.amount > 0) {
          // Exposed berries decline through winter; buried tubers and dry seed
          // plants remain usable longer. Nothing regrows until spring.
          const winterLoss=n.cropCandidate==="tubers"?.15:n.cropCandidate?.4:1;
          n.amount = Math.max(0, n.amount - dt * (n.maxAmt || 12) / seasonSecondsOf(this.state) * winterLoss);
          if (n.amount === 0) n.regenT = 100;
        }
        if (n.amount > 0) continue;
        if(buildingBlocksTreeRegrowth(this,n)||this.state.airways&&keptBare(this,n.x,n.z,n.kind==='tree'))continue;
        if (n.kind === "stone" || n.kind === "copper" || n.kind === "iron") continue;
        // Exhausted wild food does not regrow through winter.
        if (n.kind === "forage" && calendar(this).phase === 3) continue;
        // Shorten legacy stump timers too, without creating immediate timber.
        if(n.kind==="tree"&&!n.planted)n.regenT=Math.min(n.regenT,1200);
        let rate = 1;
        if (rain) rate = 1.25;
        if (frost) rate = 0.55;
        if (drought) rate = 0.42;
        if (flood && n.kind === "forage") rate = 0.7;
        const habitat = habitatAt(this, n.x, n.z);
        if (n.kind === "forage") rate *= habitat.forage;
        if (n.kind === "tree") rate *= habitat.timber;
        n.regenT -= dt * rate;
        if (n.regenT <= 0) {
          const base = n.maxAmt || (n.kind === "tree" ? 10 : 8);
          n.amount = Math.max(1, Math.floor(base * (0.5 + Math.random() * 0.35)*(1-(n.pressure||0)*0.7)));
          n.regenT = 0;n.planted=undefined;
        }
      }
    };
    grow(this.state.trees);
    grow(this.state.forage);
    grow(this.state.stones);
    grow(this.state.fish);
    grow(this.state.copper);
    grow(this.state.iron);
  }

  /** One birth attempt for a society under the shared food, housing and household gates. True when a child was born. */
  attemptBirth(tr: Tribe): boolean {
        const pop = this.popNow(tr.id);
        // A due rival birth clock can precede extinction reconciliation after a
        // raid. Zero survivors have no family; do not spawn a ghost at a stale
        // original camp. A genuinely finished empty hall may still draw kin.
        if(pop===0){
          const viable=tr.id!==0&&this.state.buildings.find(b=>b.team===tr.id&&b.type==="townhall"&&b.hp>0&&this.finished(b));
          if(viable&&reserveSeconds(this,tr.id)>=900)this.welcomeSoul(tr.id,viable.x,viable.z);
          return false;
        }
        const cap = this.popCap(tr.id);
        // A full town does not stop having children: families double up, less and less gladly, until about a quarter more live there than it was built for.
        // Crowding then does what it always did: sickness, quarrels, and people leaving for new land.
        {const over=(pop+this.queued(tr.id)-cap)/Math.max(8,cap);if(over>=CROWDING||over>=0&&!canFeedMore(this,tr.id,2,.25)||over>=0&&Math.random()<over/CROWDING)return false;}
        // POP1: 480 s ready reserve (300 s in a shared-routes world whose larder holds twice the family food floor, see birthReserveOpen).
        let needMemo=-1;const need=()=>needMemo>=0?needMemo:(needMemo=growthFoodNeed(this,tr.id));
        if (!birthReserveOpen(this,tr.id,reserveSeconds(this, tr.id),tr.food,need)) return false;
        // Families need enough reserves for children growing into adult food
        // demand before another harvest. A brief summer surplus must not cause
        // a birth boom that consumes the player's entire winter food budget.
        // Welcome/eager still govern migration; neither removes this food floor.
        if(tr.food<need()*(FAM6_RULES.births&&sharedAuto(this,tr.id)&&storedSeconds(this,tr.id)>=birthLarder(pop)?FAM6_BIRTH_FLOOR:1))return false; // FAM6: with 300 s of ready food, 60% of the family floor
        {const cover=birthFoodCoverage(this,tr.id);if(cover<1&&Math.random()>=cover)return false;} // FAM5 (a): graded, not a stop
        const family = this.state.units.filter(u => u.team === tr.id && u.hp > 0 && !u.prisoner);
        if (family.filter(u => isDependent(this, u)).length >= Math.ceil(family.filter(u => !isDependent(this, u)).length / 2)) {
          const home = this.campOf(tr.id);
          if (reserveSeconds(this, tr.id) >= 900) this.welcomeSoul(tr.id, home.x, home.z);
          return false;
        }
        const household=birthHousehold(this,tr.id);if(household===null)return false;const hearth=household?.hall; // S3: hearth capacity (settlements only): the hall with room; every hall crowded = no birth
        // FOOD1 (BT5-2): a hall-less start (Auto work or the player founds only a hearth) has no town hall; the hearth is home, or nobody is ever born.
        const hall = hearth ?? this.state.buildings.find(
          (b) => b.team === tr.id && b.type === "townhall" && b.hp > 0,
        ) ?? (tr.id===0?this.state.buildings.find(b=>b.team===0&&b.type==="hearth"&&b.hp>0&&this.finished(b)):undefined);
        if (!hall) return false;
        const parents=household?.parents??nextParents(this,tr.id);if(!parents)return false; // a woman and a man who are married and near (couples.ts)
        tr.food -= 16;
        const a = Math.random() * Math.PI * 2;
        const u = this.spawnUnit(
          "worker",
          hall.x + Math.cos(a) * 5.5,
          hall.z + Math.sin(a) * 5.5,
          tr.id,
        );
        u.ageT = 0;
        u.maturesAt = this.state.time + 360;
        u.homeHall=hall.id;u.sex=childSex(u.id);parents.mother.pregnantUntil=undefined;u.parents=[parents.mother.id,parents.father.id];
        {const heir=family.find(p=>p.originTribe?.gen===0&&u.parents?.includes(p.id));if(heir)u.originTribe={name:heir.originTribe!.name,gen:1};}
        recordSettlementBirth(this,u);
        lifeEvent(this,tr.id,personName(u)+" was born",hall.x,hall.z);
        u.stature = 0.6;
        u.workReason = "Growing up — supported by the village";
        u.order = "idle";
        if (tr.id === 0) this.addFloater(u.x, u.y + 2.2, u.z, "Born", "#c9e8a0");
        return true;
  }

  /** Families of a small village try again before long when the larder was thin at the turn; the other peoples always did (rivalGrowth.ts). */
  private familiesAgainAt?: number;
  tickPeople(dt: number) {
    if(this.familiesAgainAt!==undefined&&this.state.time>=this.familiesAgainAt){const mine=this.tribe(0);this.familiesAgainAt=undefined;if(mine?.alive&&this.popNow(0)<20&&!this.attemptBirth(mine))this.familiesAgainAt=this.state.time+45;}
    this.state.birthT -= dt;
    if (this.state.birthT <= 0) {
      let richest = 0;
      for (const tr of this.state.tribes) {
        if (!tr.alive || tr.id === 3) continue;
        richest = Math.max(richest, reserveSeconds(this, tr.id));
      }
      this.state.birthT =
        richest > 1800
          ? 70 + Math.random() * 35
          : richest > 1100
            ? 120 + Math.random() * 40
            : 200 + Math.random() * 55;
      beginPregnancy(this,0,this.state.birthT);
      for (const tr of this.state.tribes) {
        if (!tr.alive || tr.id === 3) continue;
        // Difficulty cadence for rivals: >1 grants extra birth rounds, <1 skips some.
        const rg = rivalDifficulty(this, tr.id).growth;
        const rounds = ownsBirthClock(this, tr.id) ? 0 : rg === 1 ? 1 : rg > 1 ? Math.floor(rg) + (Math.random() < rg - Math.floor(rg) ? 1 : 0) : Math.random() < rg ? 1 : 0;
        // POP1: one birth round per 200-255 s clock tick capped a stocked village of 40-90 at about one child a minute and a half, however much food it held. In shared-routes worlds the player's village
        // gets one more round per 20 residents, and rivals the same (rivalBirthInterval): each round still has to pass housing, the ready reserve, the family food floor and the child ratio.
        const extra = tr.id === 0 && this.state.worldOptions?.flowFieldVersion === 1 ? Math.floor(this.popNow(0) / BIRTH_EXTRA_ROUND_PEOPLE) : 0;
        let born=false;for (let round = 0; round < rounds + extra; round++) born=this.attemptBirth(tr)||born;
        if(tr.id===0&&this.state.worldOptions?.flowFieldVersion===1)this.familiesAgainAt=born||this.popNow(0)>=20||this.popNow(0)<2?undefined:this.state.time+45;
        // Hard and above: settled rivals also draw in migrant families (same physical welcomeSoul path), so ages' population gates are reachable.
        const migrantGrowth = difficulty(this).rivalGrowth; // difficulty alone draws migrants; a rival's own competence only speeds its births, it never conjures newcomers
        if (migrantGrowth > 1 && this.popNow(tr.id) + this.queued(tr.id) < this.popCap(tr.id) && reserveSeconds(this, tr.id) >= 900 && Math.random() < (migrantGrowth - 1) * 0.5) {
          const home = this.campOf(tr.id);
          this.welcomeSoul(tr.id, home.x, home.z);
        }
      }
    }

    tickRivalBirths(this, (team) => this.attemptBirth(this.tribe(team)!)); // rivals with a competence profile keep their own birth clocks

    for (const b of this.state.buildings) {
      if (b.type === "warehouse" && b.storeCare) b.storeCare = Math.max(0, b.storeCare - dt / 900);
    }
    const counts = this.state.tribes.map((tr) => this.popNow(tr.id));
    const mealDeficits = new Map<number,number>(), townFed = new Set<number>();
    for (const tr of this.state.tribes) {
      if (!tr.alive && this.popNow(tr.id) === 0) continue;
      const pop = counts[tr.id];
      const upkeep = foodDemand(this, tr.id);
      const towns=eatAtTowns(this,tr.id,upkeep,pop,dt);if(towns)for(const id of towns.fed)townFed.add(id);
      mealDeficits.set(tr.id,consumeAndSpoilFood(this,tr.id,towns?Math.max(0,upkeep-towns.less):upkeep,dt));
      if (tr.id === 0 && reserveSeconds(this,0) < 35 && this.state.bannerT <= 0 && this.state.time >= this.thinStoresNoticeAt) {
        this.thinStoresNoticeAt = this.state.time + 300; // once per five game-minutes, not every couple of seconds
        this.banner("The stores run thin", 2);
      }
    }

    for (const u of this.state.units) {
      if (u.hp <= 0) continue;
      u.ageT += dt;
      if(u.maturesAt!==undefined&&u.maturesAt>this.state.time+360)u.maturesAt=this.state.time+360;
      if (u.maturesAt !== undefined && !isDependent(this, u)) {
        u.maturesAt = undefined;
        u.stature = predisposition(u).size;
        u.workReason = "Ready to join the workforce";
        u.order = "idle";
        if (u.team === 0) this.addFloater(u.x, u.y + 2, u.z, "Grown", "#c9e8a0");
      }
      const tr = this.tribe(u.team);
      if (!tr) continue;
      const pop = counts[u.team];
      // Everyone needs food; a grace period avoids deaths from a momentary empty store.
      // A Classic game year is 1800 seconds (one month 150 s); longer years scale via state.yearLength. Ageing uses LIFE_YEAR_SECONDS.
      if(!voyageFeeding(this,u)&&!navalIndependentFood(this,u)&&!scoutIndependentNeeds(u)&&!prisonerIndependentNeeds(u)&&!societyMissionIndependentNeeds(this,u)&&!coastalIndependentNeeds(this,u)&&!campMoveIndependentNeeds(this,u)){
      const deficit = u.expedition ? Number(u.expedition.food < 0.01) : fieldFed(u) || townFed.size>0&&u.homeHall!==undefined&&townFed.has(u.homeHall) ? 0 : mealDeficits.get(tr.id)??0;
      const hungry = deficit > 0.001, previousHunger = u.hunger || 0;
      u.hunger = hungry ? Math.min(1200, previousHunger + dt * deficit) : Math.max(0, previousHunger - dt * 3);
      if (hungry) {
        const exposure = Math.max(0, previousHunger + dt * deficit - 60) - Math.max(0, previousHunger - 60);
        u.hp -= exposure * u.maxHp * predisposition(u).appetite / (160 * endurance(u));
        if(exposure>0)markFatal(u,'hunger');
      }
      // Regular meals gradually repair hunger damage instead of leaving a death spiral.
      if (!hungry && previousHunger > 0 && !u.sickUntil) u.hp = Math.min(u.maxHp, u.hp + Math.min(dt, previousHunger / 3) * u.maxHp / 240);
      }
      if (!scoutIndependentNeeds(u) && !prisonerIndependentNeeds(u) && !societyMissionIndependentNeeds(this,u)&&!coastalIndependentNeeds(this,u) && !campMoveIndependentNeeds(this,u) && u.sickUntil && this.state.time >= u.sickUntil) {
        if (tr.food > 12) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.25); // the fever ends on its day; only the fed get their strength back at once
        u.sickUntil = undefined;
      }
      const span = (58 + (u.id % 20)) * LIFE_YEAR_SECONDS;
      if (u.ageT > span && pop > 4 && Math.random() < 0.00003 * dt) {
        u.hp = 0;markFatal(u,'age');
        this.addBurst(u.x, u.y + 1, u.z, "#888", 8);
        if (u.team === 0) {
          this.banner("An elder has passed", 2);
          this.onSfx("death");
        }
      }
      if (u.hp <= 0) counts[u.team]--;
    }
  }

  stampVision(x: number, z: number, r: number, level = 2) {
    const n = this.fowW;
    const vis = this.vision;
    const cell = this.world.size / n;
    const cx = ((x + (this.world.size/2)) / cell) | 0;
    const cz = ((z + (this.world.size/2)) / cell) | 0;
    const cr = Math.ceil(r / cell);
    for (let iz = cz - cr; iz <= cz + cr; iz++) {
      if (iz < 0 || iz >= n) continue;
      for (let ix = cx - cr; ix <= cx + cr; ix++) {
        if (ix < 0 || ix >= n) continue;
        const wx = -(this.world.size/2) + (ix + 0.5) * cell;
        const wz = -(this.world.size/2) + (iz + 0.5) * cell;
        if ((wx - x) ** 2 + (wz - z) ** 2 <= r * r) {
          if (vis[iz * n + ix] < level) vis[iz * n + ix] = level;
        }
      }
    }
  }

  /** Resident observations underneath the reversible Test Lab reveal overlay. */
  private observedFog?: {vision: Uint8Array; age: Float32Array};
  /** Borrowed read-only view; callers that retain it must copy it. */
  observedVision(): Uint8Array { return this.observedFog?.vision ?? this.vision; }
  observedVisionAge(): Float32Array { return this.observedFog?.age ?? this.visAge; }

  updateVision(dt = 0) {
    const vis = this.vision;
    const age = this.visAge;
    if (this.observedFog) { vis.set(this.observedFog.vision); age.set(this.observedFog.age); this.observedFog = undefined; }
    for (let i = 0; i < vis.length; i++) if (vis[i] === 2) vis[i] = 1;
    for (const u of this.state.units) {
      if (u.team !== 0 || u.hp <= 0) continue;
      this.stampVision(u.x, u.z, unitSightRadius(u), 2);
    }
    for (const b of this.state.buildings) {
      if (b.team !== 0 || b.hp <= 0 || b.plannedCost) continue;
      this.stampVision(b.x, b.z, buildingSightRadius(b, this.finished(b), ageHas(this.state,2,'army')), 2);
    }
    for(const c of craftOf(this,0))this.stampVision(c.x,c.z,c.kind==='balloon'?62:34,2);
    for (const p of eyesAloft(this)) this.stampVision(p.x, p.z, p.r, 2);
    for (let i = 0; i < vis.length; i++) {
      if (vis[i] === 2) age[i] = 0;
      else if (vis[i] === 1) {
        age[i] += dt;
        age[i] = Math.min(age[i], 55);
      }
    }
    if(this.revealMap){this.observedFog={vision:vis.slice(),age:age.slice()};vis.fill(2);age.fill(0);}
    this.paintTerritory();
  }

  paintTerritory() {
    paintGeographicTerritory(this);
  }

  enqueueTrain(bld: Building, unitType: UnitType) {
    if (!bld || bld.hp <= 0 || bld.build < 1) {
      if (bld?.team === 0) this.banner("The building is still being raised", 1.4);
      return false;
    }
    const d = UNITS[unitType];
    if (!d || d.from !== bld.type) {
      if (bld.team === 0 && unitType !== "worker")
        this.banner("Arm adults at the barracks — people are born, not trained", 2);
      return false;
    }
    const team = bld.team;
    const tribe = this.tribe(team);
    if (!tribe) return false;
    const eraIssue = unitEraIssue(this, unitType, team);
    if (eraIssue) {
      if (team === 0) this.banner(eraIssue, 1.4);
      return false;
    }
    if (unitType !== "worker" && reserveSeconds(this, team) < 420) {
      // The player's order always goes through; only rival societies are held back by their food reserve.
      if (team === 0) this.banner("Food reserve is low. Arming goes ahead, but the village still has to eat.", 2);
      else {
        this.onSfx("invalid");
        return false;
      }
    }
    if (unitType === "worker") {
      if (team === 0) this.banner("People join through birth and migration. Welcome settlers in Village (L).", 3);
      return false;
    }
    const cost = { food: d.food, wood: d.wood, stone: d.stone, copper: d.copper, iron: d.iron };
    if (!this.canAfford(team, cost)) {
      if (team === 0) this.banner("Not enough resources", 1.3);
      this.onSfx("invalid");
      return false;
    }
    const itemShort = unitItemShortfall(this, team, unitType);
    if (itemShort) {
      if (team === 0) this.banner(itemShort, 1.6);
      this.onSfx("invalid");
      return false;
    }
    if (bld.queue.length >= 5) {
      if (team === 0) this.banner("The hall queue is full", 1.3);
      return false;
    }
    this.spend(team, cost);
    spendUnitItems(this, team, unitType);
    bld.queue.push({ unit: unitType, t: 0, max: d.train });
    if (team === 0) this.onSfx("click");
    return true;
  }

  trainSelected(unitType: UnitType, buildingId?:number) {
    return queuePlayerRecruit(this,unitType,buildingId);
  }

  ageUpIssue(team = 0): string | null {
    const tribe = this.tribe(team);
    if (!tribe || tribe.age >= finalAge(this)) return "This society has reached the final age";
    // Methods games: an age is what a people can do and does, for every society alike (methods/ages.ts).
    const lived = agePracticeIssue(this, team);
    if (lived !== undefined) return lived;
    const c = ageCostFor(this, tribe.age + 1);
    if (!c) return "No next age is available";
    // Rivals keep every other age rule; their population line is checked last, below (rivalAges.ts).
    if (!isRivalTeam(team) && this.popNow(team) < (c.pop || 0)) return `Need ${c.pop} residents — welcome families in Village (L) or raise children`;
    const infrastructure = ageInfrastructureIssue(this,team);
    if(infrastructure)return infrastructure;
    const industrial = industrialAdvanceIssue(this, team, tribe.age + 1); // ladder E only: ironworks and a coke and pig iron trade held
    if (industrial) return industrial;
    const electric = electricAdvanceIssue(this, team, tribe.age + 1); // ladder F only: a power station, wire and a dynamo held
    if (electric) return electric;
    if (!this.canAfford(team, c)) {
      const missing = (["food","wood","stone","copper","iron"] as ResKind[])
        .filter(k => (c[k] || 0) > tribe[k])
        .map(k => `${Math.ceil((c[k] || 0)-tribe[k])} ${k === "wood" ? "timber" : k}`);
      return "Still need " + missing.join(", ");
    }
    return ageReserveIssue(this,team) ?? (isRivalTeam(team) ? rivalAgePopulationIssue(this,team) : null);
  }

  tryAgeUp(team = 0) {
    const issue = this.ageUpIssue(team);
    if (issue) { if (team === 0) this.banner(issue, 3); return; }
    const tribe = this.tribe(team);
    if (team === 0) {
      this.state.pendingAge = true;
      this.banner("Choose a path into the " + ageName(tribe.age + 1) + " Age", 2.2);
      return;
    }
    this.commitAge(team, Math.random() < (tribe.aggro || 0.4) ? "army" : "econ");
  }

  commitAge(team: number, pick: "econ" | "army") {
    if (pick !== "econ" && pick !== "army") return;
    const issue = this.ageUpIssue(team);
    if (issue) { if (team === 0) {this.state.pendingAge = false; this.banner(issue, 3);} return; }
    const tribe = this.tribe(team);
    // Readiness is demonstrated by reserves, not a payment.
    tribe.age++;
    if (team === 0) {
      this.state.age = tribe.age;
      this.state.agePicks.push(pick);
      this.state.pendingAge = false;
      this.state.routePopups = 0;
      this.state.routeOffer = null;
    }
    const mul = AGE_STAT[tribe.age] / AGE_STAT[tribe.age - 1];
    const extraHp = pick === "army" ? 1.25 : 1;
    for (const u of this.state.units) {
      if (u.team !== team) continue;
      const guard = pick === "army" && (team === 0 ? ageSlotFor(this.state, tribe.age - 1, "army") === 4 : tribe.age === 5) && u.type !== "worker" ? 1.2 : 1;
      u.maxHp = Math.round(u.maxHp * mul * extraHp * guard);
      u.hp = Math.min(u.maxHp, Math.round(u.hp * mul * extraHp * guard));
      u.dmg *= mul * (pick === "army" ? 1.2 : 1);
    }
    if (team === 0) {
      this.onSfx("age");
      this.banner(ageName(tribe.age) + " Age · " + ageChoiceFor(this.state, tribe.age - 1)[pick].name, 2.8);
    }
    this.checkVictory();
  }

  interactionSpot(u: Unit, b: Building) {
    if(this.state.walkDirty)this.rebuildWalk();
    if(b.type==="bridge")return bridgeApproach(this,u,b);
    const attack=u.order==='attack'&&u.target===b;
    let history=this.approachHistory.get(u);if(!history){history=new Map();this.approachHistory.set(u,history);}
    const pressed=(u.stuckT||0)>1.2;const cached=history.get(b);if(cached&&(!pressed||cached.pressed)&&cached.attack===attack&&cached.canoe===(u.haulage==='canoe')&&cached.revision===this.navRevision&&this.state.time-cached.time<2){this.approachCache.set(u,cached);return cached.spot;}
    let best:{x:number;z:number}|null=null,score=Infinity;
    // All entrance samples lie in this envelope. Read current footprints once
    // per call; each sample still checks the original exact collision predicate.
    // The last sections of a wall stand between their neighbours, a house or the water: their stakes are passed in from a few steps further off.
    const margins=!attack&&b.build<1&&(b.type==='palisade'||b.type==='stonewall'||b.type==='gate')?WALL_REACH:DOOR_REACH,most=margins[margins.length-1];
    const extentX=b.w*.4+Math.max(u.r,.45)+most,extentZ=b.d*.4+Math.max(u.r,.45)+most;
    const blockers=this.spotBlockers;blockers.length=0; // PERF2: one scratch array instead of a filtered copy of every building per call
    for(const other of nearbyStepBuildings(this,b.x,b.z,Math.max(extentX,extentZ)+u.r+.150001,this.navRevision))if(
      Math.abs(other.x-b.x)<=extentX+other.w*.4+u.r+.150001&&
      Math.abs(other.z-b.z)<=extentZ+other.d*.4+u.r+.150001)blockers.push(other);
    // Somebody stands on the spot one was walking to: take another place along the wall.
    const standing=pressed&&!attack?this.state.units.filter(o=>o!==u&&o.hp>0&&Math.abs(o.x-b.x)<extentX+1&&Math.abs(o.z-b.z)<extentZ+1&&Math.hypot(o.vx||0,o.vz||0)<.2):EMPTY_UNITS;
    // A physically clear frontage can still fall in a coarse blocked cell.
    // Try the nearest ring first, then a little farther out when necessary.
    for(const margin of margins) {
    const w=b.w*0.4+Math.max(u.r,0.45)+margin,d=b.d*0.4+Math.max(u.r,0.45)+margin;
    for(let i=0;i<32;i++) {
      const a=i*Math.PI/16,sx=Math.sin(a),sz=Math.cos(a),r=Math.min(w/(Math.abs(sx)||1e-6),d/(Math.abs(sz)||1e-6));
      const x=b.x+sx*r,z=b.z+sz*r;
      const value=(x-u.x)**2+(z-u.z)**2+(standing.length&&standing.some(o=>Math.hypot(o.x-x,o.z-z)<o.r+u.r+.1)?64:0);if(value>=score)continue;
      if(!this.walkable(x,z)||!connectedForUnit(this,u,x,z))continue;
      // A walkable grid cell doesn't guarantee this sub-cell point is clear.
      // Reject neighboring huts/stores rather than redirecting to their doors.
      if(blockers.some(other=>
          Math.abs(x-other.x)<other.w*.4+u.r+.15&&Math.abs(z-other.z)<other.d*.4+u.r+.15&&this.solidBuilding(other)))continue;
      if(u.order==="attack"&&u.target===b){const gap=Math.hypot(Math.max(0,Math.abs(x-b.x)-b.w*.4),Math.max(0,Math.abs(z-b.z)-b.d*.4));if(gap>u.range+.4)continue;}
      score=value;best={x,z};
    }
    if(best)break;
    }
    const entry={pressed,building:b,revision:this.navRevision,time:this.state.time,canoe:u.haulage==='canoe',attack,spot:best};
    history.delete(b);history.set(b,entry);if(history.size>4)history.delete(history.keys().next().value!);
    this.approachCache.set(u,entry);
    return best;
  }

  buildingWorkReached(u:Unit,b:Building) {
    if(b.type==="bridge"){const p=bridgeApproach(this,u,b);return !!p&&Math.hypot(u.x-p.x,u.z-p.z)<=1.2;}
    if(this.attackDistance(u,b)<=u.r+1.8)return true;
    // Every sampled frontage is within this rectangle plus its 1m arrival
    // radius. Preserve the original pending-navigation rebuild before rejecting.
    if(this.state.walkDirty)this.rebuildWalk();
    const reach=Math.max(u.r,.45)+(b.build<1&&(b.type==='palisade'||b.type==='stonewall'||b.type==='gate')?5.000001:2.600001);
    if(this.approachCache.get(u)?.building!==b&&(Math.abs(u.x-b.x)>b.w*.4+reach||Math.abs(u.z-b.z)>b.d*.4+reach))return false;
    const entrance=this.interactionSpot(u,b);
    return !!entrance&&Math.hypot(u.x-entrance.x,u.z-entrance.z)<=1;
  }

  planReturnCrossing(){return planReturnCrossing(this);}

  nearestDrop(x: number, z: number, team: number) {
    let best:SupplyDrop|null=null,bd=Infinity;
    for(const drop of supplyDrops(this,team)){
      const distance=(drop.x-x)**2+(drop.z-z)**2;
      if(distance<bd){bd=distance;best=drop;}
    }
    return best;
  }

  resKind(node: ResourceNode | Building | Critter | null): ResKind | null {
    if (!node) return null;
    if ("species" in node) return node.species === "bird" ? null : "food";
    if (node.kind === "building")
      return node.type==="quarry"?"stone":node.type === "farm" || node.type === "dock" || node.type === "warehouse" || node.type === "snare" || node.type === "henhouse" || node.type === "vineyard" ? "food" : null;
    if (node.kind === "tree") return "wood";
    if (node.kind === "stone") return "stone";
    if (node.kind === "copper"||node.kind==="gold"||node.kind==="flint") return "copper";
    if (node.kind === "iron") return "iron";
    if (node.kind === "forage" || node.kind === "farm" || node.kind === "fish") return "food";
    return null;
  }

  findNode(u: Unit, job: ResKind): ResourceNode | Building | Critter | null {
    let best: ResourceNode | Building | Critter | null = null;
    let bd = 1e12;
    const consider = (n: ResourceNode | Building | Critter, x: number, z: number, extra = 0) => {
      if("kind" in n&&n.kind==="tree"&&!treeHasRoom(this,n as ResourceNode,u))return;
      if (u.team === 0 && (!("type" in n) || n.kind !== "building") &&
          ("species" in n && n.hp>0 ? !this.visibleAt(x, z) : !this.exploredAt(x, z))) return;
      const d = (x - u.x) ** 2 + (z - u.z) ** 2 + extra;
      if (d < bd) {
        if("kind" in n&&n.kind==="fish"&&!fishingBank(this,u,n))return;
        // Nobody could get at it a moment ago: another one, not the same one again.
        if(leftAlone(this,u,n.id))return;
        bd = d;
        best = n;
      }
    };
    if (job === "food") {
      for (const b of this.state.buildings) {
        if (this.finished(b) && b.team === u.team && b.type === "farm" && farmAvailable(this, b))
          consider(b, b.x, b.z, -40);
        if (this.finished(b) && b.team === u.team && b.type === "dock" && fishingGrounds(this,b).length) consider(b, b.x, b.z, -20);
        if (b.team === u.team && snareReady(this,b) && snareMeat(this,b)>0) consider(b, b.x, b.z, -60);
        if (b.team === u.team && b.type === "henhouse" && henLoad(this,b) && !this.state.units.some(v=>v!==u&&v.node===b&&v.hp>0)) consider(b, b.x, b.z, -60);
        if (b.team === u.team && vineyardGrapes(this,b)>0) consider(b, b.x, b.z, -50);
      }
      for (const n of this.state.forage) if (n.amount > 0) consider(n, n.x, n.z);
      for (const c of this.state.wildlife) {
        if (huntable(this,c,u.team)) consider(c, c.x, c.z, c.hp<=0?-100:u.huntOnly ? -80 : -28);
      }
      const docks = this.state.buildings.filter(
        (b) => b.team === u.team && b.type === "dock" && this.finished(b),
      );
      for (const n of this.state.fish) {
        if (n.amount < 1) continue;
        const nearDock = docks.some((d) => Math.hypot(d.x - n.x, d.z - n.z) < DOCK_R);
        consider(n, n.x, n.z, nearDock ? -50 : 0);
      }
    } else if (job === "wood") {
      for (const n of this.state.trees) {
        if (n.amount <= 0) continue;
        const marked = u.team === 0 && this.chopMarks.has(n.id);
        consider(n, n.x, n.z, marked ? -1e7 : 0);
      }
    } else if (job === "stone") {
      const quarries = this.state.buildings.filter(
        (b) => b.team === u.team && b.type === "quarry" && this.finished(b),
      );
      for (const n of this.state.stones) {
        if (n.amount <= 0) continue;
        if (
          !this.cornerstoneAt(n.x, n.z, u.team) &&
          !quarries.some((q) => Math.hypot(q.x - n.x, q.z - n.z) < QUARRY_R) &&
          Math.hypot(n.x - this.campOf(u.team).x, n.z - this.campOf(u.team).z) > 28
        )
          continue;
        consider(n, n.x, n.z);
      }
    } else if (job === "copper") {
      if ((this.tribe(u.team)?.age ?? 0) < 1) return null;
      for (const n of this.state.copper) if (n.amount > 0) consider(n, n.x, n.z);
    } else if (job === "iron") {
      if ((this.tribe(u.team)?.age ?? 0) < 2) return null;
      for (const n of this.state.iron) if (n.amount > 0) consider(n, n.x, n.z);
    }
    return best;
  }

  findHunt(u: Unit): Critter | null {
    let best: Critter | null = null;
    let bd = 1e12;
    for (const c of this.state.wildlife) {
      if (!huntable(this,c,u.team) || (u.team === 0 && (c.hp>0?!this.visibleAt(c.x,c.z):!this.exploredAt(c.x,c.z)))) continue;
      const d = (c.x - u.x) ** 2 + (c.z - u.z) ** 2;
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    return best;
  }

  pickJob(u: Unit): ResKind {
    if (u.jobLock && u.job) {
      if (u.job === "stone" && !this.hasBld(u.team, "quarry")) {
        u.jobLock = false;
        u.job = null;
      } else return u.job;
    }
    const t = this.tribe(u.team);
    if (!t) return "food";
    let nFood = 0,
      nWood = 0,
      nStone = 0,
      nCopper = 0,
      nIron = 0;
    for (const o of this.state.units) {
      if (o.team !== u.team || o.hp <= 0 || o.type !== "worker" || o.id === u.id) continue;
      if (o.job === "food") nFood++;
      else if (o.job === "wood") nWood++;
      else if (o.job === "stone") nStone++;
      else if (o.job === "copper") nCopper++;
      else if (o.job === "iron") nIron++;
    }
    const canStone = this.hasBld(u.team, "quarry");
    const canWood = !!this.findNode(u, "wood");
    const canCopper = t.age >= 1;
    const canIron = t.age >= 2;
    const specBonus = (k: ResKind) => (t.spec === k ? 18 : 0);
    const scores: [ResKind, number][] = [
      ["food", 100 - t.food - nFood * 22 + specBonus("food")],
      ["wood", canWood ? 90 - t.wood - nWood * 18 + specBonus("wood") : -999],
      ["stone", canStone ? 48 - t.stone * 0.85 - nStone * 20 + specBonus("stone") : -999],
      ["copper", canCopper ? 40 - t.copper * 1.2 - nCopper * 16 + specBonus("copper") : -999],
      ["iron", canIron ? 36 - t.iron * 1.3 - nIron * 16 : -999],
    ];
    scores.sort((a, b) => b[1] - a[1]);
    for (const [k] of scores) {
      if (this.findNode(u, k)) return k;
    }
    return "food";
  }

  campBonus(u: Unit, job: ResKind) {
    let m = this.gatherMul(u.team) * governanceJobMul(this, u, job);
    const habitat = habitatAt(this, u.x, u.z);
    if (job === "wood") {
      m /= habitat.timber;
      if (u.team === 0 && hasTradition(this, "woodcraft")) m *= 0.8;
    }
    if (job === "food" && u.node && "kind" in u.node && u.node.kind === "forage") m /= habitat.forage;
    if (job === "stone" && !this.hasBld(u.team, "quarry")) m *= 2.8;
    if (job === "stone" || job === "copper" || job === "iron") m *= drillPace(this, u.team);
    if (job === "wood") m *= sawPace(this, u.team);
    const want =
      job === "wood"
        ? "lumber"
        : job === "stone"
          ? "quarry"
          : job === "food"
            ? "dock"
            : job === "copper" || job === "iron"
              ? "forge"
              : null;
    if (want) {
      const radius=want==="lumber"?LUMBER_R:want==="quarry"?QUARRY_R:want==="forge"?16:DOCK_R;
      // Every matching local workplace gives the same multiplier; candidate
      // order therefore cannot affect the exact (live) eligibility checks.
      for (const b of nearbyStepBuildings(this,u.x,u.z,radius,this.navRevision)) {
        if (
          b.hp > 0 &&
          b.team === u.team &&
          b.type === want &&
          this.finished(b) &&
          Math.hypot(b.x - u.x, b.z - u.z) < radius
        ) {
          if (want === "dock" && u.node !== b && !(u.node && "kind" in u.node && u.node.kind === "fish")) continue;
          m *= GATHER[job].campBonus;
          break;
        }
      }
    }
    if (this.state.weather === "rain" && job === "food") m *= 0.82;
    if (this.state.weather === "rain" && job === "wood") m *= 1.16;
    if (this.state.weather === "frost" && job === "food") m *= 1.2;
    if (this.state.weather === "drought" && job === "food") m *= 1.28;
    if (this.state.weather === "flood" && job === "food") m *= 1.22;
    if (u.team === 0 && ageHas(this.state,1,'econ') && job === "wood") m *= 0.65;
    if (u.team === 0 && ageHas(this.state,3,'econ') && job === "food") m *= 0.84;
    const sn = this.seasonMix();
    if (sn.winter > 0.35 && job === "food") m *= 1 + sn.winter * 0.55;
    if (sn.autumn > 0.35 && job === "wood") m *= 1 - sn.autumn * 0.12;
    if (sn.spring > 0.4 && job === "food") m *= 0.88;
    if (this.isNight() && !this.nearTorch(u.x, u.z, u.team)) m *= 1.55;
    const tr = this.tribe(u.team);
    m *= rivalDifficulty(this, u.team).work;
    if (tr && tr.spec === job) m *= 0.74;
    const reg = this.regionAt(u.x, u.z);
    if (reg && reg.owner === u.team && reg.res === job) m *= 0.78;
    if (job === "stone" && this.clusterHeld(0, u.team)) m *= 0.82;
    if (job === "food" && this.clusterHeld(1, u.team)) m *= 0.84;
    if (job === "wood" && this.clusterHeld(2, u.team)) m *= 0.84;
    return Math.max(0.38, m);
  }

  travelSpeed(u: Unit) {
    if(pitHolds(this,u))return .05;
    return cartPace(this,u)*(u.team===3&&withdrawingRaider(u)?u.carry>0?.78:.88:1)/* beaten, winded, and laden if they got anything */*battlePace(u)*breakingAway(this,u)*runningPace(this,u)*runPace(this,u)*mobPace(u)*ridingPace(this,u)*siegeRamMovementMultiplier(this,u)*armorMovementMultiplier(this,u)*formationPace(this,u)*repairPacketSpeed(this,u)*(u.haulage==="canoe"?(this.height(u.x,u.z)<this.waterAt(u.x,u.z)+.3?u.speed*(u.boat?.phase==='aboard'?BOAT_STRIDE:1.65):u.speed*.8):u.speed) * earthworkPace(this,u.x,u.z) * (u.boat?.phase==='aboard'?riverboatLoadSpeed(this,u.boat.id):this.state.forces?forcesHaulPace(this,u):loadedHaulSpeed(u)) * predisposition(u).speed * pregnancySpeed(this,u) * (this.state.forces&&carrierOf(u)?1:pathPace(this,u.x,u.z)) * (1-(u.fatigue||0)*0.12) * (u.visit || u.order === "trade" || (u.order === "return" && u.tradeTeam !== 0) ? 0.75 : 1) * Math.max(0.75,1-(u.hunger||0)/440) *
        (u.team === 0 && hasTradition(this, "pathfinders") ? (u.order === "explore" ? 1.25 : u.order === "trade" || (u.order === "return" && u.carry > 0) ? 1.15 : 1) : 1) *
        (u.team === 0 &&
        ageHas(this.state,4,'econ') &&
        (u.order === "return" || u.order === "trade")
          ? 1.35
          : 1);
  }

  steer(u: Unit, dt: number, pace=1) {
    const WALK = this.walkW;
    if (this.state.walkDirty) this.rebuildWalk();
    if(u.hullRecovery)return steerHullRecovery(this,u,dt);
    const inRanks=marchInRanks(this,u,dt);if(inRanks!==undefined)return inRanks;pace*=guidePace(this,u);
    // Nobody stands for good in a pocket or before a place no path leads to (strayPeople.ts).
    const stayed=noteStay(this,u);if(climbOut(this,u,dt,stayed)||letGo(this,u,stayed))return false;
    // Coarse navigation can mark a citizen's cell blocked after construction.
    // Walk out through a physically clear segment before asking A* to route.
    let tx = u.tx,
      tz = u.tz;
    const ranks=formingPoint(this,u);if(ranks){if(Math.hypot(ranks.x-u.x,ranks.z-u.z)<.6)return false;tx=ranks.x;tz=ranks.z;}
    else{const wide=mobAim(this,u,tx,tz);if(wide){tx=wide.x;tz=wide.z;}}
    const nearTarget=nearbyStepBuildings(this,tx,tz,u.r,this.navRevision);
    const targetOverlaps=nearTarget.some(b=>Math.abs(tx-b.x)<=b.w*.4+u.r&&Math.abs(tz-b.z)<=b.d*.4+u.r&&this.solidBuilding(b));
    for (const b of targetOverlaps?this.state.buildings:[]) {
      if (
        Math.abs(tx - b.x) > b.w * 0.4 + u.r ||
        Math.abs(tz - b.z) > b.d * 0.4 + u.r ||
        !this.solidBuilding(b)
      )
        continue;
      const spot=this.interactionSpot(u,b);
      if(spot){tx=spot.x;tz=spot.z;}

    }
    // A retained route whose every segment was validated for this body may
    // cross coarse-blocked cells. Do not let coarse-cell recovery pull the
    // actor back out of a real passage it is already following.
    const retained=this.paths.get(u.id);
    const retainedPrecise=retained?.precise&&!retained.failed&&retained.revision===this.navRevision&&Math.hypot(retained.tx-tx,retained.tz-tz)<=2;
    const blockedCell=u.haulage!=="canoe"&&!retainedPrecise&&!this.walkable(u.x,u.z);
    // A long approach can enter a coarse-blocked lane after the remaining
    // straight stretch becomes short enough to validate for this body.
    if(blockedCell&&retained&&!retained.failed&&!u.boat&&retained.revision===this.navRevision&&
       retained.points.length===1&&retained.points[0].x===tx&&retained.points[0].z===tz&&
       Math.hypot(tx-u.x,tz-u.z)<=ROUTE_PROGRESS_RULES.preciseDirectMetres&&this.navBudget>0){
      this.navBudget--;
      if(preciseSegmentClear(this,u,tx,tz))retained.precise=true;
    }
    if(blockedCell&&!(retained?.precise&&!retained.failed&&retained.revision===this.navRevision&&Math.hypot(retained.tx-tx,retained.tz-tz)<=2)){
      let escape:{x:number;z:number}|null=null;
      search:for(const radius of [1,2,3,4,6,8])for(let i=0;i<24;i++){
        const x=u.x+Math.sin(i*Math.PI/12)*radius,z=u.z+Math.cos(i*Math.PI/12)*radius;
        if(!this.walkable(x,z))continue;
        const samples=Math.ceil(radius*2);
        let clear=true;
        let probe=u;
        for(let j=1;j<=samples;j++){const px=u.x+(x-u.x)*j/samples,pz=u.z+(z-u.z)*j/samples;
          if(!this.canStep(probe,px,pz)){clear=false;break;}
          probe={...u,x:px,z:pz,y:this.travelHeight(px,pz)};
        }
        if(!clear)continue;
        escape={x,z};break search;
      }
      if(!escape)escape=localEscapeStep(this,u);
      if(escape){
        const dx=escape.x-u.x,dz=escape.z-u.z,distance=Math.hypot(dx,dz);
        const step=Math.min(distance,this.travelSpeed(u)*dt);
        const nx=u.x+dx/distance*step,nz=u.z+dz/distance*step;
        if(this.canStep(u,nx,nz)){u.vx=(nx-u.x)/dt;u.vz=(nz-u.z)/dt;u.x=nx;u.z=nz;u.y=this.travelHeight(nx,nz);u.facing=Math.atan2(dx,dz);u.stride+=step*3.6;
          // Replan from the recovered position, but keep a stalled route's
          // escalation so recovery and the same straight line cannot loop.
          if(retained){retained.failed=true;retained.retry=Math.min(retained.retry,this.state.time);}
          if(!retained?.stalled)u.stuckT=0;return false;}
      }
    }
    const distance = Math.hypot(tx - u.x, tz - u.z);
    if (distance < 0.5) {
      this.paths.delete(u.id);
      clearRouteProgress(u);
      u.stuckT = 0;
      return true;
    }
    let route = this.paths.get(u.id);
    if (
      !route ||
      Math.hypot(route.tx - tx, route.tz - tz) > 2 ||
      route.revision !== this.navRevision ||
      (route.failed && route.retry < this.state.time)
    ) {
      // Whoever has waited longest goes first in the shared route search.
      const waited=this.navWaiting.get(u.id),late=waited!==undefined&&this.state.time-waited>=NAV_PATIENCE;
      const straightOnly=this.navBudget<=0||!late&&this.navBudget<=this.navHeld;
      let checkedCartSegment=false;
      if(straightOnly){
        const wait=()=>{if(waited===undefined)this.navWaiting.set(u.id,this.state.time);return false;};
        if(this.directBudget<=0||route?.stalled||u.boat)return wait();
        if(u.haulage){
          const carrier=carrierOf(u);
          if((carrier!=="handcart"&&carrier!=="draftCart")||distance>ROUTE_PROGRESS_RULES.preciseDirectMetres)return wait();
          // Charge for quarter-metre checks before probing. A blocked cart
          // still queues for ordinary routing, including grade and deck rules.
          const budget=Math.ceil(distance/8);
          if(this.directBudget<budget)return wait();
          this.directBudget-=budget;
          checkedCartSegment=preciseSegmentClear(this,u,tx,tz);
          if(!checkedCartSegment)return wait();
        }else{
          const war=fighter(u)&&(u.order==='attack'||u.order==='attackmove'||u.order==='move');
          if(distance>(war?120:36))return wait();
          this.directBudget--;
          for(let i=1,n=Math.ceil(distance);i<=n;i++)if(!this.canStep(u,u.x+(tx-u.x)*i/n,u.z+(tz-u.z)*i/n))return wait();
        }
      }else{this.navBudget--;if(late&&this.navHeld>0)this.navHeld--;}
      if(waited!==undefined)this.navWaiting.delete(u.id);
      // A stalled route to the same destination escalates: never retry the
      // same straight line, and prefer the fine body-sized corridor search.
      const escalate=!!route?.stalled&&Math.hypot(route.tx-tx,route.tz-tz)<=2;
      const fineGround=u.haulage!=="canoe"&&!u.boat;
      const attempt=(route?.detour??0)+1;
      const detour=escalate&&fineGround?stalledDetour(this,u,tx,tz,attempt):undefined;
      const byRoad=fineGround&&!escalate&&!detour&&!checkedCartSegment?roadPath(this,u,tx,tz):null;
      let direct = !escalate&&!byRoad, precise=checkedCartSegment;
      // Short straight moves that pass the same chained fine-spacing body test
      // as movement are precise, so they can be followed through coarse-blocked
      // cells. Otherwise keep the established one-metre straight-line check.
      if(direct&&!precise&&fineGround&&distance<=ROUTE_PROGRESS_RULES.preciseDirectMetres)precise=preciseSegmentClear(this,u,tx,tz);
      if(direct&&!precise){
        const samples = Math.ceil(distance);
        for (let i = 1; i <= samples; i++)
          if (!this.canStep(u, u.x + ((tx - u.x) * i) / samples, u.z + ((tz - u.z) * i) / samples)) {
            direct = false;
            break;
          }
        // A straight line over a steep face, or one that climbs most of the way, is not a route: ask the slope-weighted search so people go around the hill.
        if(direct&&straightOnly)direct=true;else if(direct&&fineGround&&distance>8){const sc=this.state.forces?carrierSlopeGrid(this,u,WALK):walkSlopeGrid(this,WALK),cw=this.world.size/WALK;
          for(let i=1,hard=0;i<samples;i++){const px=u.x+((tx-u.x)*i)/samples,pz=u.z+((tz-u.z)*i)/samples,ix=Math.floor((px+this.world.size/2)/cw),iz=Math.floor((pz+this.world.size/2)/cw);
            if(ix>=0&&iz>=0&&ix<WALK&&iz<WALK){const s=sc[iz*WALK+ix];if(s>=2&&(s>=4||(hard+=s-1)>samples*.35)){direct=false;break;}}}}
      }
      let points = [{ x: tx, z: tz }],
        failed = false, nearestEnd = false;
      if(detour){
        // The alternate approach is already physically checked. Keep the
        // real destination and let the ordinary steering steps move the body.
        points=detour;precise=true;clearRouteProgress(u);u.stuckT=0;
      }else if(byRoad)points=byRoad;
      else if (!direct) {
        const grid=u.haulage==="canoe"?waterNavigation(this,u.boat?.phase==='aboard').grid:(this.state.forces&&carrierWalkGrid(this,u))||this.walk; // F1: carts route around under-rated bridges
        const cell = this.world.size / WALK;
        const index = (x: number, z: number) =>
          Math.max(0, Math.min(WALK - 1, Math.floor((z + (this.world.size/2)) / cell))) * WALK +
          Math.max(0, Math.min(WALK - 1, Math.floor((x + (this.world.size/2)) / cell)));
        const goal = index(tx, tz);
        let end = goal;
        // The nearest open cell may lie in a yard nobody can enter: take the nearest one this walker's own ground reaches.
        const own=grid===this.walk&&(!grid[goal]||this.workBoard.provablyApart(this,index(u.x,u.z),goal))?reachableCellNear(this,u,tx,tz,grid[goal]?3:7):-1;
        if(own>=0)end=own;
        else if (!grid[end]) {
          let best = Infinity;
          for (let dz = -3; dz <= 3; dz++)
            for (let dx = -3; dx <= 3; dx++) {
              const x = (goal % WALK) + dx,
                z = Math.floor(goal / WALK) + dz;
              if (x < 0 || z < 0 || x >= WALK || z >= WALK) continue;
              const n = z * WALK + x,
                d = dx * dx + dz * dz;
              if (grid[n] && d < best) {
                best = d;
                end = n;
              }
            }
        }
        // Claude request 3 (Grok): busy goals share one flow field when switched on (setFlowFieldsEnabled); equal-cost paths, null falls back to A*.
        const slopeCost=this.state.forces&&u.haulage!=="canoe"?carrierSlopeGrid(this,u,WALK):grid===this.walk?walkSlopeGrid(this,WALK):undefined,wheelCost=!!this.state.forces&&!!slopeCost&&slopeCost!==walkSlopeGrid(this,WALK); // F4: carts weight steep cells heavily; flow fields are shared per walk grid, so wheels use A*
        const apart = grid === this.walk && this.workBoard.provablyApart(this, index(u.x, u.z), end); // PERF2: different walkable regions: both A* searches would only exhaust their budget and return null
        let path = (wheelCost?null:flowPath(this, grid, WALK, index(u.x, u.z), end, this.navRevision, slopeCost, u.id)) ?? (apart?null:findSharedPath(this,this.navRevision,grid, WALK, index(u.x, u.z), end, undefined, slopeCost)) ?? (slopeCost&&!apart?findSharedPath(this,this.navRevision,grid, WALK, index(u.x, u.z), end):null), nearest = false; // the slope-weighted search may exhaust its budget on hilly ground: fall back to the plain search rather than leave people standing
        // Coarse cells can close a real body-sized passage in a dense camp.
        // Spend shared navigation budget once; ordinary route following still
        // collision-checks every actual movement with this actor's radius.
        let corridor:{x:number;z:number}[]|null=null;
        if((!path||end!==goal||escalate)&&u.haulage!=="canoe"&&!u.boat&&distance<=LOCAL_CORRIDOR_RULES.maximumDestinationMetres){
          if(this.navBudget<=0)return false;
          this.navBudget--;corridor=localCorridor(this,u,tx,tz);
        }
        // A river can require a long detour even when the store is close. Only
        // deliberate long journeys get this larger bounded fallback; it is cached
        // with the normal route and failed routes retain the retry cooldown.
        const returning = u.recalled || u.order === "return" || u.expedition?.returning || u.scout?.returning;
        const longJourney=returning||!!u.scout||!!u.expedition||!!u.visit||!!u.envoy||!!u.coastalVoyageId||u.tradeNeedsId!==undefined||u.order==="trade";
        const productionJourney=u.productionProjectId!==undefined&&this.state.production?.projects.some(p=>
          p.id===u.productionProjectId&&p.actorId===u.id&&p.team===u.team&&
          ['collecting','carrying','returning','unloading'].includes(p.phase));
        const intentionalGroundRoute=u.haulage!=="canoe"&&u.boat?.phase!=="aboard"&&(
          u.team===0&&(u.order==="move"&&u.stationOnArrival===true||u.order==="attackmove"&&!!u.attackDestination)||
          (u.order==="build"||u.order==="gather")&&!!u.node||productionJourney);
        if(!path && !corridor && (longJourney||intentionalGroundRoute||!!route?.failed) && connectedForUnit(this,u,
          -(this.world.size/2)+(end%WALK+.5)*cell,-(this.world.size/2)+(Math.floor(end/WALK)+.5)*cell)){
          // A nearby destination can require a long, real river/cliff detour.
          // Charge added ground searches against this step's shared budget;
          // a pending search is not an unreachable job or a stuck resident.
          if(!longJourney){if(this.navBudget<2)return false;this.navBudget-=2;}
          path=findSharedPath(this,this.navRevision,grid,WALK,index(u.x,u.z),end,u.tradeNeedsId!==undefined?192000:96000,slopeCost);
        }
        // A direct ground move remains a valid order when the requested point
        // is across a barrier. Complete it at the closest connected ground.
        // Attack-moves get the same rule: an order into unseen or unreachable
        // ground must still go as close as it can, or standing still hints at
        // hidden water (GW-07).
        if (!path && !corridor && u.team === 0 && (u.order === "move" && u.stationOnArrival || u.order === "attackmove" && !!u.attackDestination) &&
            u.haulage !== "canoe" && !u.boat && !u.recalled && !u.expedition && !u.scout) {
          const fallback = this.workBoard.closestReachableCell(this,u.x,u.z,tx,tz);
          if (fallback >= 0 && fallback !== end) {
            if (this.navBudget < 1) return false;
            this.navBudget--;
            end = fallback;
            path = findSharedPath(this,this.navRevision,grid,WALK,index(u.x,u.z),end,96000,slopeCost);
            if (path) nearest = true;
          }
        }
        if (corridor) {
          points=corridor;precise=true;
        } else if (path) {
          nearestEnd = nearest;
          points = path.map((n) => ({
            x: -(this.world.size/2) + ((n % WALK) + 0.5) * cell,
            z: -(this.world.size/2) + (Math.floor(n / WALK) + 0.5) * cell,
          }));
          const whole=end===goal&&(u.haulage==="canoe"||this.walkable(tx,tz));
          if(whole)points.push({ x: tx, z: tz });
          if(grid===this.walk)points=ownWay(this,u,points,cell);
          if(!whole&&own>=0){ // the map ends short of it, but a body may still climb the last steps
            const last=points[points.length-1]??{x:u.x,z:u.z};if(Math.hypot(last.x-tx,last.z-tz)<=14&&preciseSegmentClear(this,{...u,x:last.x,z:last.z,y:this.travelHeight(last.x,last.z)},tx,tz))points.push({x:tx,z:tz});
          }
          // Cache against the requested destination even when the route ends on
          // nearby dry ground. Re-keying to that fallback replanned every frame.
        } else {
          points = [];
          failed = true;
        }
      }
      route = { tx, tz, revision: this.navRevision, points, failed, precise, retry: this.state.time + 3, stalled: false, nearest: nearestEnd, detour:detour?attempt:undefined };
      this.paths.set(u.id, route);
    }
    const hull=u.boat?.phase==='aboard'?this.state.boats?.find(b=>b.id===u.boat!.id&&b.captain===u.id&&b.planId!==undefined):undefined;
    while (
      route.points.length > 1 &&
      Math.hypot(route.points[0].x - u.x, route.points[0].z - u.z) < (hull?Math.min(12,handlingOf(hull).length*.6):route.precise ? .12 : .6)
    )
      route.points.shift();
    const point = route.points[0];
    if (!point) {
      u.stuckT += dt;
      return false;
    }
    const dx = point.x - u.x,
      dz = point.z - u.z,
      d = Math.hypot(dx, dz);
    if(route.detour&&route.points.length===1&&d<.12){
      // Finishing a bypass is never arrival. Plan the rest from the far side.
      this.paths.delete(u.id);clearRouteProgress(u);u.stuckT=0;return false;
    }
    if (route.points.length===1 && (d < (hull?Math.max(1,handlingOf(hull).length*.3):route.precise ? .12 : .5) || route.nearest && d < ROUTE_PROGRESS_RULES.nearestArrivalMetres)) {this.paths.delete(u.id);clearRouteProgress(u);u.stuckT=0;return true;}
    const climb=u.haulage==="canoe"||u.boat?1:stepPace(this,u.x,u.z,point.x,point.z,u),step = Math.min(this.travelSpeed(u)*dt*climb*pace, d);
    // A horse goes on the way it was going and comes round in a curve.
    const rides=unitCombatRole(u)==='mounted'&&!u.boat&&!route.detour,ride=hull?shipStep(hull,u,dx,dz,this.travelSpeed(u)*pace,route.points.length===1,dt):rides?horseStep(this,u,dx,dz,step,dt):null,round=!!ride&&this.canStep(u,u.x+ride.x*ride.step,u.z+ride.z*ride.step);
    if(climb<1&&u.haulage!=="canoe"&&!u.boat)climbTire(this,u,u.x,u.z,point.x,point.z,dt);
    const slip=hull&&!round?Math.min(d,step*.35):step;if(hull&&!round)loseWay(hull);/* too tight for her: poled and warped round */
    let nx = round?u.x+ride!.x*ride!.step:u.x + (dx / d) * slip,
      nz = round?u.z+ride!.z*ride!.step:u.z + (dz / d) * slip;
    if (!this.canStep(u, nx, nz)) {
      let found = false;
      for (const off of [0.55, -0.55, 1.1, -1.1, 1.6, -1.6]) {
        const a = Math.atan2(dx, dz) + off,
          x = u.x + Math.sin(a) * step,
          z = u.z + Math.cos(a) * step;
        if (this.canStep(u, x, z)) {
          nx = x;
          nz = z;
          found = true;
          break;
        }
      }
      if (!found) {
        u.stuckT += dt;
        // Schedule once. Moving the deadline every blocked frame prevented
        // a completely pinned walker from ever reaching the retry.
        if (u.stuckT > 1 && !route.stalled) {
          route.failed = true;
          route.stalled = true;
          route.retry = this.state.time + 1;
        }
        return false;
      }
    }
    u.vx = (nx - u.x) / dt;
    u.vz = (nz - u.z) / dt;
    if(this.height(nx,nz)>this.waterAt(nx,nz)+.3&&!traceStep(this,u,nx,nz,route.tx,route.tz))wearTrail(this,nx,nz,nx-u.x,nz-u.z);
    recordDraftCartStep(this,u,nx,nz);
    if(u.haulage==="canoe")recordWaterStep(this,u,nx,nz);
    u.x = nx;
    u.z = nz;
    u.y = canoeHeight(this,u,nx,nz);
    u.facing = hull?(ride as {face?:number}).face??u.facing:round?Math.atan2(ride!.x,ride!.z):Math.atan2(dx, dz);
    u.stride += (round?ride!.step:step) * 3.6;
    // Moving is not the same as progressing. Oscillation or wall sliding that
    // never closes on the waypoint becomes a stall: replan with escalation and
    // let job-level stuck handling see the real time without progress.
    const stall=routeStallSeconds(u,route,this.state.time,this.state.worldOptions?.flowFieldVersion===1);
    if(stall>=ROUTE_PROGRESS_RULES.stallSeconds){
      u.stuckT=Math.max(u.stuckT,stall);
      // First stall replans at once; repeated stalls back off up to 3 s so
      // an unrecoverable route cannot spend shared navigation budget per frame.
      if(!route.stalled){route.stalled=true;route.failed=true;route.retry=this.state.time+Math.min(3,stall-ROUTE_PROGRESS_RULES.stallSeconds);}
    } else u.stuckT = 0;
    return false;
  }

  /** A second person sent to a spot someone already stands on stops beside
   * them once the walk has stalled there, instead of pushing at the occupied
   * point forever. Only stalled walkers (no progress for the route-stall
   * time) next to a still body standing on the target count as arrived. */
  crowdedArrival(u: Unit) {
    if (u.stuckT < ROUTE_PROGRESS_RULES.stallSeconds) return false;
    const d = Math.hypot(u.tx - u.x, u.tz - u.z);
    if (d > 2 || d < 0.05) return false;
    const taken = this.state.units.some((o) => o !== u && o.hp > 0 && !o.boat && o.order !== "move" &&
      Math.hypot(o.vx ?? 0, o.vz ?? 0) < 0.3 &&
      Math.hypot(o.x - u.tx, o.z - u.tz) < o.r + u.r + 0.2 &&
      Math.hypot(o.x - u.x, o.z - u.z) < o.r + u.r + 0.6);
    if (!taken) return false;
    this.paths.delete(u.id);
    clearRouteProgress(u);
    u.stuckT = 0;
    return true;
  }

  separate(dt: number) {
    // Query nearby buckets instead of comparing every pair across the island.
    const us = this.state.units;
    // Paid carriers retain a hold order so the ordinary work board cannot
    // steal them. They still yield while travelling; actual makers stay put.
    const productionTravel=new Map((this.state.production?.projects||[])
      .filter(p=>p.actorId!==null&&['collecting','carrying','returning','unloading'].includes(p.phase))
      .map(p=>[p.actorId!,p]));
    const canYield=(u:Unit)=>u.order!=="hold"||
      productionTravel.get(u.id)?.id===u.productionProjectId&&productionTravel.get(u.id)?.team===u.team;
    const civilianWalker=(u:Unit)=>u.type==="worker"&&!u.militia&&!u.caravanArmed&&
      !u.prisoner&&!u.emergency&&!u.standingGuard&&!u.boat&&!u.hullRecovery&&
      u.haulage!=="canoe"&&u.order!=="attack"&&u.order!=="attackmove";
    const stander=(u:Unit)=>(u.type!=='worker'||!!u.militia)&&!u.prisoner&&u.gunId===undefined&&!u.wallStand&&!u.boat&&!u.haulage;
    const carriedLoad=(u:Unit)=>{
      const phase=productionTravel.get(u.id)?.phase;
      return u.carry>0||(u.waterWork?.liters??0)>0||phase==="carrying"||phase==="returning";
    };
    const sidestep=(u:Unit,x:number,z:number,step:number)=>{
      // Only turn into a lane with room for the body to keep yielding.
      if(!this.canStep(u,u.x+x*u.r,u.z+z*u.r))return;
      const nx=u.x+x*step,nz=u.z+z*step;
      if(this.canStep(u,nx,nz)){u.x=nx;u.z=nz;u.y=canoeHeight(this,u,nx,nz);}
    };
    let cell = 2;
    for (let i = 0; i < us.length; i++) { const r2 = us[i].r * 2; if (r2 > cell) cell = r2; if(us[i].motor!==undefined&&cell<ABREAST)cell=ABREAST; }
    // Numeric cell keys: template-string keys allocated ~10 strings per unit per tick.
    const cellKey = (x: number, z: number) => (x + 1048576) * 2097152 + (z + 1048576);
    const buckets = new Map<number, number[]>();
    for (let i = 0; i < us.length; i++) {
      const u = us[i];
      if (u.hp <= 0||u.ride||u.boat?.phase==='aboard'||u.wallStand&&(onTop(u)||u.wallStand.climb!==undefined||u.wallStand.down!==undefined||u.wallStand.rise!==undefined)) continue;
      const key = cellKey(Math.floor(u.x / cell), Math.floor(u.z / cell));
      const bucket = buckets.get(key) || [];
      bucket.push(i);
      buckets.set(key, bucket);
    }
    // What a crowd may shift one body in this moment: jostling, never a leap. Without it every neighbour's push adds up and men twitch to and fro.
    const stood=new Float64Array(us.length*2);for(let i=0;i<us.length;i++){stood[i*2]=us[i].x;stood[i*2+1]=us[i].z;}
    for (let i = 0; i < us.length; i++) {
      const a = us[i];
      if (a.hp <= 0||a.ride||a.boat?.phase==='aboard'||a.wallStand&&(onTop(a)||a.wallStand.climb!==undefined||a.wallStand.down!==undefined||a.wallStand.rise!==undefined)) continue;
      const cx = Math.floor(a.x / cell),
        cz = Math.floor(a.z / cell);
      for (let z = cz - 1; z <= cz + 1; z++)
        for (let x = cx - 1; x <= cx + 1; x++) {
          for (const j of buckets.get(cellKey(x, z)) || EMPTY_BUCKET) {
            if (j <= i) continue;
            const b = us[j];
            const dx = a.x - b.x,
              dz = a.z - b.z;
            const min = a.motor!==undefined&&b.motor!==undefined&&underWay(a)&&underWay(b)?ABREAST:a.r + b.r,
              d2 = dx * dx + dz * dz;
            if (d2 >= min * min) continue;
            const d = Math.sqrt(d2);
            // Coincident spawns need a deterministic direction, too.
            const nx = d > 0.0001 ? dx / d : 1;
            const nz = d > 0.0001 ? dz / d : 0;
            const push = (min - d) * 0.5 * Math.min(1, dt * 8);
            // A walker meeting a held body head-on was pushed straight back
            // along its own line forever (dock repair carrier stuck behind a
            // standing resident). Slide the yielding walker sideways around it.
            let ya=canYield(a),yb=canYield(b);
            // Two soldiers who both stand still step apart when one stands inside the other; at arm's length they keep their places.
            if(!ya&&!yb&&d<min*.66&&stander(a)&&stander(b))ya=yb=true;
            if(ya!==yb){const m=ya?a:b,s=ya?1:-1,px=nx*s,pz=nz*s,v=Math.hypot(m.vx||0,m.vz||0);
              if(v>.05&&(m.vx*px+m.vz*pz)/v<-.3){const cross=(m.vx*pz-m.vz*px)/v,side=cross>=0?1:-1,tx=-pz*side,tz=px*side,slide=Math.max(push,(min-d)*.5)*1.5;
                if(this.canStep(m,m.x+tx*slide,m.z+tz*slide)){m.x+=tx*slide;m.z+=tz*slide;m.y=canoeHeight(this,m,m.x,m.z);}}}
            let pushA=push,pushB=push;
            if(ya&&yb&&a.team===b.team&&a.vx*b.vx+a.vz*b.vz<0){
              const towardA=-(a.vx*nx+a.vz*nz),towardB=b.vx*nx+b.vz*nz;
              if(towardA>.05&&towardB>.05&&push>=Math.min(towardA,towardB)*dt*.9&&civilianWalker(a)&&civilianWalker(b)){
                const loadedA=carriedLoad(a),loadedB=carriedLoad(b),side=Math.min(push,Math.min(a.r,b.r)*.5);
                if(!loadedA||loadedB)sidestep(a,-nz,nx,side);
                if(!loadedB||loadedA)sidestep(b,nz,-nx,side);
                // On single-file ground the ordinary push can erase both
                // forward steps indefinitely. Leave each walker forward motion.
                pushA=Math.min(push,towardA*dt*.4);
                pushB=Math.min(push,towardB*dt*.4);
              }
            }
            // Someone quicker comes up behind someone slow: they go round, and the slow one is not shoved along.
            else if(ya&&yb&&a.vx*b.vx+a.vz*b.vz>0){
              const va=Math.hypot(a.vx,a.vz),vb=Math.hypot(b.vx,b.vz),rear=va>vb?a:b,lead=rear===a?b:a,v=Math.max(va,vb),lx=lead.x-rear.x,lz=lead.z-rear.z;
              if(!rear.haulage&&!rear.boat&&v>Math.min(va,vb)*1.08&&(rear.vx*lx+rear.vz*lz)>.5*v*Math.hypot(lx,lz)){const side=rear.vx*lz-rear.vz*lx>=0?-1:1,slip=Math.min(.12,v*dt*.6);sidestep(rear,-rear.vz/v*side,rear.vx/v*side,slip);if(rear===a)pushB=0;else pushA=0;}
            }
            if (ya && this.canStep(a, a.x + nx * pushA, a.z + nz * pushA)) {
              a.x += nx * pushA;
              a.z += nz * pushA;
              a.y = canoeHeight(this,a,a.x,a.z);
            }
            if (yb && this.canStep(b, b.x - nx * pushB, b.z - nz * pushB)) {
              b.x -= nx * pushB;
              b.z -= nz * pushB;
              b.y = canoeHeight(this,b,b.x,b.z);
            }
          }
        }
    }
    // Pushed on in one direction he slips through the press; thrown back where he just came from, he keeps his feet.
    const little=CROWD_SHIFT.sway*dt,much=CROWD_SHIFT.slip*dt;for(let i=0;i<us.length;i++){const u=us[i],ox=stood[i*2],oz=stood[i*2+1],dx=u.x-ox,dz=u.z-oz,d=Math.hypot(dx,dz);if(d<1e-6)continue;
      const was=shifted.get(u),back=!!was&&was.x*dx+was.z*dz<0,most=back?little:much;if(was){was.x=was.x*.7+dx;was.z=was.z*.7+dz;}else shifted.set(u,{x:dx,z:dz});
      if(d<=most)continue;const x=ox+dx/d*most,z=oz+dz/d*most;if(this.canStep(u,x,z)){u.x=x;u.z=z;u.y=canoeHeight(this,u,x,z);}}
    partLongBodies(this,us,dt);
  }

  sendSocietyPeace(team:number,partner:number){return dispatchSocietyPeace(this,team,partner);}
  dispatchSocietyRaid(team:number,partner:number){return dispatchPairRaid(this,team,reserveSeconds(this,team),partner);}
  resumeSocietyJourney(id:number){return resumeSocietyMission(this,id);}
  capturePerson(id:number){return captureTarget(this,id);}
  secureVillage(id:number){return secureVillage(this,id);}
  occupationStatus(id:number){return occupationStatus(this,id);}
  integrateVillage(id:number){return integrateOccupiedVillage(this,id);}
  withdrawVillage(id:number){return withdrawOccupation(this,id);}
  releasePrisoner(id:number){return releasePrisoner(this,id);}
  guardPrisoner(id:number,guardId?:number){return assignPrisonerGuard(this,id,guardId);}
  supplyPrisoner(id:number){
    const target=this.state.units.find(u=>u.id===id&&u.prisoner);if(!target)return {accepted:false,reason:'Choose a person in custody'};
    const carriers=this.state.units.filter(u=>u.hp>0&&u.team===target.team&&Math.hypot(u.x-target.x,u.z-target.z)<=3&&(u.carryType==='food'&&u.carry>0||(u.waterWork?.liters||0)>0)).sort((a,b)=>Number(b.selected)-Number(a.selected));
    for(const carrier of carriers)if(provisionPrisoner(this,id,carrier.id))return {accepted:true,reason:'Nearby carried food or water handed to the prisoner'};
    return {accepted:false,reason:'Bring a carrier with food or water within 3 metres of the prisoner'};
  }

  proposePeace(team:number, term:PeaceTerm="whitePeace") {
    const rival=this.tribe(team);
    if(!rival||team===0||team===3||!knownSettlement(this,team)) return false;
    return this.sendDelegation(team,"peace",undefined,term);
  }

  resolvePeaceTerm(team:number, term:PeaceTerm) {
    return settlePeace(this,team,term);
  }

  sendDelegation(team:number,kind:"trade"|"peace"|"gift"|"compact",carrier?:Unit,term:PeaceTerm="whitePeace") {return sendDelegation(this,team,kind,carrier,term);}

  workerAI(u: Unit, dt: number) {
    clearInvalidTownResourceDelivery(this,u);
    if(hullLossRecoveryAI(this,u,dt))return;
    if(prisonerAI(this,u,dt))return;
    if(societyMissionAI(this,u,dt))return;
    if(riverboatAI(this,u,dt))return;
    if(coastalTradeAI(this,u,dt))return;
    if(u.order!=="trade"){u.procurement=undefined;u.customOffer=undefined;}
    // The horn overrides every mission, including foreign visits and settlement journeys.
    if(u.recalled) {
      if(u.enslavedFrom!==undefined&&waitForTradeEscort(this,u))return;
      // Any friendly supply entrance can take back the militia kit. Keep the
      // assigned hall first for actual recalls, repatriation and deliveries.
      // During the working phase the paid batch is at its workplace. Its
      // maker can deposit a weapon locally without redirecting a shipment.
      const kitOnly=u.demobilizing&&u.militia&&!u.repatriating&&!u.expedition&&!u.townResourceDelivery&&
        !u.carry&&!u.waterWork?.liters&&u.methodRecordCargoId===undefined&&
        (u.productionProjectId===undefined||this.state.production?.projects.some(p=>
          p.id===u.productionProjectId&&p.actorId===u.id&&p.team===u.team&&p.phase==='working'))&&
        !u.tradeCargoPending&&!u.housingCargo&&!u.packJourneySupplies&&!u.weaponCargo&&
        u.armorCargoId===undefined&&u.farmToolCargoId===undefined&&
        !Object.values(u.itemCargo??{}).some(n=>n>0);
      const homes=supplyDrops(this,u.team).sort((a,b)=>{
        if(!kitOnly){
          const priority=Number(b.kind==='building'&&b.id===u.homeHall)-Number(a.kind==='building'&&a.id===u.homeHall);
          if(priority)return priority;
        }
        return Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z);
      });
      let home:SupplyDrop|undefined,spot:{x:number;z:number}|null=null;
      for(const h of homes){const p=supplyApproach(this,u,h);if(p){home=h;spot=p;break;}}
      if(!home||!spot){
        // Water has an established fallback at reachable owned buildings.
        // Unload it before asking the barracks to take back the borrowed kit.
        if(u.demobilizing&&u.militia&&(u.waterWork?.liters??0)>0){
          const water=waterDropFor(this,u);
          if(water){
            u.tx=water.spot.x;u.tz=water.spot.z;
            if(!supplyReached(this,u,water.drop,water.spot))this.steer(u,dt);
            else if(deliverWaterCargo(this,u)>0)this.workBoard.waterWorkChanged();
            u.workReason="Standing down — bringing water to a reachable cache";
            return;
          }
        }
        if(u.demobilizing&&approachFallbackBarracks(this,u,dt))return;
        // Connectivity cannot find an entrance while the resident occupies a
        // newly blocked coarse cell. Let steering physically leave that cell;
        // otherwise the recall branch prevents its own navigation recovery.
        if(homes.length&&!this.walkable(u.x,u.z)&&u.haulage!=="canoe"){
          u.tx=homes[0].x;u.tz=homes[0].z;this.steer(u,dt);
        }
        u.workReason="Recall: no reachable hearth or store — a crossing or clear route is needed";return;
      }
      u.tx=spot.x;u.tz=spot.z;
      if(!supplyReached(this,u,home,spot)){this.steer(u,dt);return;}
      deliverWaterCargo(this,u);
      if(u.methodRecordCargoId!==undefined&&u.productionProjectId===undefined&&!depositMethodRecord(this,u))return;
      if(!deliverProductionCargo(this,u))return;
      if(u.carryType&&u.carry>0){if(!deliverSamples(this,u))return;recordCargoDelivery(this,u,home);noteLoot(this,u);if(u.carryType==="food")receiveCarriedFood(this,u.team,u,home);else this.tribe(u.team)[u.carryType]+=u.carry;recordHaulDelivery(this,u);u.carry=0;u.carryType=null;u.carryFood=undefined;}
      if(u.expedition){returnPackJourneyCare(this,u);returnExpeditionProvisions(this,u);}
      finishRepatriation(this,u);
      const joinWork=u.stationOnArrival===false;u.recalled=undefined;u.stationOnArrival=undefined;u.order=joinWork?"idle":"hold";u.workReason=joinWork?"Arrived home — joining village work":"Home after the recall horn — awaiting orders";
      return;
    }
    if(waterCollectionAI(this,u,dt))return;
    if(fireWarmingAI(this,u,dt))return;
    if(campSupportAI(this,u,dt))return;
    // New work waits for a carried water load to reach storage, just as ordinary
    // full-handed reassignment does. Explicit movement/hold orders still win.
    if(u.waterWork?.paused&&u.waterWork.liters>0&&['idle','gather','build','return'].includes(u.order)){
      const found=waterDropFor(this,u),drop=found?.drop,spot=found?.spot;
      u.order='return';
      if(!drop||!spot){u.workReason='Water cargo waiting for a reachable store';return;}
      u.tx=spot.x;u.tz=spot.z;
      if(!supplyReached(this,u,drop,spot)){this.steer(u,dt);u.workReason='Delivering carried water before the new assignment';return;}
      deliverWaterCargo(this,u);u.order='idle';this.workBoard.waterWorkChanged();return;
    }
    if(tributeJourneyAI(this,u,dt))return;
    if(directedConstruction(this,u,dt))return;
    if(foundingJourneyAI(this,u,dt))return;
    if(townRunAI(this,u,dt))return;
    if(scoutAI(this,u,dt))return;
    if(visitorAI(this,u,dt))return;
    if(delegationAI(this,u,dt))return;
    if(cropStudyAI(this,u,dt))return;
    if(tryWorkAI(this,u,dt))return;
    if(copperStudyAI(this,u,dt))return;
    if(plantingAI(this,u,dt))return;
    if(weaponWorkAI(this,u,dt))return;
    if(draftCartAI(this,u,dt))return;
    if(packPastureAI(this,u,dt))return;
    if(husbandryAI(this,u,dt))return;
    if(packTamingAI(this,u,dt))return;
    if(haulageWorkAI(this,u,dt))return;
    if(farmToolWorkAI(this,u,dt))return;
    if(buildingRepairAI(this,u,dt))return;
    if (isDependent(this, u)) {
      // A child travelling with the founders can walk, but cannot build.
      if(u.order==='move'&&u.homeHall!==undefined&&['Founding a new hearth','Moving to the assigned town'].includes(u.workReason??'')&&!this.steer(u,dt)&&!this.crowdedArrival(u))return;
      u.node = null;
      u.target = null;
      u.order = "idle";
      u.workReason = "Growing up — supported by the village";
      return;
    }
    if (u.drill != null) {
      this.drillAI(u, dt);
      return;
    }
    if (u.order === "hold") return;
    if (u.order === "trade") {
      this.tradeAI(u, dt);
      return;
    }
    if (u.order === "move") {
      const canSalvage=!isArmingWalk(this,u);
      if (canSalvage && this.lootMegaliths(u)) return;
      if (this.steer(u, dt) || this.crowdedArrival(u)) {
        if (canSalvage && this.lootMegaliths(u)) return;
        u.order = u.stationOnArrival ? "hold" : "idle";
        if (u.stationOnArrival) u.workReason = "At your destination — waiting for orders";
        // Keep a requested station distinct from an idle camp hold until the next command.
        u.recalled=undefined;
      } else if(u.stuckT>15&&!u.stationOnArrival&&u.team!==3) {
        // Nobody sent this person here: they were fleeing, stepping aside or walking home. With no way through they stop trying and find other work
        // (people who once ran from a boar used to stand facing a wall for years).
        u.order="idle";u.stuckT=0;u.recalled=undefined;u.workReason="No way through — finding other work";
      }
      return;
    }
    if (u.order === "attack" || u.order === "attackmove") {
      this.combatAI(u, dt);
      return;
    }
    if (u.order === "explore") {
      this.exploreAI(u, dt);
      return;
    }
    // Field work retries alternate rows before dropping the plot. The generic
    // timeout still handles crop carriers on their way back to a store.
    if (u.stuckT > 4 && u.node && !(u.order === "gather" && "type" in u.node && u.node.type === "farm")) {
      this.onRouteBlocked?.(u);
      u.blockedTask = u.node.id;
      u.retryWorkAt = this.state.time + 30;
      // Keep the source on returning field loads. Sheaves are carried as
      // items and would otherwise become idle while still holding the crop.
      const fieldLoad = "type" in u.node && u.node.type==="farm" && (u.carry>0 || (u.itemCargo?.grainSheaves??0)>0);
      if(!fieldLoad)u.node = null;
      u.order = fieldLoad||u.carry>0?"return":"idle";
      u.stuckT = 0;
      u.workReason = "Route blocked: something is in the way, finding another task (clear a gap or move a building)";
    }
    if (u.wildWorkId!==undefined&&wildCraftAI(this,u,dt))return;
    if (u.order === "idle") {
      this.workBoard.assignIdle(this, u);
      return;
    }
    if (u.order === "build") {
      this.buildAI(u, dt);
      return;
    }
    if (u.order === "gather") {
      if(workerHuntAI(this,u,dt))return;
      const node = u.node;
      if (u.carry > 0 && u.carryType && node && this.resKind(node) !== u.carryType) {
        u.order = "return";
        return;
      }
      if (!node || ("amount" in node && node.amount <= 0) || ("hp" in node && node.hp <= 0)) {
        u.order = u.carry>0||Object.values(u.itemCargo||{}).some(Boolean)?"return":"idle";
        u.node = null;
        if(u.order==="idle"){this.workBoard.reset();this.workBoard.assign(this,u);}
        return;
      }
      if((u.itemCargo?.grainSheaves||0)>0&&!("type" in node&&rawCerealField(node as Building))){u.order="return";return;}
      const foodKind="species" in node?"meat":"type" in node?(node.type==="farm"?node.crop?.kind||node.cropType||"grain":node.type==="snare"?"meat":node.type==="henhouse"?henLoad(this,node as Building)?.kind??"eggs":node.type==="vineyard"?"berries":"fish"):node.kind==="fish"?"fish":node.cropCandidate||"berries";
      if(u.carry>0&&u.carryType==="food"&&u.carryFood&&foodKind!==u.carryFood){u.order="return";return;}
      if (u.team === 0 && "species" in node && !this.visibleAt(node.x, node.z)) {
        u.order = "idle"; u.node = null; u.workReason = "Lost sight of the herd — explore to find it again"; return;
      }
      if (u.team !== 0 && "species" in node && Math.hypot(node.x-this.campOf(u.team).x,node.z-this.campOf(u.team).z)>75) {
        u.node=null;u.order=u.carry>0?"return":"idle";u.workReason="Herd beyond safe gathering range — returning to local work";return;
      }
      if("type" in node&&node.type==="farm"){fieldWorkStep(this,u,node as Building,dt*gatherSkillStep(this,u,"food",node,dt));return;}
      const atSurface=()=>"w" in node?this.buildingWorkReached(u,node):"kind" in node&&node.kind==="fish"?(u.haulage==="canoe"||this.height(u.x,u.z)>this.waterAt(u.x,u.z)+.12)&&Math.hypot(u.x-node.x,u.z-node.z)<=(u.haulage==="canoe"?2:7):Math.hypot(u.x-node.x,u.z-node.z)<=("species" in node?5:"kind" in node&&["tree","stone","copper","iron"].includes(node.kind)?3.2:1.22);
      if (!atSurface()) {
        let spot="w" in node&&this.solidBuilding(node)?this.interactionSpot(u,node):"kind" in node&&node.kind==="fish"?fishingBank(this,u,node):
          "kind" in node&&node.kind==="tree"?treeApproach(this,u,node,MAX_STEP_HEIGHT):
          "kind" in node&&["stone","copper","iron"].includes(node.kind)&&this.walkable(node.x,node.z)?{x:node.x,z:node.z}/* a level spot metres short of the ore is no workplace: climb to it */:this.nearestWalk(u,node.x,node.z);
        // Judged from where the walker stands the place can be metres short of a thing on other ground: judge it from the thing itself, as those who sent them did.
        if("kind" in node&&node.kind!=="fish"&&!u.haulage&&(!spot||Math.hypot(spot.x-node.x,spot.z-node.z)>(["tree","stone"].includes(node.kind)?3.2:1.22)))spot=clearingApproach(this,u,node as ResourceNode)??spot;
        if(!spot){u.blockedTask=node.id;u.retryWorkAt=this.state.time+60;u.node=null;u.order=u.carry>0?"return":"idle";u.workReason="Workplace unreachable — finding another task";return;}
        u.tx = spot.x;
        u.tz = spot.z;
        if (this.steer(u, dt) && !atSurface()) {
          u.blockedTask = node.id;shunNode(this,u.team,node.id,u.id,!("w" in node)&&!("species" in node)&&!this.walkable(node.x,node.z));
          u.retryWorkAt = this.state.time + 60;
          u.node = null;
          u.order = u.carry>0?"return":"idle";
          u.workReason = "Cannot reach the work surface: it is boxed in, finding another task (clear a gap beside it)";
        }
        return;
      }
      if ("type" in node && node.type === "warehouse") {
        preserveFood(this, u, node as Building, dt);
        return;
      }
      const t = this.resKind(node) || u.job || "food";
      const g = GATHER[t];
      const lode = lodeOf(node as ResourceNode); // ladder A: tin, brine spring or silver-lead node; carried home as an item, never as usable copper
      if(isCappedResource(t)&&!lode&&(u as {sitePreparationId?:number}).sitePreparationId===undefined&&!(t==="copper"&&copperOreEnabled(this,u.team))&&!(t==="iron"&&ironOreEnabled(this,u.team))&&resourceFull(this,u.team,t)){
        // Stores are full: the material stays at its source (except a reserved building site, which must be cleared so construction can start). A loaded worker still delivers; an empty one rests the task.
        if(u.carry>0&&u.carryType===t){u.order="return";return;}
        u.blockedTask=node.id;u.retryWorkAt=this.state.time+RESOURCE_CAP_RULES.retrySeconds;u.node=null;u.order="idle";u.workReason="Stores full of "+t+" — build a storehouse";return;
      }
      const winterForage =
        "kind" in node && node.kind === "forage" && calendar(this).phase === 3 ? 2.2 : 1;
      const winterFishing = calendar(this).phase === 3 && (("type" in node && node.type === "dock") || ("kind" in node && node.kind === "fish")) ? 1.65 : 1;
      const urgency = t === "food" && reserveSeconds(this, u.team) < 240 ? 1.25 : 1;
      const dockFishing = "type" in node && node.type === "dock" ? 0.8 : 1; // fishers on a dock work about a quarter faster
      const shoreFishing = "kind" in node && node.kind === "fish" ? 1.35 : 1; // a dock is worth building: fishing from the bank is slower
      const period = g.period * this.campBonus(u, t) * winterForage * winterFishing * shoreFishing * dockFishing * subsistenceLaborMultiplier(this,t,u.x,u.z) * miningTimeFactor(t,node as never) * (t==="iron"||t==="copper"?pitPace(this,node as ResourceNode):1) / (facePace(this,node,u.team) * GATHER_WORK_RATE * urgency * gatherToolStep(this,u,t,node as never,dt) * pregnancyGatherRate(this,u) * gatherSkillStep(this,u,t,node as never,dt) * (t==="food"?1:1+edge(this,u.team,'mines')));
      u.gatherT += dt;
      commandUsefulWork(this,u,dt);
      u.stride += dt * 9;
      u.facing = Math.atan2(node.x - u.x, node.z - u.z);
      if (u.gatherT >= period) {
        u.gatherT -= period;
        if("type" in node&&node.type==="dock"){catchDockFish(this,u,node);return;}
        if("type" in node&&node.type==="henhouse"){collectHens(this,u,node as Building);return;}
        if("type" in node&&node.type==="snare"){collectSnare(this,u,node as Building);return;}
        if("type" in node&&node.type==="vineyard"){pickVineyard(this,u,node as Building);return;}
        if("type" in node&&node.type==="quarry"){digStone(this,u,node);return;}
        if("kind" in node&&node.kind==="tree"&&t==="wood"){
          // a standing tree gives no wood: it must be knocked over first, then cut up and carried back
          if(node.felledAt===undefined){node.fellStrokes=(node.fellStrokes||0)+1;u.workReason="Felling the tree";if(u.team===0&&Math.random()<.6)this.onSfx("chop");if(node.fellStrokes>=4)node.felledAt=this.state.time;return;}
          u.workReason="Cutting up the fallen tree";
        }
        const rich = "rich" in node ? ((node as ResourceNode).rich ?? 1) : 1;
        let gained = 1;
        if (rich < 0.7) {
          gained = Math.random() < 0.42 ? 0 : 1;
        } else if (rich > 1.2) {
          gained = Math.random() < 0.28 ? 2 : 1;
        } else {
          const roll = Math.random();
          if (roll < 0.1) gained = 0;
          else if (roll > 0.93) gained = 2;
        }
        if("kind" in node&&node.kind==="fish"&&gained>0&&Math.random()<workToolExtraCatch(u))gained++;
        if("kind" in node&&node.kind==="fish")gained=Math.min(gained,Math.floor(node.amount));
        if("kind" in node&&(node.kind==="stone"||node.kind==="copper"&&copperOreEnabled(this,u.team)||node.kind==="iron"&&ironOreEnabled(this,u.team)))gained=Math.min(gained,node.amount);
        if(lode)gained=Math.min(gained,Math.max(0,(node as ResourceNode).amount),Math.max(0,LADDER_A_RULES.oreCarry-Object.values(u.itemCargo||{}).reduce((n,v)=>n+(v||0),0)));
        if(!lode&&t==="copper"&&copperOreEnabled(this,u.team))gained=Math.min(gained,Math.max(0,Math.min(40,carryingCapacity(u,"copper"))-Object.values(u.itemCargo||{}).reduce((n,v)=>n+(v||0),0)));
        if(t==="iron"&&ironOreEnabled(this,u.team))gained=Math.min(gained,Math.max(0,Math.min(IRON.oreCarryUnits,carryingCapacity(u,"iron"))-Object.values(u.itemCargo||{}).reduce((n,v)=>n+(v||0),0)));
        const seasonalForage="kind" in node&&node.kind==="forage"&&wildPlantsEnabled(this);
        if(seasonalForage)gained=harvestWildPlant(this,node as ResourceNode,gained);
        if (gained <= 0) {
          if (u.team === 0) this.addFloater(u.x, u.y + 1.8, u.z, "thin", "#b8a888");
        } else {
          if(lode){u.itemCargo??={};const item=LODE_ITEM[lode];u.itemCargo[item]=(u.itemCargo[item]||0)+gained;}else if(t==="copper"&&copperOreEnabled(this,u.team)){u.itemCargo??={};u.itemCargo.copperOre=(u.itemCargo.copperOre||0)+gained;}else if(t==="iron"&&ironOreEnabled(this,u.team)){u.itemCargo??={};u.itemCargo.ironOre=(u.itemCargo.ironOre||0)+gained;}else{
            u.carry += gained;u.carryType = t;
            this.observeGatheredLoad?.(u,t,gained,node.id);
          }
          u.carryFood=t==="food"?("type" in node&&node.type==="dock"||"kind" in node&&node.kind==="fish"?"fish":"berries"):undefined;
          if("kind" in node&&node.kind==="forage"){
            if(node.cropCandidate)u.carryFood=node.cropCandidate;
            collectSamples(u,node,gained);
            if(this.state.foragers){notePicked(this,u.team,gained,!!node.cropCandidate);tendWhilePicking(this,u.team,node as ResourceNode,gained);}
          }
          if (u.team === 0) {
            if (gained > 1) this.addFloater(u.x, u.y + 1.8, u.z, "+" + gained, "#efe4b0");
            if (Math.random() < 0.35)
              this.onSfx("kind" in node && node.kind === "fish" ? "fish" : t === "wood" || t === "stone" || t === "copper" || t === "iron" ? "chop" : "rustle");
          }
        }
        if ("amount" in node && !seasonalForage) {
          if(node.kind==='fish')consumeFishStock(node,gained);else node.amount-=lode||node.kind==='stone'||node.kind==='copper'&&copperOreEnabled(this,u.team)||node.kind==='iron'&&ironOreEnabled(this,u.team)?gained:1;
          if(node.kind==="forage")applyForagePressure(node);
          if (node.amount <= 0) {
            node.amount = 0;
            if (node.kind === "tree") {this.chopMarks.delete(node.id);delete node.felledAt;delete node.fellStrokes;}
            if(node.kind!=="fish")node.regenT =
              node.kind === "tree"
                ? 600 + Math.random() * 600
                : node.kind === "forage"
                  ? 240 + (node.pressure||0)*900 + Math.random() * 120
                  : 190 + Math.random() * 80;
            this.addBurst(
              node.x,
              u.y + 1,
              node.z,
              t === "wood" ? "#3a5a28" : node.kind === "fish" ? "#7ec8d4" : "#888",
              6,
            );
          }
        }
        if (u.carry >= carryingCapacity(u,t) || lode&&Object.values(u.itemCargo||{}).reduce((n,v)=>n+(v||0),0)>=LADDER_A_RULES.oreCarry || (u.itemCargo?.copperOre||0)>0&&Object.values(u.itemCargo||{}).reduce((n,v)=>n+(v||0),0)>=Math.min(40,carryingCapacity(u,"copper")) || (u.itemCargo?.ironOre||0)>0&&Object.values(u.itemCargo||{}).reduce((n,v)=>n+(v||0),0)>=Math.min(IRON.oreCarryUnits,carryingCapacity(u,"iron")) || (t === "food" && u.carry >= 8 && reserveSeconds(this,u.team) < 90) || ("amount" in node && node.amount <= 0)) {
          const drop = this.nearestDrop(u.x, u.z, u.team);
          if (drop) {
            u.order = "return";
            u.tx = drop.x;
            u.tz = drop.z;
          } else u.order = "idle";
        }
        if(this.state.settlements?.journeys?.length&&u.team===0&&u.carry>0)dispatchHarvest(this,u);
      }
      return;
    }
    if (u.order === "return") {
      const threshing = availableThreshingFloor(this,u);
      if (threshing) {
        const {floor,spot}=threshing;
        u.tx=spot.x;u.tz=spot.z;
        u.workReason="Carrying harvested sheaves directly to the threshing floor";
        if(!this.buildingWorkReached(u,floor)){this.steer(u,dt);return;}
        if(deliverProductionCargo(this,u,floor)){
          u.node=null;u.order="idle";
          if(startFloorCereal(this,floor,u,false,true))return;
          this.workBoard.assign(this,u);
          return;
        }
      }
      const shipment=townResourceDestination(this,u);
      const candidates=shipment?[]:supplyDrops(this,u.team)
        .sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z));
      let drop:SupplyDrop|undefined=shipment?.drop,spot:{x:number;z:number}|null=shipment?.spot??null;
      if(!shipment)for(const b of candidates){const p=supplyApproach(this,u,b);if(p){drop=b;spot=p;break;}}
      else u.workReason='Carrying actual '+u.carryType+' to another hall for construction';
      if(!drop||!spot){
        if(candidates.length&&!this.walkable(u.x,u.z)){u.tx=candidates[0].x;u.tz=candidates[0].z;this.steer(u,dt);u.workReason="Finding a way off blocked ground with supplies";}
        else {u.stuckT+=dt;u.workReason="No reachable store: carrying supplies. Clear a path to a storehouse or build one nearby";}
        return;
      }
      u.tx=spot.x;u.tz=spot.z;
      if(u.node&&"type" in u.node&&u.node.type==="farm")u.workReason="Carrying the harvest home";
      // Deliver along the reachable store frontage, not one exact shared point.
      // Otherwise congestion can hold a row of carriers next to the entrance.
      const dx=Math.abs(u.x-drop.x)-((drop.kind==='camp'?0:drop.w*.4)+u.r),dz=Math.abs(u.z-drop.z)-((drop.kind==='camp'?0:drop.d*.4)+u.r);
      const frontage=drop.kind!=='camp'&&(dx>=0||dz>=0)&&Math.hypot(Math.max(0,dx),Math.max(0,dz))<=1.8;
      if(shipment?!supplyReached(this,u,drop,spot):!frontage&&Math.hypot(u.x-spot.x,u.z-spot.z)>1){this.steer(u,dt);return;}
      const reviewFood=isCerealPickup(u)||(u.itemCargo?.grainSheaves||0)>0||u.team===0&&(!!u.rawHuntMeat||['grain','fish','berries'].includes(u.carryFood||'')||(!u.carry&&!u.itemCargo));
      if(u.packJourneySupplies&&!returnPackJourneyCare(this,u)){this.steer(u,dt);u.workReason='Bringing animal supplies to the actual cache frontage';return;}
      const goldSource=u.node&&"kind" in u.node&&(u.node.kind==="gold"||u.node.kind==="flint")?u.node as ResourceNode:undefined;
      keepAtTown(this,u,drop);
      if(!deliverProductionCargo(this,u))return;
      let resourceHome:Building|undefined;
      if (u.carry > 0 && u.carryType) {
        const tr = this.tribe(u.team);
        if(!deliverSamples(this,u))return;
        recordCaravanDelivery(this,u);
        recordCargoDelivery(this,u,drop);
        if(u.carryType==="food")receiveCarriedFood(this,u.team,u,drop);else tr[u.carryType] += u.carry;
        if(drop.kind!=='camp')resourceHome=receiveTownResource(this,u,drop);else delete u.townResourceDelivery;
        if (u.team === 0) this.addFloater(drop.x, drop.y + 3, drop.z, "+" + u.carry, "#efe4b0");
        if (u.team === 0) this.onSfx("drop");
        recordHaulDelivery(this,u);noteLoot(this,u);
        u.carry = 0;
        u.carryType = null;
        u.carryFood = undefined;
      } else recordCaravanDelivery(this,u);
      const previousField=u.node&&"type" in u.node&&u.node.type==="farm"?u.node as Building:undefined;
      u.tradeTeam = 0;
      u.node = null;
      u.order = "idle";
      if(resourceHome){const home=supplyApproach(this,u,resourceHome);if(home){u.order='move';u.stationOnArrival=false;u.tx=home.x;u.tz=home.z;u.workReason='Returning to the source town after material delivery';this.invalidateRoute(u);return;}}
      if(this.state.settlements?.journeys?.length&&returnHallCarrier(this,u,drop))return;
      if(previousField&&u.job==='food'&&u.profession==='farming'&&this.finished(previousField)&&previousField.hp>0&&farmAvailable(this,previousField)&&calendar(this).phase===2&&!urgentFoodResponse(this)&&this.interactionSpot(u,previousField)){
        u.node=previousField;u.order='gather';u.job='food';u.workReason='Returning to the same harvest field';this.invalidateRoute(u);return;
      }
      if(goldSource){u.jobLock=false;u.job=null;u.workReason=goldSource.kind==="gold"?"Gold delivered to stores":"Flint delivered to stores";return;}
      if(reviewFood&&reviewAutomaticFoodProcessing(this,u.team,u.id))return;
      if(u.type==="worker"||u.militia&&u.huntOnly)this.workBoard.assign(this, u);
      else {u.order="hold";u.target=null;u.pillage=-1;u.workReason="Loot delivered — awaiting orders";}
    }
  }

  tradeAI(u: Unit, dt: number) {
    if(tradeLoadingAI(this,u,dt))return;
    const home=u.packJourneySupplies?this.nearestDrop(u.x,u.z,u.team):null;
    if(home&&packJourneyReturnBudgetLow(this,u,Math.hypot(home.x-u.x,home.z-u.z)*PACK_TRADE_TRAVEL_RULES.pathMargin/Math.max(PACK_TRADE_TRAVEL_RULES.minimumPace,this.travelSpeed(u)))){
      releaseTradeReservation(this,u);u.trade=null;u.procurement=undefined;u.customOffer=undefined;u.order='return';u.workReason='Returning with the shipment before animal feed or water runs out';return;
    }
    const deal = u.trade;
    if (!deal) {
      u.order = "idle";
      return;
    }
    if (u.carry !== deal.giveAmt || u.carryType !== deal.give) {
      releaseTradeReservation(this,u); u.trade = null; u.tradeTeam = 0; u.order = "return";
      this.banner("The shipment was damaged or stolen. The carrier is returning with what remains.", 4);
      return;
    }
    const rival = (u.tradeTeam ? this.tribe(u.tradeTeam) : null) || this.pickTradeRival();
    const local = rival ? localSettlementHall(this,u,rival.id) : undefined;
    const hall = rival ? (local || settlementJourneySite(this,u,rival.id)) : undefined;
    if (!rival || !hall || rival.hostile&&(!!local||knownDiplomaticRelation(this,rival.id).hostile===true)) {
      releaseTradeReservation(this,u); u.trade = null;
      u.tradeTeam = 0;
      u.order = "return";
      this.banner(rival?.hostile ? "Trade called off" : "The traders turn back", 1.6);
      return;
    }
    const entrance=this.interactionSpot(u,hall);
    if(!entrance){releaseTradeReservation(this,u);u.trade=null;u.order="return";u.workReason="No reachable meeting place — bringing the offer home";return;}
    u.tx=entrance.x;u.tz=entrance.z;
    if (!this.buildingWorkReached(u,hall)) {
      this.steer(u, dt);
      return;
    }
    if(!local){releaseTradeReservation(this,u);u.trade=null;u.tradeTeam=0;u.order="return";u.workReason="Last known trading site is empty — bringing the offer home";return;}
    recordTradeMeeting(this,rival.id,u);
    // Old unescrowed journeys also carry proposals. A held legacy escrow is
    // already a paid guarantee and must retain its original collection terms.
    if(!hasTradeReservation(u)&&!u.procurement&&!u.customOffer)u.procurement={minimum:deal.getAmt};
    if(u.procurement||u.customOffer){
      const local=quoteShipment(this,rival.id,deal.give,deal.get,deal.giveAmt,u).deal;
      if(local&&local.giveAmt<deal.giveAmt){
        u.procurement=undefined;u.customOffer=undefined;releaseTradeReservation(this,u);u.trade=null;u.order="return";
        u.workReason="Smaller fixed shipment available — bringing the full budget home";
        this.banner(`They offer ${local.getAmt} ${local.get} for ${local.giveAmt} ${local.give}. Your full budget returns; use the meeting report to send that smaller shipment.`,6);
        return;
      }
    }
    if(u.procurement) {
      const minimum=u.procurement.minimum;
      const quote=quoteShipment(this,rival.id,deal.give,deal.get,deal.giveAmt,u);
      u.procurement=undefined;
      if(!quote.deal||quote.deal.getAmt<minimum){
        releaseTradeReservation(this,u);u.trade=null;u.order="return";
        u.workReason="Local terms below your minimum — returning the budget";
        this.banner((quote.deal?`They offered ${quote.deal.getAmt} ${deal.get}, below your minimum of ${minimum}.`:quote.reason)+" Your budget is coming home.",5);
        return;
      }
      deal.getAmt=quote.deal.getAmt;
    }
    if(u.customOffer) {
      const quote=quoteShipment(this,rival.id,deal.give,deal.get,deal.giveAmt,u);
      u.customOffer=undefined;
      if(!quote.deal){releaseTradeReservation(this,u);u.trade=null;u.order="return";this.banner(quote.reason+" Your trader is bringing the offer home.",5);return;}
      if(quote.deal.getAmt<deal.getAmt) {
        deal.getAmt=quote.deal.getAmt;
        this.banner("They countered with a smaller shipment; your trader accepted the local terms.",5);
      }
    }
    const reserved=hasTradeReservation(u);
    const issue = reserved ? null : shipmentIssue(this, rival.id, deal);
    if (issue) {
      releaseTradeReservation(this,u); u.trade = null;
      u.order = "return";
      this.banner(issue + " The carrier is bringing supplies home.", 4);
      return;
    }
    const foodLots=deal.get==='food'?(reserved?u.tradeReservation?.foodLots:planFoodWithdrawal(this,rival.id,deal.getAmt)):undefined;
    if(deal.get==='food'&&!reserved&&(!foodLots||!commitFoodWithdrawal(this,rival.id,foodLots))){releaseTradeReservation(this,u);u.trade=null;u.order='return';u.workReason='Actual food lots changed — bringing the original payment home';return;}
    if(!reserved&&deal.get!=='food')rival[deal.get] -= deal.getAmt;
    u.tradeReservation=undefined;
    if(deal.give==='food')receiveCarriedFood(this,rival.id,u);else rival[deal.give] += deal.giveAmt;
    u.carry = deal.getAmt; // Every returned unit was deducted from the seller.
    u.carryType = deal.get;
    u.carryFood = deal.get==="food"?"provisions":undefined;
    delete u.carryFoodLots;
    if(foodLots)setCarriedFood(u,foodLots);
    u.workReason = "Bringing traded goods home";
    rival.trust = Math.min(1, (rival.trust || 0) + 0.15);
    rival.tension = Math.max(0, rival.tension - 0.12);
    this.addFloater(u.x, u.y + 2.4, u.z, "+" + deal.getAmt, "#efe4b0");
    this.banner("Traded with " + rival.name, 1.8);
    releaseTradeReservation(this,u); u.trade = null;
    // Keep the destination marker until payment reaches storage, for courier travel pace.
    const drop = this.nearestDrop(u.x, u.z, 0);
    if (drop) {
      u.order = "return";
      u.tx = drop.x;
      u.tz = drop.z;
    } else u.order = "idle";
    this.onSfx("place");
  }

  acquireTarget(u: Unit, radius: number, ignoredTarget?:number) {
    let best: Unit | Building | null = null;
    let bd = radius * radius;
    // Among those who may be struck, pick by nearness, weapon and who is already on them.
    const found:{unit:Unit;d:number}[]=[],pick=fighter(u);
    for (const o of othersThan(this,u.team)) {
      // Cheap range/liveness rejects first: nearly every unit is out of range, and the predicates below are pure.
      const d = (o.x - u.x) ** 2 + (o.z - u.z) ** 2;
      if (!(d < bd) || o.hp <= 0 || o.team === u.team || o.id===ignoredTarget) continue;
      {const k=noticeShare(o);if(k<1&&d>(radius*k)**2)continue;} // someone who goes crouched is noticed late
      if (
        (o.envoy?.kind === "peace" && o.envoy.team === u.team) || contactYieldingTo(this,o,u.team) || isSocietyPeaceMessengerFor(this,o,u.team) || !missionMayTargetCivilian(this,u,o) || peacefulTraderFor(this,o,u.team) ||
        o.shelterId ||
        !this.isFoe(u.team, o.team) ||
        (u.team === 0 && !this.visibleAt(o.x, o.z))
      )
        continue;
      if(tooFarToChase(this,u,o)||outOfHand(u,o))continue;
      const stopped=!!u.firearm&&!u.bowAside&&d>4&&!!shotStopped(this,u,o);
      if(pick)found.push({unit:o,d:Math.sqrt(d)+(stopped?u.range:0)});
      else if(stopped)continue;
      else { bd = d; best = o; }
    }
    if(found.length)best=found.length===1?found[0].unit:bestTarget(this,u,found);
    if (!best && (u.team !== 0 || u.order === "attack" || u.order === "attackmove")) {
      for (const b of this.state.buildings) {
        const d = (b.x - u.x) ** 2 + (b.z - u.z) ** 2;
        if (!(d < bd)||b.id===ignoredTarget) continue;
        if (
          b.hp <= 0 || b.plannedCost || earthwork(b) || !missionMayTargetBuilding(this,u,b) ||
          b.team === u.team || raidWarAblaze(this,b) || leaveToFire(this,u,b) ||
          !this.isFoe(u.team, b.team) ||
          (u.team === 0 && !this.visibleAt(b.x, b.z))
        )
          continue;
        if (d < bd) {
          bd = d;
          best = b;
        }
      }
    }
    return best;
  }

  attackDistance(u:Unit,t:Unit|Building){
    if(t.kind==="unit"){const d=Math.hypot(u.x-t.x,u.z-t.z);return u.firearm&&!u.bowAside&&d<=u.range+2&&d>2&&shotStopped(this,u,t)?u.range+3:d;} // no ball goes through a wall
    return Math.hypot(Math.max(0,Math.abs(u.x-t.x)-t.w*.4),Math.max(0,Math.abs(u.z-t.z)-t.d*.4));
  }

  /** `sure`: the aim was already judged (arms/gunfire.ts). */
  dealDamage(attacker: Unit | Building, target: Unit | Building, sure=false) {
    if(!target||target.hp<=0||target.team===attacker.team)return;
    if(attacker.kind==='unit'&&!(target.kind==='building'?missionMayTargetBuilding(this,attacker,target):missionMayTargetCivilian(this,attacker,target)))return;
    // A ball that goes wide is still fired: the eye is trained, nobody is hurt. A cannon is laid on the whole crowd.
    if(!sure&&attacker.kind==='unit'&&attacker.range>=8){learnArms(this,attacker,armsSkillOf(attacker),ARMS_RULES.arrow);if(unitCombatRole(attacker)!=='artillery'&&strayPoint(this,attacker,target))return;}
    const skill=attacker.kind==="unit"?combatPractice(attacker)*armsBlow(attacker):1;
    const dmg = ("dmg" in attacker ? attacker.dmg * predisposition(attacker).fighting * predisposition(attacker).strength * skill * makeBlow(this,attacker,target) : 8) * this.dmgMul(attacker.team,attacker.x,attacker.z);
    // Without a weapon, the tool in the hand decides the blow, and pays for it.
    const tool=attacker.kind==='unit'&&attacker.type==='worker'?toolBlow(this,attacker):1;if(tool!==1)wearToolArm(this,attacker as Unit,wearFarmTool);
    if(attacker.kind==="unit"){attacker.combatXP=Math.min(150,(attacker.combatXP||0)+.2);if(attacker.range<8)learnArms(this,attacker,armsSkillOf(attacker),ARMS_RULES.blow);if(attacker.type==='cavalry')recordPractice(this,attacker,'riding',ARMS_RULES.ride);}
    if(attacker.kind==='unit'&&target.kind==='building')heapBrush(this,attacker,target);
    const matchup=combatMatchup(this,attacker,target);noteMatchup(this,matchup,attacker.kind==='unit'?attacker.team:undefined);
    // A cannon ball does not stop at one man.
    if(attacker.kind==='unit'&&target.kind==='unit')for(const by of cannonSplash(this,attacker,target))
      this.applyCombatDamage(attacker.team,by,dmg*matchup.multiplier*BATTLE_RULES.splashShare,attacker.id,attacker.conflictIntent);
    const sent=attacker.kind==='unit'&&target.kind==='building'?townBlow(this,attacker,target):undefined; // what the party was sent to do decides about torches
    const torch=sent!==undefined?sent:attacker.kind==='unit'&&target.kind==='building'&&this.state.raidWar===1?raidWarStrike(this,attacker,target):1; // RAIDWAR: a torch lights what it strikes; the blow only chips
    this.applyCombatDamage(attacker.team,target,dmg*tool*matchup.multiplier*torch*(attacker.kind==='unit'&&target.kind==='building'?wallBite(attacker,target)*(1+(auraOver(this,attacker)?.siege??0)):1),attacker.id,attacker.kind==='unit'?attacker.conflictIntent:undefined);
  }

  applyCombatDamage(attackerTeam:number,target:Unit|Building,dmg:number,sourceId?:number,sourceIntent?:import('./conflictIntent').ConflictIntent,bow?:Projectile['bowLaunch']) {
    if(!target || target.hp<=0 || !Number.isFinite(dmg) || dmg<=0 || target.team===attackerTeam)return;
    const source=sourceId===undefined?undefined:this.state.units.find(u=>u.id===sourceId);
    const intent=source?.conflictIntent||sourceIntent;
    if(target.kind==='building'&&(intent==='capture'||(intent==='occupy'||intent==='loot')&&!['palisade','stonewall','gate','watchtower','keep'].includes(target.type)))return;
    if(source&&target.kind==='unit'&&!missionMayTargetCivilian(this,source,target))return;
    if(bow&&target.kind==='unit')dmg*=wallCover(source,target,bow)*roofed(this,bow,target);
    else if(source&&target.kind==='unit'){if(target.wallStand?.climb===undefined&&source.id!==target.id&&outOfHand(source,target))return;dmg*=wallCover(source,target)*roofed(this,source,target);}
    if(target.kind==='unit'&&target.boat?.phase==='aboard'&&!heavyShot.on&&(bow||source&&source.range>5)){const ship=this.state.boats?.find(b=>b.id===target.boat!.id);if(ship&&source?.boat?.id!==ship.id)dmg*=behindPlates(ship);}
    // Sent for prisoners: unarmed people are seized, never cut down.
    if(source?.townGoal==='prisoners'&&target.kind==='unit'&&target.type==='worker'&&!target.militia){acceptPrisonerSurrender(this,target,attackerTeam,true);return;}
    struckAtHome(this,target,attackerTeam);if(target.kind==='unit')dmg*=1+RAID_MEMORY.blow*wrath(this,attackerTeam,target.team);
    if(target.team===0&&attackerTeam!==0)dmg*=difficulty(this).damage;
    if(this.state.wonders?.length)dmg*=wonderDefenceFactor(this.state,target.team,target.x,target.z);
    // The bow carried its practice and drill into the shot when it was loosed.
    if(target.kind==='unit'){
      if(target.horse==='elephant')dmg*=thickHide(target,source);
      if(bow)dmg*=bow.trainingForce??1;
      else if(source&&source.type!=='worker')dmg*=trainedForce(source);
    }
    if(!bow)dmg*=hacking(this,source,target);
    if(source&&!bow)dmg*=source.range<8?windedBlow(this,source)*handForce(source):handForce(source);
    if(target.kind==='unit'&&bow&&this.state.combatDoctrine?.counters)dmg*=Math.hypot(bow.x-target.x,bow.z-target.z)>BATTLE_RULES.armsLength?BATTLE_RULES.arrowPace:BATTLE_RULES.fightPace;
    else if(target.kind==='unit'&&source&&this.state.combatDoctrine?.counters)dmg*=source.range<8?(target.rout&&!target.prisoner?BATTLE_RULES.chasePace:BATTLE_RULES.fightPace):['gun','artillery'].includes(unitCombatRole(source))?BATTLE_RULES.shotPace:Math.hypot(source.x-target.x,source.z-target.z)>BATTLE_RULES.armsLength?BATTLE_RULES.arrowPace:BATTLE_RULES.fightPace;
    if(target.kind==='unit'&&(bow||source&&source.range>=8)&&this.state.siege?.devices.length)dmg*=1-coverOf(this,target);
    if(target.kind==='unit')dmg=throughSteel(this,source,target,source&&sunBladeOf(this,source)?dmg:armorCombatDamage(this,target,dmg,!!source?.firearm&&!source.bowAside));
    if(target.kind==='unit'&&target.team!==3){dmg/=combatDefence(target);}
    // what each of them happens to carry (arms/quality.ts)
    if(target.kind==='unit'){
      if(bow)dmg*=bow.weaponWorth;
      else if(source)dmg*=worthOf(source,'weapon');
      dmg/=worthOf(target,'armour');
    }
    const direction=bow??source;
    if(target.kind==='unit'&&direction&&target.team===0)dmg*=guardTurns(this,target,direction);
    if(target.kind==='unit'&&bow)dmg*=shieldTurns(this,target,strikeSide(target,bow)==='front',true);
    else if(target.kind==='unit'&&source&&!(source.range>=8&&['gun','artillery'].includes(unitCombatRole(source))))dmg*=shieldTurns(this,target,strikeSide(target,source)==='front',source.range>=8,unitCombatRole(source)==='warden'||unitCombatRole(source)==='mounted'||toolBite(source)>0)*(source.range<8?ranksCover(this,target):1);
    const own=!!source&&OWN_HAND.is(this,source); // the player's own hand: nobody is spared by a rule he did not choose
    // A blade in the back of somebody on foot: hardly anyone lives through it. The player's own hand kills with it, whoever they are.
    if(target.kind==='unit'&&source&&!bow&&source.range<8&&unitCombatRole(target)!=='mounted'&&strikeSide(target,source)==='rear'&&!bluntHand(source))dmg=own?Math.max(dmg,target.hp+1):dmg*BATTLE_RULES.backStab;
    if(target.kind==='unit'&&!own&&attackerTeam===0&&isRivalTeam(target.team)&&source?.contactAttackTargetId!==target.id&&dmg>=target.hp&&acceptPrisonerSurrender(this,target,attackerTeam).accepted)return;
    // A runner who is caught gives up rather than die, whoever caught them.
    if(target.kind==='unit'&&!own&&isRouted(target)&&source&&attackerTeam!==3&&target.team!==3&&(dmg>=target.hp||target.hp<target.maxHp*.35)&&Math.hypot(source.x-target.x,source.z-target.z)<4&&acceptPrisonerSurrender(this,target,attackerTeam).accepted)return;
    // An arrow or shot meant for a common enemy that strikes a friend in the press is a mishap. It used to set two allies at each other's throats in the middle of their assault.
    const mishap=!own&&target.kind==='unit'&&(!!bow||!!source&&source.range>=8)&&target.team!==3&&attackerTeam!==3&&!this.isFoe(attackerTeam,target.team)&&(!source||!!source.target&&source.target!==target&&this.isFoe(attackerTeam,source.target.team));
    if(attackerTeam===0&&target.team!==3&&!mishap)this.makeHostile(target.team);
    if(target.team===0&&attackerTeam!==3&&!mishap)this.makeHostile(attackerTeam);
    const evidenceSource=source||this.state.buildings.find(b=>b.id===sourceId);
    if(evidenceSource&&!mishap)recordSocietyAttack(this,evidenceSource,target,Math.min(dmg,target.hp));
    else if(!mishap&&attackerTeam!==3&&target.team!==3)declareSocietyHostility(this,attackerTeam,target.team);
    // Most who are struck down in a fight are hurt, not killed: they drop out, their friends see it, and they mend or are taken.
    const down=target.kind==='unit'&&dmg>=target.hp&&!!this.state.combatDoctrine?.counters&&!own&&strickenNotKilled(this,target,!bow&&!!source&&source.range>=8);
    if(down)dmg=Math.max(0,target.hp-Math.max(1,target.maxHp*BATTLE_RULES.woundedHp));
    target.hp -= dmg;
    if(down){fallWounded(this,target as Unit);for(const u of this.state.units)if(u.target===target&&u.team!==(target as Unit).team)u.target=null;}
    if(target.kind==='unit')noteBlow(this,evidenceSource,target,target.hp<=0);
    noteRaidCombat(this,attackerTeam,target,source,target.hp<=0);
    noteRaidDefenseDamage(this,evidenceSource,target,target.hp<=0);
    if(target.kind==='building')this.addBurst(target.x, target.y + 1, target.z, "#c4b494", 3);
    if(source||attackerTeam===0||target.team===0)blowCue(this,evidenceSource,target,target.kind!=='unit'||!evidenceSource||strikeSide(target,evidenceSource)==='front');
    if(target.kind==='unit'&&(down||target.hp<=0))downCue(this,target,target.hp<=0);
    if (attackerTeam === 0 && target.team !== 0 && target.team !== 3)
      this.makeHostile(target.team);
    if (target.team === 0 && attackerTeam !== 0 && attackerTeam !== 3)
      this.makeHostile(attackerTeam);
    noteRaiderAttacked(this,target,evidenceSource);
    raiseAttackAlarm(this,target,attackerTeam);
    if (target.hp <= 0) {
      target.hp = 0;
      if(target.kind==='unit'){markFatal(target,'combat');dropQuiver(this,target);dropArms(this,target);}
      if(target.kind==='unit'&&attackerTeam===0)noteTraderIncident(this,target,'killed');
      if(target.kind==='unit')recordPrisonerDeath(this,target);
      if(attackerTeam===0&&isRivalTeam(target.team))this.state.conquestAt=this.state.time;
      if(target.kind==='building')this.addBurst(target.x, target.y + 1, target.z, target.team === 0 ? "#888" : "#e07030", 12);
      if(target.kind==='building'&&target.raiderCamp&&attackerTeam!==3)campFallen(this,target,attackerTeam);
      if (target.kind === "building" && attackerTeam !== target.team)
        this.lootBuilding(attackerTeam, target);
      this.addFloater(
        target.x,
        target.y + 2.4,
        target.z,
        target.kind === "building" ? (target.type === "townhall" ? "Fallen" : "Burned") : "Fallen",
        "#c44",
      );
      if (target.kind === "building") this.state.walkDirty = true;
      if (target.kind === "building" && attackerTeam === 0) this.tickRegions();
      if (target.kind === "building" && target.team === 0) this.defendHome(0);
      if (target.kind === "building" && isRivalTeam(target.team))
        this.defendHome(target.team);
      if (target.kind === "unit") {
        for (const u of this.state.units) {
          if (u.target === target) u.target = null;
        }
      }
      if (target.kind === "unit" && target.type === "leader") {
        const tr = this.tribe(target.team);
        if (tr) this.banner(tr.leader + " of " + tr.name + " has fallen", 2.4);
      }
      if (target.kind !== "unit" && (target.team === 0 || attackerTeam === 0)) this.onSfx('fight:hit',{x:target.x,z:target.z},{weapon:'club',target:'wood',heavy:true});
    }
  }

  /** aimed: sent by the player's own eye, with or without somebody meant; share is what the draw of the bow gives it. */
  fireArrow(from: Unit | Building, to: Unit | Building | null, aimed?:{tx:number;ty:number;tz:number;vx:number;vy:number;vz:number;life:number;y:number;share:number}) {
    if(!to&&!aimed||to&&(to.hp<=0||to.team===from.team))return;
    if(to&&from.kind==='unit'&&!(to.kind==='building'?missionMayTargetBuilding(this,from,to):missionMayTargetCivilian(this,from,to)))return;
    if(from.kind==='unit'&&(from.type==='archer'||from.type==='ranger')&&!spendArrow(from))return;
    const stones=from.kind==='building'&&!towerArrow(this,from);
    const releaseY=aimed?.y??(from.kind==='building'?towerProjectileBase(this,from):from.y)+(from.kind==='building'?towerProjectileHeight(from):1.4);
    const {blocks,ox,oz,risk,after,...flight}=aimed?freeFlight(this,from,aimed):launch(this,from,to!,releaseY);
    let bowLaunch:Projectile['bowLaunch'];
    let bowStrike:ReturnType<typeof bowStrikeFacts>|undefined;
    if(from.kind==='unit'&&from.range>=8&&(from.type==='archer'||from.type==='ranger')){
      const {speed,formation,cohesion,morale,advancing}=factsFor(this,from,true);
      if(to?.kind==='unit')bowStrike=bowStrikeFacts(this,from,to);
      bowLaunch={x:from.x,y:from.y,z:from.z,range:from.range,role:from.type==='archer'?'archer':'skirmisher',
        speed,formation,cohesion,morale,advancing,commanderAttack:auraOver(this,from)?.attack??0,
        weaponWorth:worthOf(from,'weapon'),trainingForce:trainedForce(from),onWall:onTop(from),covered:bowStrike?bowStrike.covered??false:undefined};
    }
    const arrowMatchup=to?combatMatchup(this,from,to,bowStrike):{multiplier:1,reasons:[]};
    if(to)noteMatchup(this,arrowMatchup,from.kind==='unit'?from.team:undefined);
    const p: Projectile = {
      x: from.x,
      y: releaseY,
      z: from.z,
      ...flight,
      target: to, // whom it was meant for; it goes where it was sent
      bowLaunch,
      attackerId:from.id,...(from.kind==='unit'?{conflictIntent:from.conflictIntent}:{}),
      speed: ARROW_SPEED,
      meant: arrowMatchup.multiplier,
      dmg: ("dmg" in from ? from.dmg * predisposition(from).fighting * predisposition(from).strength * combatPractice(from) * armsBlow(from) : stones?4:8) * this.dmgMul(from.team, from.x, from.z) * arrowMatchup.multiplier * (aimed?.share??1),
      team: from.team,
    };
    if(from.kind==="unit"){from.combatXP=Math.min(150,(from.combatXP||0)+.2);learnArms(this,from,armsSkillOf(from),ARMS_RULES.arrow);from.cd*=1+AIM_RULES.slower*wearyArms(this,from);noteShot(this,from);}
    this.state.projectiles.push(p);setWay(p,{blocks,ox,oz,risk,after});
    if (from.kind==="building"&&(from.team === 0 || to?.team === 0)) this.onSfx("bow",from); // a bowman is heard as he looses
    // Room for the volleys of two large companies: dropping older arrows made half a volley vanish.
    if (this.state.projectiles.length > 480)
      this.state.projectiles.splice(0, this.state.projectiles.length - 480);
  }

  lootBuilding(attackerTeam: number, b: Building) {
    const victim = this.tribe(b.team);
    const raider = this.tribe(attackerTeam);
    if (!victim || !raider || b.team === attackerTeam || b.lootClaimed || b.plannedCost || FORTIFICATIONS.includes(b.type)) return;
    b.lootClaimed=true; b.lootTeam=attackerTeam;
    if(attackerTeam!==0)raidTorch(this,b); // F6: raiders may torch what they plunder (returns at once without state.fires)
    const take = (
      key: "food" | "wood" | "stone" | "copper" | "iron",
      frac: number,
      cap: number,
    ) => {
      const n = Math.min(victim[key], cap, Math.max(0, Math.floor(victim[key] * frac)));
      if (n <= 0) return 0;
      victim[key] -= n;
      b.raidLoot ??= {};
      b.raidLoot[key]=(b.raidLoot[key]||0)+n;
      return n;
    };
    let food = 0;
    let wood = 0;
    let stone = 0;
    let copper = 0;
    let iron = 0;
    if (b.type === "warehouse" || b.type === "townhall") {
      food = take("food", 0.35, 160);
      wood = take("wood", 0.3, 80);
      stone = take("stone", 0.25, 48);
    } else if (b.type === "lumber") wood = take("wood", 0.3, 48);
    else if (b.type === "quarry") stone = take("stone", 0.3, 36);
    else if (b.type === "farm" || b.type === "hut" || b.type === "dock")
      food = take("food", 0.15, 36);
    else if (b.type === "forge") {
      copper = take("copper", 0.5, 12);
      iron = take("iron", 0.5, 8);
    } else food = take("food", 0.05, 12);
    noteRaidExposed(this,attackerTeam,b.team,{food,wood,stone,copper,iron});
    if (attackerTeam !== 0) return;
    const bits = [
      food ? food + " food" : "",
      wood ? wood + " logs" : "",
      stone ? stone + " stone" : "",
      copper ? copper + " copper" : "",
      iron ? iron + " iron" : "",
    ].filter(Boolean);
    this.banner(bits.length ? "Stores exposed: " + bits.join(", ") + " — raiders must carry them home" : "The stores were empty", 1.8);
  }

  combatAI(u: Unit, dt: number, allowRetarget = true) {
    if(u.prisoner)return;
    const tactic=u.team===0&&(u.order==='attack'||u.order==='attackmove'||u.order==='move')?u.playerTactical:undefined;
    if(!tactic&&u.playerTactical)delete u.playerTactical;
    if(tactic&&u.order==='attack'&&u.target&&beyondPursuit(tactic,u.target)){finishTacticalContact(this,u,tactic,u.target.id);return;}
    if(tactic&&u.order==='attack'&&u.target&&(u.target.hp<=0||u.target.team===u.team||!this.visibleAt(u.target.x,u.target.z)||u.target.kind==='unit'&&contactYieldingTo(this,u.target,u.team)||!(u.target.kind==='building'?missionMayTargetBuilding(this,u,u.target):missionMayTargetCivilian(this,u,u.target)))){
      finishTacticalContact(this,u,tactic,u.target.id);return;
    }
    if(u.target?.kind==='unit'&&contactYieldingTo(this,u.target,u.team)){u.target=null;u.order='hold';return;}
    if(u.target&&!(u.target.kind==='building'?missionMayTargetBuilding(this,u,u.target):missionMayTargetCivilian(this,u,u.target))){u.target=null;u.order=u.conflictIntent==='occupy'||u.conflictIntent==='capture'?'hold':'idle';}
    if(u.order==="attack"&&u.target&&u.target.team!==u.team&&!this.isFoe(u.team,u.target.team)) {
      if((tactic?this.attackDistance(u,u.target):Math.hypot(u.x-u.target.x,u.z-u.target.z))>Math.max(8,u.range+2)) {
        const p=tactic?tacticalApproach(this,u,u.target,tactic):u.target;
        u.tx=p.x;u.tz=p.z;this.steer(u,dt);return;
      }
      if(u.team===0||u.target.team===0)this.makeHostile(u.team===0?u.target.team:u.team);else declareSocietyHostility(this,u.team,u.target.team);
    }

    if(u.team>0&&u.team!==3&&u.pillage===0) {
      const home=this.campOf(0);
      if(Math.hypot(u.x-home.x,u.z-home.z)<30 || (u.target?.team===0 && Math.hypot(u.x-u.target.x,u.z-u.target.z)<20))this.makeHostile(u.team);
    }

    if(u.team===0 && u.pillage>0 && u.pillage!==3) {
      const observed=this.state.buildings.find(b=>b.team===u.pillage&&b.hp>0&&Math.hypot(u.x-b.x,u.z-b.z)<20);
      if(observed)this.makeHostile(observed.team);
    }

    u.cd = Math.max(0, u.cd - dt);
    if(u.order==="hold"&&(standInRanks(this,u,dt)||answerFromPost(this,u)))return;
    if (u.order === "hold") {
      const t = this.acquireTarget(u, u.fullWeaponKit?UNITS.archer.range+1:reachOf(u)+1);
      if(t&&u.fullWeaponKit)readyWeapon(this,u,this.attackDistance(u,t));
      if (
        t &&
        u.cd <= 0 &&
        this.attackDistance(u,t) <= reachOf(u) + (t.kind === "unit" ? t.r + 0.35 : 0.5)
      ) {
        u.cd = strikeRecovery(this,u,t);
        u.facing = Math.atan2(t.x - u.x, t.z - u.z);
        if ((u.type === "archer" || u.type === "ranger")&&u.range>=8) {if(waitsToFire(this,u)){u.cd=.05;u.workReason='Waiting for the word to shoot';return;}hasFired(u);this.fireArrow(u, t);}
        else if(unitCombatRole(u)==='gun'&&u.range>=8){shoot(this,u,t);return;}
        else if(u.type==='tank'&&u.range>=8)tankShot(this,u,t);
        else this.dealDamage(u, t);
        noteSwing(this,u);swingCue(this,u);
      }
      return;
    }
    if (u.order === "move") {
      if (this.steer(u, dt) || this.crowdedArrival(u)) {
        u.order = u.stationOnArrival ? "hold" : "idle";
        if(u.stationOnArrival)u.workReason="At your destination — waiting for orders";
        if(tactic)delete u.playerTactical;
      }
      return;
    }
    if (u.order === "attackmove") {
      const t =
        this.acquireTarget(u, noticeMeters(this,u,Math.max(PLAYER_TACTICS.acquireMeters,u.range+1)),tactic?.ignoredTarget) ||
        (u.target && u.target.hp > 0 && (u.team !== 0 || this.visibleAt(u.target.x, u.target.z))
          ? u.target
          : null);
      if (t) {
        u.target = t;
        u.order = "attack";
        if(tactic){tactic.anchor={x:t.x,z:t.z};this.invalidateRoute(u);}
      } else if (this.steer(u, dt)||tactic&&this.crowdedArrival(u)) {
        u.attackDestination = null;
        u.order = tactic||u.host!==undefined?"hold":"idle";
        if(tactic){delete u.playerTactical;u.stationOnArrival=true;u.workReason="At attack-move destination — holding";}
      }
    }
    if (u.order === "idle") {
      const t = this.acquireTarget(u, Math.max(7,reachOf(u)+1));
      if (t) {
        u.target = t;
        u.order = "attack";
      }
      return;
    }
    if (u.order === "attack") {
      if(!tactic)breakIn(this,u); // a wall in the way is broken, not stood before
      if(!tactic&&u.target?.kind==="building"){
        const nearby=this.acquireTarget(u,Math.max(6,u.range+3));
        // Sent at a building, they turn aside for someone who fights, not for a farmer running by.
        if(nearby?.kind==="unit"&&(fighter(nearby)||nearby.order==='attack')){struckAt.set(u,{b:u.target,at:this.state.time});u.target=nearby;}
      }else if(!tactic&&u.target?.kind==='unit'){
        const was=struckAt.get(u),mark=was&&this.state.time-was.at<1.5&&was.b.hp>0?was.b:undefined;if(was)was.at=mark?this.state.time:-1e9;
        if(mark&&this.attackDistance(u,mark)>12&&this.attackDistance(u,u.target)>u.range+1&&this.isFoe(u.team,mark.team)&&!raidWarAblaze(this,mark)&&!leaveToFire(this,u,mark)&&missionMayTargetBuilding(this,u,mark)){u.target=mark;struckAt.delete(u);this.invalidateRoute(u);} // drawn far enough away: back to the work in hand
      }
      const t = raidWarAblaze(this,u.target)||leaveToFire(this,u,u.target) ? null : u.target; // RAIDWAR: leave a burning building to the fire
      if (
        !t ||
        t.hp <= 0 ||
        !this.isFoe(u.team, t.team) ||
        // whoever is at a raider's heels does not lose him behind the first tree
        (u.team === 0 && !this.visibleAt(t.x, t.z) && !(chaseHook.of(this,u)===t.id&&Math.hypot(t.x-u.x,t.z-u.z)<60))
      ) {
        if(tactic){finishTacticalContact(this,u,tactic,u.target?.id);return;}
        u.target = null;
        if (u.pillage >= 0) {
          const next = this.nextPillage(u);
          if (next) {
            u.target = next.hp>0 && (u.team===0?this.visibleAt(next.x,next.z):rivalKnows(this,u.team,next.x,next.z)) ? next : null;
            u.tx = next.x;
            u.tz = next.z;
            u.attackDestination = { x: next.x, z: next.z };
            u.order = u.target ? "attack" : "attackmove";
            return;
          }
          const foe = this.raidFoeNear(u);
          if (foe) { u.target = foe; u.tx = foe.x; u.tz = foe.z; u.order = "attack"; return; }
          u.pillage = -1;
        }
        if (u.attackDestination) {
          u.tx = u.attackDestination.x;
          u.tz = u.attackDestination.z;
          u.order = "attackmove";
        } else u.order = "idle";
        return;
      }
      let d = this.attackDistance(u,t);
      if(t.kind==='unit'&&chaseHook.of(this,u)!==t.id&&tooFarToChase(this,u,t)){
        if(tactic?.mode==='post'){finishTacticalContact(this,u,tactic,t.id);return;}
        u.target=null;if(u.attackDestination){u.tx=u.attackDestination.x;u.tz=u.attackDestination.z;u.order='attackmove';}else u.order='idle';return;
      }
      // A clicked foe stays the mark; otherwise take a better one close at hand instead of pushing through the press.
      if(allowRetarget&&t.kind==='unit'&&tactic?.mode!=='focus'&&u.contactAttackTargetId===undefined&&fighter(u)&&d>u.range+t.r+.35&&shouldLookAgain(this,u)){
        const other=this.acquireTarget(u,Math.min(PLAYER_TACTICS.acquireMeters,Math.max(u.range+3,Math.min(d,9))),tactic?.ignoredTarget);
        if(other?.kind==='unit'&&other!==t&&this.attackDistance(u,other)<d-RANK_RULES.betterBy){u.target=other;this.invalidateRoute(u);return;}
      }
      if(u.fullWeaponKit)readyWeapon(this,u,d);
      if(tactic?.mode!=='focus'&&fightInRanks(this,u,t,d,dt)){if(t.kind==='unit'&&u.cd<=0&&strikesPast(this,u,t,d)){u.cd=strikeRecovery(this,u,t);this.dealDamage(u,t);noteSwing(this,u);swingCue(this,u);}return;}
      const p=tactic?tacticalApproach(this,u,t,tactic):t;
      u.tx = p.x;u.tz = p.z;
      if(t.kind==='unit'&&tactic?.mode!=='focus'&&d>u.range+t.r+.35&&waitsBehind(this,u,t,d)){
        u.facing=Math.atan2(t.x-u.x,t.z-u.z);
        if(u.cd<=0&&strikesPast(this,u,t,d)){u.cd=strikeRecovery(this,u,t);this.dealDamage(u,t);noteSwing(this,u);swingCue(this,u);}
        return;
      }
      // A friend stands in the straight way: step round to a free side of the foe.
      const side=t.kind==='unit'&&!(tactic?.mode==='focus')?openPlace(this,u,t):null;
      if(side){u.tx=side.x;u.tz=side.z;}
      const seize=u.townGoal==='prisoners'&&t.kind==='unit'&&t.type==='worker'&&!t.militia;
      const reach = (seize?Math.min(u.range,1.6):reachOf(u)) + toolReach(u) + (t.kind === "building" ? 0.5 : t.r + 0.35);
      if(t.kind==='unit'&&d<=reach&&skirmishStep(this,u,t,d,dt))return;
      // Don't circle through a rider or run past bow range to reach a far-side slot.
      const keepRange=t.kind==='unit'&&this.state.combatDoctrine?.counters&&
        (u.type==='archer'||u.type==='ranger'||u.range>=8&&unitCombatRole(u)==='gun'||bracedFront(this,u,t));
      // Between blows nobody shuffles after a foe who is only just out of reach.
      if(t.kind==='unit'&&d>reach&&u.cd>.2&&u.range<8&&keepsFeet(u,d-reach)){u.facing=Math.atan2(t.x-u.x,t.z-u.z);return;}
      if(d>reach||tactic&&!keepRange&&Math.hypot(u.tx-u.x,u.tz-u.z)>PLAYER_TACTICS.slotTolerance){
        const approach=t.kind==='unit'?mountedApproach(this,u,t,d):1;
        this.steer(u,dt,approach);if(!tactic)return;d=this.attackDistance(u,t);
      }
      if(d<=reach) {
        u.facing = Math.atan2(t.x - u.x, t.z - u.z);
        u.stride += dt * 10;
        // Every arrow has its own mark: whoever is now the easiest to hit and hurt, not whoever came into sight first.
        if(allowRetarget&&u.cd<=0&&u.range>=8&&t.kind==='unit'&&unitCombatRole(u)!=='artillery'&&tactic?.mode!=='focus'&&u.contactAttackTargetId===undefined){const other=this.acquireTarget(u,reach-.6,tactic?.ignoredTarget);if(other?.kind==='unit'&&other!==t){u.target=other;this.invalidateRoute(u);return;}}
        if (u.cd <= 0) {
          u.cd = strikeRecovery(this,u,t);
          if ((u.type === "archer" || u.type === "ranger")&&u.range>=8) {if(waitsToFire(this,u)){u.cd=.05;u.workReason='Waiting for the word to shoot';return;}hasFired(u);this.fireArrow(u, t);}
          else if(unitCombatRole(u)==='gun'&&u.range>=8){shoot(this,u,t);return;}
          else if(u.type==='tank'&&u.range>=8)tankShot(this,u,t);
          else this.dealDamage(u, t);
          noteSwing(this,u);swingCue(this,u);
        }
      }
    }
  }

  barbarianAI(u: Unit, dt: number) {
    if(u.order==="move" && u.team!==3){this.combatAI(u,dt);return;}
    if (frontierArrivalAI(this,u,dt)) return;
    if (campRaidAI(this, u, dt)) return;
    if (seaRaidAI(this,u,dt)) return;
    u.wanderT -= dt;
    u.aggroT -= dt;
    if (u.type === "leader") {
      const hall = this.state.buildings.find(
        (b) => b.team === u.team && b.type === "townhall" && b.hp > 0,
      );
      const near = this.acquireTarget(u, 10);
      if (near) {
        u.target = near;
        u.order = "attack";
        this.combatAI(u, dt);
        return;
      }
      if (hall) {
        if (Math.hypot(u.x - hall.x, u.z - hall.z) > 7) {
          u.tx = hall.x + 2;
          u.tz = hall.z + 1.5;
          u.order = "move";
        } else if (u.wanderT <= 0) {
          u.wanderT = 4 + Math.random() * 4;
          const a = Math.random() * Math.PI * 2;
          u.tx = hall.x + Math.cos(a) * 3.5;
          u.tz = hall.z + Math.sin(a) * 3.5;
          u.order = "move";
        }
        this.steer(u, dt);
      }
      return;
    }
    if (u.order === "hold") {if(fighter(u)&&u.team!==3)this.combatAI(u,dt);return;} // whoever holds a place still strikes and shoots from it
    // On the advance they keep their ranks and look out as far as their weapon reaches, by the same rule as the player's people.
    if (u.order === "attackmove" && u.team !== 3 && fighter(u)) { this.combatAI(u, dt); return; }
    if (u.order === "attack" && u.target && u.target.hp > 0) {
      this.combatAI(u, dt);
      return;
    }
    const tr = this.tribe(u.team);
    const hall = this.state.buildings.find(
      (b) => b.team === u.team && b.type === "townhall" && b.hp > 0,
    );
    let near: Unit | Building | null = null;
    if (tr.hostile || tr.ally || u.team === 3) {
      near = this.acquireTarget(u, Math.max(u.range+1,u.team === 3 ? 22 : 14));
    } else if (hall) {
      const campR = 16;
      if (Math.hypot(u.x - hall.x, u.z - hall.z) < campR) {
        near = this.acquireTarget(u, 10);
        if (near && near.kind === "unit" && (near.type === "worker" || near.order === "trade"))
          near = null;
        if (near && Math.hypot(near.x - hall.x, near.z - hall.z) > campR + 2) near = null;
      }
    }
    if (near) {
      u.target = near;
      u.order = "attack";
      this.combatAI(u, dt);
      return;
    }
    if (u.order === "attackmove" || u.order === "move") {
      this.combatAI(u, dt);
      return;
    }
    if(fighter(u)&&(this.fieldOnly||inHost(u))){u.order='hold';u.tx=u.x;u.tz=u.z;return;} // a soldier of a host does not stroll about: his leader sends him on
    if (u.wanderT <= 0 || Math.hypot(u.x - u.tx, u.z - u.tz) < 0.8) {
      u.wanderT = 2.5 + Math.random() * 4;
      const hall = this.state.buildings.find(
        (b) => b.team === u.team && b.type === "townhall" && b.hp > 0,
      );
      const cx = hall ? hall.x : u.x;
      const cz = hall ? hall.z : u.z;
      const a = Math.random() * Math.PI * 2;
      const r = 4 + Math.random() * 9;
      u.tx = cx + Math.cos(a) * r;
      u.tz = cz + Math.sin(a) * r;
      u.order = "move";
    }
    this.steer(u, dt);
  }

  updateProjectiles(dt: number,huntingOnly=false,obstacles?:WildlifeObstacles) {
    const ps = this.state.projectiles;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      if(p.wildlifeTargetId!==undefined){if(huntingOnly&&advanceHuntingProjectile(this,p,dt,obstacles))ps.splice(i,1);continue;}
      if(huntingOnly)continue;
      const met=flyOn(this,p,dt);if(!met.done)continue;
      ps.splice(i,1);if(!(p.dmg>0))continue;
      const t=met.hit;layArrow(this,p.x,p.z,!!t);if(t!==p.target)noteShotAt(this,p.target,p.attackerId);if(t?.kind==='unit'&&t.team===p.team){strikeFriend(this,t,p.dmg);continue;}if(!t||t.team===p.team)continue;
      if(t.kind==='building'){if(t===p.target)this.applyCombatDamage(p.team,t,p.dmg*(WALL_TYPES.has(t.type)?wallBite(this.state.units.find(u=>u.id===p.attackerId)??{type:'archer',range:20} as Unit,t):1),p.attackerId,p.conflictIntent);continue;}
      // Bow damage uses the loosed attack and the defense at contact.
      let fit=1;
      if(p.meant&&p.bowLaunch)fit=bowImpactMatchup(this,p.bowLaunch,p.team,t,p.attackerId).multiplier/p.meant;
      else if(t!==p.target&&p.meant){
        const by=this.state.units.find(u=>u.id===p.attackerId);
        if(by)fit=combatMatchup(this,by,t).multiplier/p.meant;
      }
      this.applyCombatDamage(p.team,t,p.dmg*fit,p.attackerId,p.conflictIntent,p.bowLaunch);
    }
  }

  updateTraining(dt: number) {
    for (const b of this.state.buildings) {
      if (!b.queue.length) continue;
      const q = b.queue[0];
      if(q.recruit){reviewPlayerRecruit(this,b,q);continue;}
      if (b.hp <= 0 || b.build < 1) continue;
      q.t += dt;
      if (q.t < q.max) continue;
      b.queue.shift();
      const d = UNITS[q.unit];
      const tr = this.tribe(b.team);
      const refund = () => {
        if (!tr || !d) return;
        tr.food += d.food;
        tr.wood += d.wood;
        tr.stone += d.stone;
        tr.copper += d.copper || 0;
        tr.iron += d.iron || 0;
      };
      if (q.unit === "worker") {
        refund(); // Return the cost of obsolete worker queues loaded from older saves.
        continue;
      }
      const adult = this.state.units.find(
        (u) => u.team === b.team && u.hp > 0 && !u.prisoner && u.recruitingAt===undefined && u.type === "worker" && !(q.unit === "spearman" && tr.age < 3 && u.militia) && !u.studyCrop && u.drill == null && !isDependent(this, u) && !u.expedition && !u.scout && !u.visit && !u.foundingJourney && !u.envoy && !u.emergency && !u.recalled && !u.haulageWork && !u.farmToolWork && !u.weaponWork && !u.waterWork && u.carry===0 && ["idle","gather","hold"].includes(u.order),
      );
      if (!adult || this.popNow(b.team) > this.popCap(b.team)) {
        refund();
        if (b.team === 0) this.banner("No free adult to arm", 1.6);
        continue;
      }
      adult.type = q.unit==="spearman"&&tr.age<3?"worker":q.unit;
      adult.hp = Math.round(d.hp * AGE_STAT[tr?.age ?? 0]);
      adult.maxHp = adult.hp;
      adult.speed = d.speed;
      adult.range = d.range;
      adult.dmg = d.dmg * AGE_STAT[tr?.age ?? 0];
      adult.rof = d.rof;
      adult.r = d.r;
      adult.order = "idle";
      adult.job = null;
      adult.node = null;
      adult.militia = q.unit==="spearman"&&tr.age<3;
      if(SHIELD_BEARERS.has(q.unit))adult.shield={kind:shieldOfAge(tr.age),condition:1};else takeShield(tr.items,adult);
      if (b.team === 0) {
        this.onSfx("train");
        this.addFloater(adult.x, adult.y + 2, adult.z, d.name, "#c9e8a0");
      }
    }
  }

  orderBarracksDrill(id:number,count:number,field=false){
    const b=this.state.buildings.find(b=>b.id===id&&b.team===0&&b.type==='barracks'&&this.finished(b));
    if(!b)return {accepted:false,reason:'Finish a barracks first'};
    if(reserveSeconds(this,0)<120)return {accepted:false,reason:'Training needs two minutes of food reserves'};
    const candidates=this.state.units.filter(u=>u.team===0&&u.hp>0&&!u.prisoner&&!isDependent(this,u)&&!u.emergency&&!u.expedition&&!u.boat&&!u.carry&&!hasTaskCommitment(u)&&u.drill==null&&u.buildOrder===undefined&&!u.stationOnArrival&&(u.type==='worker'||u.militia||u.type!=='leader')&&!!this.interactionSpot(u,b)).sort((a,c)=>Number(c.selected)-Number(a.selected)||Number(c.militia||c.type!=='worker')-Number(a.militia||a.type!=='worker')||Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(c.x-b.x,c.z-b.z));
    let started=0;
    for(const u of candidates.slice(0,count)){
      const points=Array.from({length:16},(_,i)=>{const a=(i+started*.75)*Math.PI/8,r=Math.max(b.w,b.d)/2+7;return{x:b.x+Math.cos(a)*r,z:b.z+Math.sin(a)*r};});
      const yard=field?points.find(p=>this.walkable(p.x,p.z)&&this.workBoard.connected(this,u.x,u.z,p.x,p.z)&&!this.state.buildings.some(b=>b.hp>0&&Math.abs(b.x-p.x)<b.w/2+2&&Math.abs(b.z-p.z)<b.d/2+2)):undefined;
      if(field&&!yard)continue;
      this.interruptMission(u);u.drill=0;u.drillHall=b.id;u.drillField=yard;u.order='hold';u.jobLock=true;u.node=null;u.target=null;u.workReason='Walking to combat practice';started++;
    }
    return {accepted:started>0,reason:started?started+' residents assigned to '+(field?'outdoor training':'barracks practice'):'No reachable adult or clear training ground'};
  }
  drillAI(u: Unit, dt: number) {
    const tr = this.tribe(u.team);
    if (!tr || tr.age < 1 || reserveSeconds(this, u.team) < 120) {
      u.drill = undefined;
      u.order = "idle";
      u.jobLock = false;
      u.workReason = "Drill stopped — the stores are thin";
      return;
    }
    const spot=this.state.buildings.filter(b=>b.team===u.team&&b.type==="barracks"&&this.finished(b)).sort((a,b)=>Number(b.id===u.drillHall)-Number(a.id===u.drillHall)||Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z)).find(b=>this.interactionSpot(u,b));
    const entrance=spot&&this.interactionSpot(u,spot);
    if(!spot||!entrance){u.drill=undefined;u.order='idle';u.jobLock=false;u.workCheckAt=0;u.workReason="Practice cancelled — returning to work until a barracks is reachable";return;}
    if(u.drillField?Math.hypot(u.x-u.drillField.x,u.z-u.drillField.z)>1.5:!this.buildingWorkReached(u,spot)){u.tx=u.drillField?.x??entrance.x;u.tz=u.drillField?.z??entrance.z;this.steer(u,dt);u.workReason="Walking to practice";return;}
    u.drill=(u.drill||0)+dt;u.stride+=dt*6;tr.food=Math.max(0,tr.food-.03*dt);
    u.workReason="Combat practice · "+Math.min(100,Math.floor(100*u.drill/36))+"%";
    if(u.drill<36)return;
    u.combatXP=Math.min(150,(u.combatXP||0)+6);u.drill=undefined;delete u.drillHall;delete u.drillField;u.jobLock=false;u.order="idle";
    u.workReason=u.standingGuard?"Capital guard · practice complete":"Combat practice complete — returning to civilian work";
    if(u.team===0)this.addFloater(u.x,u.y+2,u.z,"Practice complete","#c9e8a0");
  }

  welcomeSoul(team: number, x: number, z: number) {
    if (team === 0 && this.state.growthPolicy === "stable") return false;
    const pop=this.popNow(team);
    if(team!==0&&pop===0&&!this.state.buildings.some(b=>b.team===team&&b.type==="townhall"&&b.hp>0&&this.finished(b)))return false;
    if (pop >= this.popCap(team)) return false;
    // A free bed is not a meal. Nobody is taken in unless everyone, the newcomer and the children still to be fed, could eat from the stores for a third of a year.
    if (!canFeedMore(this, team, 1)) return false;
    // Kin can fill the vacant rooms of a satellite village as well as the
    // capital. Use two real connected dry positions, never a blocked hall centre.
    const hall=birthHall(this,team);if(hall===null)return false;
    let origin={x:x+6,z:z+4},goal={x,z};
    if(hall){
      const approach:{x:number;z:number}[]=[];
      for(const r of [2,4,8,12])for(let i=0;i<16;i++){
        const a=i*Math.PI/8,p={x:hall.x+Math.cos(a)*(hall.w*.5+r),z:hall.z+Math.sin(a)*(hall.d*.5+r)};
        if(this.walkable(p.x,p.z))approach.push(p);
      }
      let found=false;
      for(const r of [22,34,14]){if(found)break;for(let i=0;i<16;i++){
        const a=i*Math.PI/8,p={x:hall.x+Math.cos(a)*r,z:hall.z+Math.sin(a)*r};
        if(!this.walkable(p.x,p.z))continue;
        const target=approach.find(q=>this.workBoard.connected(this,p.x,p.z,q.x,q.z));
        if(target){origin=p;goal=target;found=true;break;}
      }}
      if(!found)return false;
    }
    const u = this.spawnUnit("worker",origin.x,origin.z,team);arriveClothed(this,u);
    u.order = "move";
    u.tx = goal.x;
    u.tz = goal.z;
    if(hall){u.homeHall=hall.id;u.stationOnArrival=false;u.workReason='Joining a welcoming village hearth';}
    if (team === 0) {
      this.banner("Kin from the paths join the village", 1.8);
      this.onSfx("birth");
    }
    return true;
  }

  markChop(ids: number[], clearExisting=true) {
    let n = 0;
    for (const id of ids) {
      const tree = this.state.trees.find((t) => t.id === id && t.amount > 0);
      if (!tree || !this.exploredAt(tree.x, tree.z) || this.chopMarks.has(id)) continue;
      this.chopMarks.add(id);
      n++;
    }
    if (!n) {
      let cleared = 0;
      for (const id of ids) if (clearExisting&&this.chopMarks.delete(id)) cleared++;
      if (cleared) { this.workBoard.reset(); this.banner("Cleared the tree marks", 1.2); }
      return 0;
    }
    // This is a work designation, not a recall order for soldiers, builders or haulers.
    this.workBoard.reset();
    const assigned=assignMarkedTrees(this,ids);
    this.banner(`${n} ${n===1?'tree':'trees'} marked · ${assigned?`${assigned} gatherers assigned`:this.state.autoWorkEnabled===false?'select free adults or enable Auto work to fell them':'available gatherers will fell them'}`, 3);
    this.onSfx("click");
    return n;
  }

  updateTowers(dt: number) {
    for (const b of this.state.buildings) {
      if (b.type !== "watchtower" || !this.finished(b) || b.plannedCost) continue;
      b.cd -= dt;
      if (b.cd > 0) continue;
      let best: Unit | null = null;
      const crew = towerCrew(this, b);
      let bd = (towerRangeMeters(b) + towerRangeBonus(crew)) ** 2;
      for (const u of this.state.units) {
        if(u.hp<=0||u.shelterId||u.team===b.team)continue;
        const d = (u.x - b.x) ** 2 + (u.z - b.z) ** 2;
        if(!(d<bd))continue;
        if(contactYieldingTo(this,u,b.team)||!this.isFoe(b.team,u.team)||isSocietyPeaceMessengerFor(this,u,b.team)||peacefulTraderFor(this,u,b.team)||(u.envoy?.kind==='peace'&&u.envoy.team===b.team)||b.team===0&&!this.visibleAt(u.x,u.z))continue;
        bd = d;
        best = u;
      }
      if (best) {
        b.cd = 1.15 / towerRateMultiplier(crew);
        this.fireArrow(b, best);
      }
    }
  }

  findOpenSpot(cx: number, cz: number, type: BldType, team: number, ringFrom?: number) {
    const finish=beginExcavationConstructionQuery(this,type);
    try {
    if (type === "quarry") {
      for (const s of this.state.stones) {
        if (s.amount <= 0) continue;
        if (Math.hypot(s.x-cx,s.z-cz)>40) continue;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const x = Math.round((s.x + Math.cos(a) * 4.2) / TILE) * TILE;
          const z = Math.round((s.z + Math.sin(a) * 4.2) / TILE) * TILE;
          if (this.placementValid(type, x, z, team)) return { x, z };
        }
      }
    }
    if (type === "lumber") {
      for (const t of this.state.trees) {
        if (t.amount <= 0) continue;
        // A six-metre offset and tile rounding cannot bring a distant tree
        // into range. Consume the same draws to preserve seeded replays.
        if (Math.abs(t.x-cx)>42+TILE||Math.abs(t.z-cz)>42+TILE) {
          for(let i=0;i<6;i++)Math.random();
          continue;
        }
        for (let i = 0; i < 6; i++) {
          const a = Math.random() * Math.PI * 2;
          const x = Math.round((t.x + Math.cos(a) * 6) / TILE) * TILE;
          const z = Math.round((t.z + Math.sin(a) * 6) / TILE) * TILE;
          if (Math.hypot(x - cx, z - cz) < 36 && this.placementValid(type, x, z, team))
            return { x, z };
        }
      }
    }
    // POP1: sixteen Auto fields filled the 14-44 m ring and the planner found no spot for the 17th for 2000+ s while the fields yielded 70% of a year's eating (a 52-person village plateaued): a grown shared-routes Auto village reaches out to 80 m for field plots (siteReachable still demands a dry walking route).
    const farmReach = type === "farm" && team === 0 && this.state.worldOptions?.flowFieldVersion === 1 && this.state.autoWorkEnabled === true && this.popNow(0) >= 30 ? 80 : 44;
    const maxR = isRivalTeam(team) ? 68 : type === "farm" ? farmReach : 28;
    // HOUSE1 (BT12-2): fourteen Auto fields filled the 7-36 m ring and left no hut plot; Auto's fields start 14 m out so the inner ring stays for homes and workplaces (shared-routes Auto villages only).
    const ringStart = type === "farm" && team === 0 && this.state.worldOptions?.flowFieldVersion === 1 && this.state.autoWorkEnabled === true && this.popNow(0) >= 12 ? 14 : 6;
    // FAM4: a caller may start the ring search farther out (the nearest valid ring is often walled off by water or a ridge; see findRivalFarmSpot).
    type Wooded = { x: number; z: number; trees: number; r: number }; let wooded = null as Wooded | null;
    for (let r = Math.max(ringStart, ringFrom ?? 0); r < maxR; r += 2) {
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * Math.PI * 2;
        const x = cx + Math.cos(a) * r;
        const z = cz + Math.sin(a) * r;
        const sx = Math.round(x / TILE) * TILE;
        const sz = Math.round(z / TILE) * TILE;
        // STAB2 / BT8-5: five hearths were packed within 15 m and two had no reachable entrance for 1400 s; keep a hearth clear of its neighbours.
        if (type === "hearth" && this.state.worldOptions?.flowFieldVersion === 1 && this.state.buildings.some(o => o.type === "hearth" && o.team === team && o.hp > 0 && Math.hypot(o.x - sx, o.z - sz) < HEARTH_SPACING)) continue;
        // AUTO5 / BT9-4: every site keeps its entrance room (a clear gap round it, a wider one between a home and a workplace); shared-routes worlds only.
        if (!spacingClear(this, type, sx, sz) || !placementKeepsEntrances(this, type, sx, sz)) continue;
        if (this.state.mind && mindReserved(this, team, sx, sz, type)) continue; // the planned town wall line and its gate approaches stay clear
        if (!this.placementValid(type, sx, sz, team)) continue;
        // ground where nothing has to be felled first is worth a few steps more: a site under old trees waits half a year for its first beam
        if (this.state.worldOptions?.flowFieldVersion !== 1) return { x: sx, z: sz };
        const d = BUILDINGS[type], hw = d.w / 2 + .5, hd = d.d / 2 + .5; let trees = 0;
        for (const t of this.state.trees) if (t.amount > 0 && Math.abs(t.x - sx) < hw && Math.abs(t.z - sz) < hd) trees++;
        if (!trees) return { x: sx, z: sz };
        if (!wooded || trees < wooded.trees) wooded = { x: sx, z: sz, trees, r: (wooded as Wooded | null)?.r ?? r };
      }
      if (wooded && r >= wooded.r + 14) break;
    }
    if (wooded) return { x: wooded.x, z: wooded.z };
    return this.widenedOpenSpot(cx, cz, type, team);
    } finally { finish(); }
  }

  /** HOUSE1 (BT12-2): the near ring (6-28 m) was packed (fields, hearths, stores) and ringed by water, so Auto work found no hut site 40 times in 40 and the village sat at its bed cap for 4000 s.
   * Only when that ring gave nothing, and only for a shared-routes village (Auto or manual, HOUSE2): look farther out round the camp and round every other finished hearth and storehouse (a second quarter),
   * nearest first, and take the first site with a real dry walking route home (siteReachable). The same spacing and entrance rules apply. Elsewhere: null, as before. */
  widenedOpenSpot(cx: number, cz: number, type: BldType, team: number) {
    if (team !== 0 || this.state.worldOptions?.flowFieldVersion !== 1 || type === "quarry" || type === "lumber" || type === "farm") return null; // HOUSE2 (BT13-2): manual play gets the same wider look as Auto
    const anchors: {x: number; z: number}[] = [{x: cx, z: cz}];
    for (const b of this.state.buildings) if (b.team === team && b.hp > 0 && (b.type === "hearth" || b.type === "warehouse") && this.finished(b) && !anchors.some(a => Math.hypot(a.x - b.x, a.z - b.z) < 16)) anchors.push({x: b.x, z: b.z});
    const found: {x: number; z: number; d: number}[] = [];
    for (let r = 8; r <= 80 && found.length < 6; r += 3) {
      for (const a of anchors) {
        if (r > 40 && a !== anchors[0]) continue; // a quarter is a 8-40 m neighbourhood; only the camp ring runs on to 80 m
        for (let i = 0; i < 10; i++) {
          const ang = Math.random() * Math.PI * 2;
          const sx = Math.round((a.x + Math.cos(ang) * r) / TILE) * TILE, sz = Math.round((a.z + Math.sin(ang) * r) / TILE) * TILE;
          if (type === "hearth" && this.state.buildings.some(o => o.type === "hearth" && o.team === team && o.hp > 0 && Math.hypot(o.x - sx, o.z - sz) < HEARTH_SPACING)) continue;
          if (!this.exploredAt(sx, sz) || !spacingClear(this, type, sx, sz) || !placementKeepsEntrances(this, type, sx, sz) || (this.state.mind && mindReserved(this, team, sx, sz, type)) || !this.placementValid(type, sx, sz, team)) continue;
          if (found.some(f => Math.hypot(f.x - sx, f.z - sz) < 4)) continue;
          found.push({x: sx, z: sz, d: Math.hypot(sx - cx, sz - cz)});
        }
      }
    }
    found.sort((p, q) => p.d - q.d);
    let tries = 0;
    for (const f of found) { if (tries++ >= 6) break; if (siteReachable(this, {x: cx, z: cz}, f)) return {x: f.x, z: f.z}; }
    return null;
  }

  rivalTick(team: number, dt: number) {
    if (team === 3 || isNomad(this,team)) return; // a clan without a town lives by nomads.ts
    const tr = this.tribe(team);
    if (!tr || !tr.alive) return;
    const hall = this.state.buildings.find(
      (b) => b.team === team && b.type === "townhall" && b.hp > 0,
    ) ?? campAnchor(this,team);
    if (!this.state.units.some(u=>u.team===team&&u.hp>0)) {
      tr.alive = false;
      tr.fallenT = this.state.time;
      notifySocietyEvent(this,{kind:"societyFell",team});
      if(this.started&&this.visibleAt(this.campOf(team).x,this.campOf(team).z)) this.banner(tr.name + " has lost its hall; survivors may rebuild", 3);
      return;
    }
    if(!hall)return;
    reviewSociety(this,team); // society decision layer (rulersVersion 2): plans, posture, intel; no-op otherwise
    tr.thinkT -= dt;
    if (tr.thinkT > 0) return;
    tr.thinkT = (1.6 + Math.random())*difficulty(this).decisionInterval;

    // An interrupted seed trial is picked up again. It used to lie half finished for ever, and that people never farmed.
    const trial=tr.cropTrial;
    if(trial&&reserveSeconds(this,team)>60&&this.state.weather!=='storm'&&!this.state.units.some(u=>u.team===team&&u.hp>0&&u.studyCrop===trial.kind))beginCropTrial(this,trial.kind,team,true);
    runPeopleAuto(this,team); // the same Auto the player's village runs (autoPeoples.ts)
    // A camp has no hall or fields yet. Use local hands and stock before planning civic expansion.
    if(isStoneCamp(this.state,team)){
      developRivalCamp(this,team);
      reviewRivalFoodProcessing(this,team);
      reviewMaking(this,team);
      rebalanceRivalLabor(this,team);
      return;
    }
    // Recognize earned readiness before trade or building plans spend its reserves.
    // The shared rule already checks people, institutions and a food buffer.
    // In methods games the age comes by itself once a day (methods/ages.ts).
    if (!this.state.methods && tr.age < 5 && this.ageUpIssue(team) === null) this.tryAgeUp(team);

    reviewRivalGovernment(this,team);
    reviewRivalFoodProcessing(this,team);
    reviewMaking(this,team);
    reviewRivalToolUpkeep(this,team);
    reviewRivalSocietyActivity(this,team,reserveSeconds(this,team));
    dispatchRivalBarter(this,team,true);
    developRivalCrossings(this,team);
    rebalanceRivalLabor(this,team);
    developRivalResources(this,team);
    developRivalForestry(this,team);
    manageRivalFields(this,team);
    developRivalThreshing(this,team);
    familiesMove(this,team);
    tickRivalHerding(this,team); // profiled rivals only: finite seeded herd of real tamed wild animals (rivalHerding.ts)
    tickRivalWool(this,team); // WOOL3: society-level wool from the rival's sheep (rivalWool.ts), shared-routes worlds only
    developRivalPlots(this,team);
    developRivalCoast(this,team);
    developRivalInstitutions(this,team);
    developRivalEquipment(this,team);
    developRivalCopper(this,team);
    reviewRivalMethodRecords(this,team);
    const pop = this.popNow(team);
    if(!foragersOn(this)&&reserveSeconds(this,team)>trialReserve(this,team)&&tr.wood>30&&!tr.cropTrial&&reasonToSow(this,team))
      for(const kind of CROPS)if((tr.cropSamples?.[kind]||0)>=4&&!tr.cultivated?.includes(kind)){beginCropTrial(this,kind,team,true);break;}
    const cap = this.popCap(team);
    const stage =
      !tr.hostile && this.state.time < 90 && tr.age < 1
        ? 1
        : tr.hostile && (tr.age >= 2 || this.state.time > 110)
          ? 3
          : 2;

    const fortune = this.tribeFortune(team);
    const growing = fortune > 2.1;
    const shrinking = fortune < 0.95;
    const reserve = reserveSeconds(this, team);
    const needsStorage=plannedFoodRoom(this,team)<rivalStorageTarget(this,team);

    // A shortage changes actual labor before optional investment or travel.
    if (reserve < 240 && !sharedAuto(this,team)) { // shared worlds: foodGuard.ts holds and calls the hands, as in the player's village
      for (const u of this.state.units) {
        if (u.team !== team || u.type !== "worker" || u.hp <= 0 || isDependent(this,u) ||
            u.emergency || u.visit || u.scout || u.foundingJourney || u.expedition || u.carry > 0 || rivalFoodConstructionActive(this,u)) continue;
        const field = u.node && "type" in u.node && u.node.type === "farm";
        const preparingField = field && calendar(this).phase < 2;
        if (u.order === "build" || (u.order === "gather" && ((!field && u.job !== "food") || (preparingField && reserve < 90)))) {
          u.order = "idle"; u.node = null; u.jobLock = false; u.drill = undefined;
          u.workCheckAt = 0;
          this.workBoard.assign(this,u);
        }
      }
    }

    const practiceHall=this.state.buildings.find(b=>b.team===team&&b.type==='barracks'&&this.finished(b));
    const practicing=this.state.units.filter(u=>u.team===team&&u.hp>0&&u.drill!=null).length;
    if (tr.age>=1 && practiceHall && practicing<Math.max(1,Math.min(2,Math.floor(pop/12))) && !needsStorage && growing && reserveSeconds(this, team) > 1400 && Math.random() < 0.4) {
      const adult = this.state.units.find(
        (u) =>
          u.team === team &&
          u.hp > 0 &&
          u.type === "worker" &&
          ['idle','hold'].includes(u.order) && !!this.interactionSpot(u,practiceHall) &&
          u.drill == null && !u.scout && !u.visit && !u.foundingJourney && !u.expedition && !u.envoy && !u.emergency && !u.haulageWork && !u.farmToolWork && !u.weaponWork && !u.waterWork && u.carry===0 &&
          !isDependent(this, u),
      );
      if (adult) adult.drill = 0;
    }

    // Homes, stores, workshops, quarries and tools come from the shared Auto (autoPeoples.ts) and homesForAll.ts; what follows is the older planner of older worlds,
    // except the timber camp and the landmarks, which the ruler still orders.
    const shared = sharedAuto(this,team);
    if (
      !shared && cap - pop < rivalHousingLead(this,team) &&
      reserve > 450 &&
      tr.wood >= 36 &&
      Math.random() < tr.expand * expansionDrive(this,team) * rivalDifficulty(this,team).growth * (growing ? 1.4 : shrinking ? 0.2 : 0.9)
    ) {
      const homeType=preferredRivalHome(this,team);
      const wanted = rivalCanInvest(this,team,homeType), spot = wanted && !planHomeFloor(this,team) ? this.findOpenSpot(hall.x, hall.z, homeType, team) : null; // raise what stands before spreading out
      if (spot) this.placeBuilding(homeType, spot.x, spot.z, team);
    }

    const farms = mindOn(this) || sharedAuto(this,team) ? Infinity : this.state.buildings.filter( // society mind: fields are laid as blocks by mind/runtime.ts reviewMind
      (b) => b.team === team && b.type === "farm" && b.hp > 0,
    ).length;
    // a bigger store first (developRivalPlots enlarges it); a further one only when homes have outgrown the ones that stand
    if (!shared && needsStorage && tr.wood >= BUILDINGS.warehouse.wood && rivalCanInvest(this,team,"warehouse") && storeStep(this,team)?.kind==="new") {
      const spot=this.findOpenSpot(hall.x,hall.z,"warehouse",team);
      if(spot)this.placeBuilding("warehouse",spot.x,spot.z,team);
    }
    if (team === 1 && reserve > 450 && !needsStorage) {
      if (!shared && !this.hasBld(team, "quarry") && tr.wood >= BUILDINGS.quarry.wood && Math.random() < 0.55) {
        const spot = this.findOpenSpot(hall.x, hall.z, "quarry", team);
        if (spot && rivalCanInvest(this,team,"quarry")) this.placeBuilding("quarry", spot.x, spot.z, team);
      }
      if (!this.hasBld(team, "cairn") && tr.stone >= 30 && Math.random() < 0.4) {
        const st = this.state.stones.find(
          (n) => n.amount > 0 && Math.hypot(n.x - hall.x, n.z - hall.z) < 40,
        );
        const spot = this.findOpenSpot(
          st ? st.x : hall.x + 10,
          st ? st.z : hall.z - 8,
          "cairn",
          team,
        );
        if (spot && rivalCanInvest(this,team,"cairn")) this.placeBuilding("cairn", spot.x, spot.z, team);
      }
    }
    const foodFields=rivalDevelopmentPlan(this,team).foodFields;
    if (team === 2) {
      if (farms < foodFields && tr.wood >= BUILDINGS.farm.wood && Math.random() < 0.62) {
        const spot = findRivalFarmSpot(this, team, hall.x, hall.z);
        if (spot && rivalCanInvest(this,team,"farm")) this.placeBuilding("farm", spot.x, spot.z, team);
      }
      if (reserve > 450 && !this.hasBld(team, "grove") && tr.wood >= 30 && Math.random() < 0.45) {
        const fo = this.state.forage.find(
          (n) => n.amount > 0 && Math.hypot(n.x - hall.x, n.z - hall.z) < 36,
        );
        const spot = this.findOpenSpot(
          fo ? fo.x : hall.x - 10,
          fo ? fo.z : hall.z + 8,
          "grove",
          team,
        );
        if (spot && rivalCanInvest(this,team,"grove")) this.placeBuilding("grove", spot.x, spot.z, team);
      }
    }
    if (farms < foodFields && tr.wood >= BUILDINGS.farm.wood && Math.random() < (team === 2 ? 0.25 : 0.5)) {
      const spot = findRivalFarmSpot(this, team, hall.x, hall.z);
      if (spot && rivalCanInvest(this,team,"farm")) this.placeBuilding("farm", spot.x, spot.z, team);
    }

    if (reserve > 450 && !this.hasBld(team, "lumber") && tr.wood >= BUILDINGS.lumber.wood && Math.random() < 0.4) {
      const spot = this.findOpenSpot(hall.x, hall.z, "lumber", team);
      if (spot && rivalCanInvest(this,team,"lumber")) this.placeBuilding("lumber", spot.x, spot.z, team);
    }
    if (!shared && !needsStorage && reserve > 450 && !this.hasBld(team, "quarry") && tr.wood >= BUILDINGS.quarry.wood && Math.random() < 0.4) {
      const spot = this.findOpenSpot(hall.x, hall.z, "quarry", team);
      if (spot && rivalCanInvest(this,team,"quarry")) this.placeBuilding("quarry", spot.x, spot.z, team);
    }

    if (!shared && growing && reserve > 700 && tr.wood > 50 && Math.random() < 0.45) {
      const homeType=preferredRivalHome(this,team);
      const wanted = rivalCanInvest(this,team,homeType), spot = wanted && !planHomeFloor(this,team) ? this.findOpenSpot(hall.x, hall.z, homeType, team) : null; // raise what stands before spreading out
      if (spot) this.placeBuilding(homeType, spot.x, spot.z, team);
    }
    // Hunger affects every person through tickPeople. Empty settlements are
    // abandoned by tickCommunities after a grace period, not random AI damage.

    if (reserve > 600 && stage >= 2 && !this.hasBld(team, "barracks") && tr.wood >= 40) {
      const spot = this.findOpenSpot(hall.x, hall.z, "barracks", team);
      if (spot && rivalCanInvest(this,team,"barracks")) this.placeBuilding("barracks", spot.x, spot.z, team);
    }

    prepareRivalDefense(this,team,reserve);

    tr.lastRaid -= 2;
    tr.intent = neighborIntent(this, team);
    // Pair activity owns dispatch; prevent a duplicate player-only party.
  }

  private homeLost=false;
  checkVictory() {
    if (this.state.ended) return;
    if (this.state.founding) return;
    if (this.popNow(0)===0) {
      // a town on another world is not the people: those at home live on, and so do towns out there when home is lost
      const away=this.state.away;if(away){if(away.lost===undefined){away.lost=this.state.time;this.banner(`Nobody is left alive at ${away.town.name}. Our people at home live on`,8);}return;}
      const kin=(this.state.future?.colonies??[]).find(c=>c.team===0&&c.people>=1);if(kin){if(!this.homeLost){this.homeLost=true;this.banner(`Nobody is left here. ${kin.name} lives on: go there from the map`,10);}return;}
      this.state.ended = "lose";
      this.state.endReason = collapseSummary(this.state);
      this.onSfx("lose");
      return;
    }
    const rivalsAlive = this.state.tribes
      .filter((t) => isRivalTeam(t.id))
      .filter((t) => t.alive).length;
    if (this.state.conquestAt!==undefined && this.state.time-this.state.conquestAt<2 && rivalsAlive === 0 && !this.state.units.some(u=>isRivalTeam(u.team)&&u.hp>0) && this.state.time > 120) {
      // A conquest is a milestone in a world where new societies can land.
      // Leave the clock running so the arrival review can fill the vacancy.
      if(this.state.civs){
        delete this.state.conquestAt;
        this.banner("The last rival has fallen · Your realm stands unchallenged",8);
        this.onSfx("win");
        return;
      }
      this.state.ended = "win";
      this.state.endReason = "The last rival hall has fallen. The island is yours.";
      this.onSfx("win");
      return;
    }
    // Prosperity is a milestone, not a reason to stop an evolving settlement.

  }

  currentObjective() {
    if (this.state.founding) return "Plant the hall beside a clump of berries or timber.";
    if (this.state.units.some((u) => u.team === 0 && u.emergency))
      return "Alarm: civilians seek shelter; armed residents defend";
    if (reserveSeconds(this) < 120) return "Food reserves are low — prioritize food in Village (L)";
    const planned=this.state.buildings.find(b=>b.team===0&&b.hp>0&&b.plannedCost&&!b.planPaused);
    if(planned)return `${BUILDINGS[planned.type].name} plan: ${planStatus(this,planned)} · Village (L)`;
    if(isStoneCamp(this.state))return stoneProgress(this,0).next;
    const fields = this.state.buildings.filter(
      (b) => b.team === 0 && b.type === "farm" && this.finished(b),
    );
    const season = calendar(this);
    if (!this.tribe(0).cultivated?.length) {
      if (foragersOn(this)&&!this.tribe(0).cropTrial&&!reasonToSow(this,0)) return wayNext(this,0,this.tribe(0).stoneStage??0);
      if (this.tribe(0).cropTrial) return "A resident is testing wild seeds — review the trial in Village (L)";
      if (Object.values(this.tribe(0).cropSamples||{}).some(n=>n>=trialSamples(this,0))) return "Seeds are home — an available resident will test cultivation automatically";
      return "Forage wild plants and bring seeds home before establishing fields";
    }
    if (!fields.length) return "Establish a farm for the seasonal harvest; keep foraging";
    if (season.phase === 0 && fields.some((b) => (b.crop?.planted || 0) < 1))
      return "Spring: sow your fields while food gatherers sustain the village";
    if (
      season.phase === 1 &&
      fields.some((b) => (b.crop?.planted || 0) > 0 && (b.crop?.tended || 0) < 1)
    )
      return "Summer: tend the fields and prepare storage";
    if (season.phase === 2 && fields.some((b) => (b.crop?.remaining || 0) > 0))
      return "Autumn: bring the harvest in before winter";
    if (!this.hasBld(0, "warehouse"))
      return "Build a storehouse to protect surplus food from spoilage";
    if (season.year === 0)
      return "Secure the first winter — review reserves and neighbors in Village (L)";
    const count = (type: BldType) =>
      this.state.buildings.filter((b) => b.type === type && b.team === 0 && b.hp > 0).length;
    if (this.popNow(0) < 6)
      return "Build food reserves and welcome migrants to grow the village";
    if (count("farm") < 1) return "Build a Farm  " + count("farm") + "/1";
    if (count("dock") < 1) return "Fishing Dock — put it on the white posts by the water";
    if (count("quarry") < 1)
      return "Raise a Quarry on a grey outcrop (logs only) — then people haul stone";
    if (this.tribe(0).age < 1) return "Build a surplus and advance to Bronze before forming a standing army";
    if (count("barracks") < 1) return "Raise a Barracks to equip existing adults";
    const spears = this.state.units.filter(
      (u) => u.team === 0 && u.type === "spearman" && u.hp > 0,
    ).length;
    if (spears < 2) return "Drill adult residents for defense; training takes time away from village work";
    if (this.tribe(0).age < 1) return "Advance to Bronze — copper for swordsmen";
    if (count("forge") < 1) return "Raise a Forge near copper";
    if (this.tribe(0).age < 2) return "Advance to the Iron Age";
    if (this.tribe(0).age < 3) return "Reach the Classical Age";
    if (this.tribe(0).age < 4) return "Reach the Medieval Age";
    if (this.tribe(0).age < 5) return "Found the Renaissance";
    const pop = this.popNow(0);
    if (pop < 28) return "Grow the realm  " + pop + "/28";
    const fighters = this.state.units.filter(
      (u) => u.team === 0 && u.hp > 0 && u.type !== "worker" && u.type !== "leader",
    ).length;
    if (fighters < 8) return "Field eight soldiers  " + fighters + "/8";
    return "Your realm is established — keep developing, trading and exploring";
  }

  seasonMix(): SeasonMix {
    const start = 6 * 3600 + 42 * 60;
    const t = start + this.state.time * DAY_RATE;
    const yearSeconds = yearSecondsOf(this.state),yearFrac = (this.state.time % yearSeconds) / yearSeconds;
    const w = (center: number) => {
      let d = Math.abs(yearFrac - center);
      if (d > 0.5) d = 1 - d;
      const full = 0.08;
      const zero = 0.22;
      if (d >= zero) return 0;
      if (d <= full) return 1;
      return 1 - (d - full) / (zero - full);
    };
    let spring = w(0.125);
    let summer = w(0.375);
    let autumn = w(0.625);
    let winter = this.state.time < yearSeconds / 4 ? 0 : w(0.875);
    const s = spring + summer + autumn + winter || 1;
    spring /= s;
    summer /= s;
    autumn /= s;
    winter /= s;
    const name = calendar(this).name as SeasonMix["name"];
    // Snow lies where it fell and as long as it is cold (winterWeather.ts); heights stay white through the winter.
    const snow = (this.state.worldOptions?.region??this.state.worldOptions?.preset)==='desert'?0:Math.max(this.state.snow??0,winter*WINTER_RULES.heights);
    return { name, spring, summer, autumn, winter, snow, yearFrac };
  }

  clockState() {
    const start = 6 * 3600 + 42 * 60;
    const t = start + this.state.time * DAY_RATE;
    const day = 1 + Math.floor(this.state.time * DAY_RATE / 86400);
    const tod = this.dayPhase()*86400;
    const h = Math.floor(tod / 3600);
    const m = Math.floor((tod % 3600) / 60);
    const hh = (h < 10 ? "0" : "") + h;
    const mm = (m < 10 ? "0" : "") + m;
    const sun=this.daylight(),hour=tod/3600;
    let period = "Night";
    if(hour>=sun.sunrise&&hour<sun.sunset){
      period=hour<sun.sunrise+1?"Dawn":hour>=sun.sunset-1?"Dusk":hour<12?"Morning":"Afternoon";
    }
    const sn = this.seasonMix();
    const names: Record<Weather, string> = {
      clear: "Clear",
      mist: "Sea mist",
      rain: "Rain",
      storm: "Storm",
      frost: "Hard frost",
      golden: "Golden haze",
      flood: "Flood",
      drought: "Drought",
    };
    const temps: Record<Weather, number> = {
      clear: 0,
      mist: -3,
      rain: -2,
      storm: -5,
      frost: -8,
      golden: 2,
      flood: -1,
      drought: 4,
    };
    const base = sn.spring * 12 + sn.summer * 21 + sn.autumn * 10 + sn.winter * 0;
    const yc = yearClimate(this.state.seed, Math.floor(this.state.time / yearSecondsOf(this.state)));
    let temp = Math.round(base + yc.offset + yc.amplitude * 10.5 * (sn.summer - sn.winter) + spellTemperature(this.state,sn.winter) + (temps[this.state.weather] ?? 0));
    if (h < 6 || h > 21) temp -= 3;
    if((this.state.worldOptions?.region??this.state.worldOptions?.preset)==='desert'){
      temp=desertTemperature(this.state.seed,this.state.time,yearSecondsOf(this.state),this.state.weather,this.world.mapgen?.seaTemperatureC,hour);
      names.golden='Hot wind';
    }
    temp=Math.round(difficultyTemperature(this,temp));
    if(this.state.away?.warm!==undefined)temp=Math.round(this.state.away.warm+(h<6||h>21?-60:Math.sin((h-6)/15*Math.PI)*18-18)); // no air, or too much of it: the ground's own cold and heat
    let weather = names[this.state.weather] || "Clear";
    if(snowing(this))weather=this.state.weather==="storm"?"Blizzard":"Snow";
    else if(sn.winter>.5&&this.state.weather==="mist")weather="Grey";
    else if(sn.winter>.5&&this.state.weather==="rain")weather="Rain, thaw";
    return {
      day,
      time: hh + ":" + mm,
      daylight: `Sunrise ${solarTimeLabel(sun.sunrise)} · Sunset ${solarTimeLabel(sun.sunset)}`,
      period,
      weather: weather + " · " + temp + "°C",
      season: sn.name,
    };
  }

  dayPhase() {
    const long=this.state.away?dayStretch(this.state):1;return pacedSolarHour(this.state.time/long,DAY_RATE,this.state.time/long,yearSecondsOf(this.state))/24;
  }

  daylight() {return daylightAt(this.state.time,45,yearSecondsOf(this.state));}

  isNight() {
    const hour = this.dayPhase() * 24,sun=this.daylight();
    return hour < sun.sunrise || hour >= sun.sunset;
  }

  nearTorch(x: number, z: number, team: number) {
    if (team === 0 && isLit(this, x, z, 0)) return true;
    if (this.state.ladderF === 1 && electricLit(this, x, z, team)) return true; // ELEC1: arc lamps on the grid
    for (const b of this.state.buildings) {
      if (b.hp <= 0 || b.team !== team || !this.finished(b)) continue;
      if (
        b.type !== "townhall" &&
        b.type !== "hut" && b.type !== "house" &&
        b.type !== "watchtower" &&
        b.type !== "keep" &&
        b.type !== "lumber" &&
        b.type !== "barracks"
      )
        continue;
      if (Math.hypot(b.x - x, b.z - z) < 16) return true;
    }
    return false;
  }

  stockCap(team = 0) {
    let cap: number = FOOD_ROOM.camp;
    if (team === 0 && ageHas(this.state,0,'econ')) cap += 220;
    if (team === 0 && hasTradition(this, "winter-stores")) cap += 80;
    for (const b of this.state.buildings) {
      if (b.team !== team || b.hp<=0 || !this.finished(b)) continue;
      cap += buildingFoodRoom(b);
      if(b.type==='dock'&&this.state.naval?.ports.some(p=>p.dockId===b.id&&p.works.warehouse))cap+=FOOD_ROOM.quay;
    }
    return cap * yearScaleOf(this.state); // a longer year needs proportionally more stored food, so storage protects proportionally more
  }

  prestigeBreakdown(viewer=0,subject=0){return gamePrestigeView(this,viewer,subject);}
  prestige() {return Math.round(this.prestigeBreakdown().total??0);}

  bankTrade(give: ResKind, get: ResKind) {
    const partner = this.pickTradeRival();
    if (!partner) { this.banner("Explore to find a willing trading partner", 3); return; }
    proposeShipment(this, partner.id, give, get, 20);
  }

  tickLumber() {
    for (const b of this.state.buildings) {
      if (b.type !== "lumber" || !this.finished(b)) continue;
      if(b.reclaimed){b.hp=0;if(this.state.selBld===b)this.clearSelect();this.workBoard.reset();continue;}
      // PERF2: only whether any live tree stands within reach matters, so the bucket grid answers it without reading every tree
      const live = scanNodesIn(this.state.trees, b.x - LUMBER_R, b.x + LUMBER_R, b.z - LUMBER_R, b.z + LUMBER_R, n => !(n.amount <= 0 && !n.planted) && Math.hypot(n.x - b.x, n.z - b.z) <= LUMBER_R);
      if (live) continue;
      b.reclaimed = true;b.hp=0;
      if(this.state.selBld===b)this.clearSelect();
      this.workBoard.reset();
      const back = Math.round((BUILDINGS.lumber.wood || 16) * 0.75);
      this.tribe(b.team).wood += back;
      if (b.team === 0) {
        this.addFloater(b.x, b.y + 3, b.z, "+" + back + " logs", "#c4e0a8");
        this.banner("The stand is spent — " + back + " logs return. Raise a new camp.", 2.4);
      }
    }
  }

  /** A step begun and not yet finished: the live game may spread one over two pictures (frameSimulation.ts). Whoever asks for the next, or for the world through the engine, gets it finished first. */
  private openStep:Generator<void,void>|null=null;
  private stepBusy=false;
  get stepOpen(){return !!this.openStep&&!this.stepBusy;}
  beginStep(dt:number){this.finishStep();this.openStep=this.stepParts(dt);}
  /** Work on the open step until told to stop. True when it is finished. */
  moreOfStep(stop:()=>boolean):boolean{
    const step=this.openStep;if(!step||this.stepBusy)return true;
    this.stepBusy=true;let done=false;
    try{while(!(done=!!step.next().done))if(stop())break;}catch(error){done=true;throw error;}finally{this.stepBusy=false;if(done)this.openStep=null;}
    return done;
  }
  finishStep(){this.moreOfStep(()=>false);}
  step(dt: number, phaseProfile?:SimulationPhaseProfile) {
    this.finishStep();
    for(const part of this.stepParts(dt,phaseProfile))void part;
  }
  /** The world is taking its own turn: what is laid out now, a people lays out for itself. */
  private ticking=false;
  private *stepParts(dt: number, phaseProfile?:SimulationPhaseProfile):Generator<void,void> {
    if (!this.started) return;
    // Preserve 16x movement and combat limits even when fast-forwarding.
    const slices=Math.max(1,simulationSpeed(this.state.speed)/16);
    for(let i=0;i<slices;i++){
      this.ticking=true;try{yield* this.stepSlice(dt/slices,phaseProfile);}finally{this.ticking=false;}
      if(this.state.paused||this.state.ended)break;
    }
  }

  /** Routes are needed per second of the world's time and per person, not per frame: four a tick left a village of 300 at 16x standing in its fields. */
  beginFieldRoutes(sdt:number){
    const walkers=this.state.units.length;this.navBudget=Math.min(NAV_LIMIT,Math.max(4,Math.round(walkers*sdt*NAV_PER_PERSON_SECOND)));this.directBudget=Math.max(48,Math.round(walkers*sdt*.5));
    this.navLate=0;for(const [id,since] of this.navWaiting)if(since>this.state.time||this.state.time-since>60)this.navWaiting.delete(id);else if(this.state.time-since>=NAV_PATIENCE)this.navLate++;
    this.navHeld=Math.min(this.navLate,Math.floor(this.navBudget*.75));
  }
  /** Everyone alive takes their turn, with the same shared look-ups as in a village. */
  eachFieldActor(act:(u:Unit)=>void){
    beginPrisonerGuardQueries(this);beginBuildingQueries(this);beginDefenseNeighbors(this);beginSharedRoutes(this);this.workBoard.beginResidentTurns();
    // Who strikes first changes from tick to tick, so that neither side always has the first blow.
    const turn=(this.fieldTurn^=1)?[...this.state.units].reverse():this.state.units;
    try{for(const u of turn){
      if(u.hp<=0)continue;u.shelterId=undefined;u.vx=0;u.vz=0;
      if(u.stuckT>=5)recoverGroundedActor(this,u);
      try{act(u);}catch(error){this.reportSimulationError(`unit ${u.id}`,error);}finally{updateDefenseNeighbors(this,u);}
    }}finally{this.workBoard.endResidentTurns();endPrisonerGuardQueries(this);endBuildingQueries(this);endDefenseNeighbors(this);endSharedRoutes(this);}
  }

  /** One slice of the world. It may be left at any `yield` and taken up again in the next picture; nothing may change the world in between. */
  private calmTurn=0;
  private *stepSlice(dt:number,phaseProfile?:SimulationPhaseProfile):Generator<void,void>{
    const phases=phaseProfile?.begin();
    beginFoodDemandTick(this);
    try {
    const spd = simulationSpeed(this.state.speed);
    const nightMul = this.isNight()?1.6:1;
    const sdt = this.state.paused || this.state.ended ? 0 : Math.min(dt * spd * nightMul, spd >= 16 ? 0.85 : spd >= 8 ? 0.5 : 0.34);
    phases?.mark('navigation');
    if (this.state.walkDirty) this.rebuildWalk();

    if(this.fieldOnly){try{stepField(this,sdt);}catch(error){this.reportSimulationError('field',error);}}
    phases?.mark('geography');
    if(!this.fieldOnly)advanceGeographicInfluence(this);
    if (sdt > 0 && !this.fieldOnly) {
      this.beginFieldRoutes(sdt);
      try {
        beginSettlementDemographics(this);
        this.state.time += sdt;
        advanceRulers(this); // Claude rulers lane: no-op unless worldOptions.rulersVersion===1
        advanceGovernance(this, sdt);
        advanceSkillDay(this); // per-person skills: one batch per sim day, no-op without state.skillModel
        yield* extensionTickParts(this, sdt); // extensions.ts registry (methods, realm, ...): no-op when nothing is registered
        reconcileSiegeRams(this);
        updateSeasonReports(this);
        phases?.mark('production');
        yield;
        tickFibre(this);
        tickClay(this);
        tickCopperStudies(this);
        tickArmorRepairs(this);
        tickGarmentRepairs(this);
        if(Math.floor(this.state.time/5)!==Math.floor((this.state.time-sdt)/5))updateStoneStages(this);
        reviewArmorRequests(this);tickArmourers(this);
        serveBatchOrders(this);
        tickProduction(this,sdt);
        tickWildCraft(this,sdt);
        tickBuildingMaintenance(this,sdt);
        for(const team of this.state.tribes)reviewAutomaticFoodProcessing(this,team.id);
        foodGuardPullHands(this);
        tickTradedTeaching(this);
        tickProductionLessons(this);
        tickObservedMethods(this);
        tickPracticalHelpers(this);
        tickVillageDefense(this);
        yield;phases?.mark('missions');
        tickSocietyMissionNeeds(this,sdt);
        tickCoastalTrade(this,sdt);
        tickRegionalPressing(this);tickTinLodes(this);tickLadderGoods(this);tickAge6Goods(this);tickRivalSteel(this);
        tickSnares(this);tickHens(this);tickFlint(this);
        tickWillingMigrants(this);
        if(Math.floor(this.state.time)!==Math.floor(this.state.time-sdt))tickNewcomers(this);
        tickVineyards(this);
        tickRivalCoinage(this);
        reviewCoastalTrade(this);
        tickCampRelocation(this,sdt);
        tickRivalActivity(this);
        reconcileTradeReservations(this);
        yield;phases?.mark('construction');
        updateConstructionQueues(this);
        reconcileConstructionWorkers(this);
        reconcileFarmToolOwnership(this);
        reviewPlayerToolUpkeep(this);
        reviewStandingQuarries(this);
        for(const u of this.state.units){
          const job=u.nextManualJob;if(!job||u.hp<=0||u.prisoner||productionOwnershipIssue(this,u)||wildOrderIssue(this,u)||fibreOrderIssue(u))continue;
          const selected=this.state.units.filter(p=>p.selected);
          for(const p of selected)p.selected=false;u.selected=true;
          this.assignJob(job);u.selected=false;for(const p of selected)p.selected=true;
        }
        reconcileTreeWorkers(this);
        shareLocalTransport(this);
        fundConstructionPlans(this);tickGrowth(this);tickWallGang(this);watchWorkplaces(this);
        reviewSitePreparations(this);
        tickGates(this);
        if(this.state.walkDirty)this.rebuildWalk();
        for (const b of this.state.buildings)
          if (b.type === "farm" && this.finished(b)) {
            const c=crop(this,b);
            if(calendar(this).phase<2)c.water=(this.state.worldOptions?.region??this.state.worldOptions?.preset)==='desert'
              ? desertFieldWater(this,c.water??1,effectiveDroughtWater(this,b),sdt)
              : Math.max(.35,Math.min(1,(c.water??1)+
              (this.state.weather==="drought" ? -(1-effectiveDroughtWater(this,b))*sdt/600 : sdt/(this.state.weather==="rain"?300:1800))));
          }
        for (const tr of this.state.tribes) {
          if (tr.tradeCd > 0) tr.tradeCd = Math.max(0, tr.tradeCd - sdt);
        }
        yield;phases?.mark('people');
        beginPrisonerGuardQueries(this);beginBuildingQueries(this);beginDefenseNeighbors(this);beginSharedRoutes(this);
        this.workBoard.beginResidentTurns();let turns=0;
        const tick=sdt,calm=calmTurns(this,tick);this.calmTurn^=1;
        for (const u of this.state.units) {
          // in a big world whoever is out of sight or stands at his work takes every other turn, twice as long
          const late=calm&&restsThisTurn(this,u,this.calmTurn,tick);if(late){if((++turns&3)===0)yield;continue;}
          const sdt=calm?turnLength(u,tick):tick;
          if(u.draftCartOrder||u.draftCartPartner)draftCartAI(this,u,0);
          if(u.packPastureOrder)packPastureAI(this,u,0);
          if (u.hp <= 0) continue;
          u.shelterId=undefined;
          u.vx = 0;
          u.vz = 0;
          beginCommandActor(this,u);
          try {
            if(finishRaidEscortAtCamp(this,u))continue;
            if(raiderRetaliationAI(this,u,sdt))continue;
            if(u.boat&&u.homeCamp!==undefined&&pirateAI(this,u,sdt))continue;
            if(u.frontierArrival&&u.seaRaid&&!u.prisoner){
              delete u.hullRecovery;delete u.seaRaidReturn;
              if(frontierArrivalAI(this,u,sdt)||seaRaidAI(this,u,sdt))continue;
            }
            if(hullLossRecoveryAI(this,u,sdt))continue;
            if(u.stuckT>=5||Math.floor(this.state.time+u.id%5)!==Math.floor(this.state.time-sdt+u.id%5))recoverGroundedActor(this,u);
            if(prisonerAI(this,u,sdt))continue;
            if(flightAI(this,u,sdt)||trainAI(this,u,sdt))continue;
            const told=u.team===0&&!this.fieldOnly?keepToOrder(this,u):null;
            if(battleAI(this,u,sdt))continue;
            if(told==='stay'){this.combatAI(u,sdt);continue;}
            if(told==='fight'){if(strikeTogether(this,u)||storeLootAI(this,u,sdt))continue;if(u.order==='attack'||u.order==='attackmove'||u.playerTactical){this.combatAI(u,sdt);continue;}}
            if(seaRaiderReturnAI(this,u,sdt))continue;
            if(riverboatAI(this,u,sdt))continue;
            breakRustlingAtContact(this,u);
            if (!told&&emergencyResponse(this, u, sdt)) {
              cancelMethodRecordPickup(this,u,'Record pickup stopped — this resident is answering a local alarm');
              cancelTownEquipment(this,u,'Equipment collection stopped — responding to the local alarm');
              cancelMethodRecordTrade(this,u,'Record purchase stopped — this resident is answering a local alarm');
              continue;
            }
            if((u as Unit&{rustling?:number}).rustling!==undefined&&rustlerAI(this,u,sdt))continue;
            if((u.prowl||u.nab)&&nightRaidAI(this,u,sdt))continue;
            if(methodRecordTradeAI(this,u,sdt))continue;
            if(methodRecordPickupAI(this,u,sdt))continue;
            if(navalWorkerCommitted(this,u))continue;
            if(shipBuilderCommitted(this,u))continue;
            if(roadCrewAI(this,u,sdt))continue;
            if(coastalTradeAI(this,u,sdt))continue;
            if(homeUseAI(this,u,sdt))continue;
            if(fireWarmingAI(this,u,sdt))continue;
            if(siegeRamAI(this,u,sdt))continue;
            if(queuedExplorationAI(this,u,sdt))continue;
            herderAI(this,u);
            if(fibreAI(this,u,sdt))continue;
            if(clayAI(this,u,sdt))continue;
            if(practicalHelperAI(this,u,sdt))continue;
            if(tradedTeachingAI(this,u,sdt))continue;
            if(productionApprenticeAI(this,u,sdt))continue;
            if(armorRepairAI(this,u,sdt))continue;
            if(garmentRepairAI(this,u,sdt))continue;
            // Keep the paid parcel with its maker until the weapon is physically returned.
            if(!u.demobilizing&&productionAI(this,u,sdt))continue;
            if(campRelocationAI(this,u,sdt))continue;
            if(seasonCampAI(this,u,sdt))continue;
            if(strikeTogether(this,u))continue;
            if(societyMissionAI(this,u,sdt))continue;
            if(captureIntentAI(this,u,sdt))continue;
            if(occupationActorAI(this,u,sdt))continue;
            if (massRaidAI(this,u,sdt)) continue;
            if (!told&&demobilizationAI(this,u,sdt)) continue;
            recoverCaravanEquipment(this,u);
            if(u.recalled){this.workerAI(u,sdt);continue;}
            if(tributeJourneyAI(this,u,sdt))continue;
            if(escortAI(this,u,sdt))continue;
            guardDutyAI(this,u,sdt);
            if(waitForTradeEscort(this,u)||waitForCaravan(this,u))continue;
            if(raidLootAI(this,u,sdt))continue;
            if(storeLootAI(this,u,sdt))continue;
            if(campLootAI(this,u,sdt))continue;
            if(u.societyMissionId&&(u.order==='attack'||u.order==='attackmove')){this.combatAI(u,sdt);continue;}
            if(u.team!==3 && u.order==="return" && u.carry>0){this.workerAI(u,sdt);continue;}
            if(henTripAI(this,u,sdt))continue;
            if(expeditionAI(this,u,sdt))continue;
            if(u.order==='explore'){this.workerAI(u,sdt);continue;}
            if(routineRest(this,u,sdt))continue;
            if(playerRecruitAI(this,u,sdt))continue;
            if(armorRequestAI(this,u,sdt))continue;
            if(townEquipmentAI(this,u,sdt))continue;
            if(sitePreparationAI(this,u,sdt))continue;
            if(u.drill!=null&&(u.team===0||u.standingGuard)){this.drillAI(u,sdt);continue;}
            // Armed citizens keep their equipment while fulfilling an explicit shipment.
            if(u.visit||(u.order==="trade"&&u.trade)){this.workerAI(u,sdt);continue;}
            if (u.team !== 0 && u.type === "worker") this.workerAI(u, sdt);
            else if (u.team !== 0) this.barbarianAI(u, sdt);
            else if (u.type === "worker" || (u.militia&&u.huntOnly&&["idle","gather","explore","return"].includes(u.order))) {
              if (u.order === "attack" || u.order === "attackmove" || u.playerTactical&&u.order==="move") this.combatAI(u, sdt);
              else this.workerAI(u, sdt);
            } else if(u.weaponWork&&u.order==='hold'&&weaponWorkAI(this,u,sdt)){/* armed citizen at the bench */}
            else this.combatAI(u, sdt);
          } catch (error) {
            this.reportSimulationError(`unit ${u.id}`,error);
          } finally {
            endCommandActor(this,u,sdt);
            updateDefenseNeighbors(this,u);
          }
          if((++turns&3)===0)yield;
        }
        this.workBoard.endResidentTurns();
        endPrisonerGuardQueries(this);endBuildingQueries(this);endDefenseNeighbors(this);endSharedRoutes(this);
        yield;phases?.mark('combat');
        tickRivalActivity(this);
        tickOccupation(this,sdt);
        syncRiverboats(this,sdt);tickBoatFishing(this,sdt);
        // Crowd separation only moves residents; revalidate/reuse the static
        // building broadphase for its repeated canStep collision checks.
        beginBuildingQueries(this);
        try {this.separate(sdt);} finally {endBuildingQueries(this);}
        tickFormations(this,sdt);tickBattle(this,sdt);tickFightCues(this);
        tickGuardDuties(this);
        tickArmingCall(this);tickArmsSupply(this,spareHand);tickFallenArrows(this);tickSpoils(this);tickCalledUp(this,autoGuardWanted);
        tickSquads(this);
        tickFocusMode(this);
        tickLighting(this,sdt);
        tickPower(this,sdt);
        tickRaidReports(this,sdt);
        tickTransit(this,sdt);
        tickCompanies(this,sdt);
        tickNaval(this,sdt);tickSea(this,sdt);
        this.updateProjectiles(sdt);
        this.updateTraining(sdt);
        this.updateTowers(sdt);
        this.tickEvents(sdt);
        this.tickMarket(sdt);
        this.tickRaiders(sdt);
        this.tickSea(sdt);
        this.defendHome(0);
        if ((this.state.time | 0) % 2 === 0) {
          for(const tr of this.state.tribes)if(isRivalTeam(tr.id)&&tr.alive)this.defendHome(tr.id);
        }
        yield;phases?.mark('ecology');
        const huntingObstacles=this.tickWildlife(sdt);
        this.updateProjectiles(sdt,true,huntingObstacles);
        tickHousing(this,sdt);
        tickHusbandry(this,sdt);
        tickPackAnimals(this,sdt);
        tickGoatSearchOrders(this);
        tickCommunities(this,sdt);
        tickScouts(this,sdt);
        fadeTrails(this,sdt);
        tickRouteWear(this,sdt);tickWaystations(this,sdt);tickWonders(this,sdt);
        tickVisitors(this,sdt);
        tickTradeParties(this,sdt);tickExplorationParties(this,sdt);tickPlayerSeaVoyages(this,sdt);tickDockStaffing(this);
        yield;phases?.mark('economy');
        this.tickRoutes(sdt);
        tickTradeFocus(this);
        tickBackToWork(this);familiesMove(this,0);tickAutoTrade(this);tickHallPlans(this);tickFamineAid(this);tickAutoFarmTools(this);tickHomes(this);tickAutoWorks(this);
        if(Math.floor(this.state.time/20)!==Math.floor((this.state.time-sdt)/20))rotateFields(this,0);
        if(Math.floor(this.state.time)!==Math.floor(this.state.time-sdt)){
          tickAutomaticCultivation(this);reviewSeasonalFields(this);tickAdvisors(this);reviewStandingGuard(this);
          if(this.state.fullAutonomy){
            tickCouncil(this);
            planAutoGrowth(this,0);
            planPlayerFoodField(this);
          }else{planPlayerFoodField(this);planAutoGrowth(this,0);}
          planFieldKit(this);
          tickAutoDefence(this,0);if(!urgentFoodResponse(this)){tickAutoClothing(this);tickAutoWool(this);tickAutoFlint(this);tickAutoBronze(this);planPlayerQuarry(this);}tickIdleRescue(this);}
        this.tickHarvest();
        this.tickRegions();
        this.tickLumber();
        this.tickYields(sdt);
        tickDomesticUnrest(this);
        tickFoodWarnings(this);
        spoilRuinSupplies(this,sdt);
        for (const b of this.state.buildings) {
          if (b.type === "townhall" && this.state.buildingMaintenanceVersion===undefined && !b.maintenance && b.hp > 0 && b.hp < b.maxHp)
            b.hp = Math.min(b.maxHp, b.hp + 8 * sdt);
        }
        yield;phases?.mark('society');
        this.tickInfluence(sdt);
        tickFrontiers(this);
        this.tickRegen(sdt);
        this.tickPeople(sdt);
        tickSurvival(this,sdt);
        tickCaptivity(this,sdt);tickNightRaids(this);if(this.state.ladders)tickLadders(this,sdt);
        yield;phases?.mark('observation');
        this.updateVision(sdt);
        tickPrestigeEvidence(this,geographicInfluenceDiagnostics(this,0).paintReady);
        tickEncounters(this);
        if (Math.floor(this.state.time) !== Math.floor(this.state.time-sdt)) tickPeace(this);
        if (Math.floor(this.state.time) !== Math.floor(this.state.time - sdt)) recordDiscoveries(this);
        yield;phases?.mark('rivals');
        for (let i = 1; i < this.state.tribes.length; i++) {this.rivalTick(i, sdt);yield;}
        tickRivalConquest(this); // may swap this.state (whole-society handover), so it runs after every rival has had its turn

        yield;phases?.mark('reconciliation');
        reconcileTradeReservations(this);
        reconcileHaulageProjects(this);
        for (const u of this.state.units) if (u.hp <= 0) {recordSettlementDeath(this,u);finishCampTrip(this,u);finishRaidPlan(this,u,'lost');recordPrisonerDeath(this,u);cancelMethodRecordPickup(this,u);releaseDraftCart(this,u);releasePackAnimal(this,u);this.paths.delete(u.id);}
        tickRivalActivity(this);
        tickCoastalTrade(this,0);
        tickScoutProvisions(this,0);
        reconcileFibreDeaths(this);
        tickTradeIntel(this);
        tickPracticalHelpers(this);
        tickCopperStudies(this);
        tickArmorRepairs(this);
        tickGarmentRepairs(this);
        tickProduction(this,0);
        tickBuildingMaintenance(this,0);
        tickCampRelocation(this,0);
        reconcilePenWater(this);
        reconcileWaterCargoEvidence(this);
        reconcileArmorHolders(this);
        reconcileSiegeRams(this);
        tickStolenCargo(this,0);
        reconcileFarmToolCargo(this);
        reconcileTownEquipment(this);
        reconcileMethodRecords(this);
        reconcileMethodRecordTrades(this);
        reconcileWeaponCargo(this);
        recordCampaign(this);
        {const why=reportDeaths(this);if(why)this.banner(why,6);}
        let departed: Set<Unit> | undefined;
        this.state.units = this.state.units.filter((u) => {
          if(u.hp>0)return true;
          // Reconciliation itself may have killed someone since the earlier
          // pass; the saved once-only witness also protects retained bodies.
          recordSettlementDeath(this,u);layToRest(this,u);
          if(wildBodyMustRemain(u)||cargoBodyMustRemain(u)||farmToolBodyMustRemain(u)||u.weaponCargo)return true;
          (departed??=new Set()).add(u);
          return false;
        });
        if(departed)this.clearDepartedTargets(departed);
        observeSettlementDemographics(this,this.state.time-sdt);
        tickRaidDefense(this);
        finishCommandFrame(this,sdt);
        this.checkVictory();
        if(this.state.ended)recordCampaign(this);
      } catch (err) {
        this.workBoard.endResidentTurns();
        endPrisonerGuardQueries(this);endBuildingQueries(this);endDefenseNeighbors(this);endSharedRoutes(this);
        this.reportSimulationError("world",err);
      }
    }

    phases?.mark('effects');
    const vdt = Math.min(dt, 0.05);
    for (let i = this.state.particles.length - 1; i >= 0; i--) {
      const p = this.state.particles[i];
      p.life -= vdt;
      p.x += p.vx * vdt;
      p.y += p.vy * vdt;
      p.z += p.vz * vdt;
      p.vy -= 8 * vdt;
      if (p.life <= 0) this.state.particles.splice(i, 1);
    }
    for (let i = this.state.floaters.length - 1; i >= 0; i--) {
      const f = this.state.floaters[i];
      f.life -= vdt;
      f.y += 1.2 * vdt;
      if (f.life <= 0) this.state.floaters.splice(i, 1);
    }
    if (this.state.bannerT > 0) {
      this.state.bannerT -= vdt;
      if (this.state.bannerT <= 0) this.state.banner = "";
    }
    } finally { endFoodDemandTick(this); phases?.end(); }
  }

  entityAt(x: number, z: number): Unit | Building | null {
    let bestU: Unit | null = null;
    let bd = 2.0;
    for (const u of this.state.units) {
      if (u.hp <= 0 || u.shelterId || (u.team !== 0 && !this.visibleAt(u.x, u.z))) continue;
      const d = Math.hypot(u.x - x, u.z - z);
      if (d < bd) {
        bd = d;
        bestU = u;
      }
    }
    for (const b of this.state.buildings) {
      if (b.hp <= 0 || (b.team !== 0 && !this.visibleAt(b.x, b.z))) continue;
      if (Math.abs(b.x - x) < b.w * 0.55 && Math.abs(b.z - z) < b.d * 0.55)
        return bestU && bd < 1.2 ? bestU : b;
    }
    return bestU;
  }

  snapshot(): HudSnapshot {
    const t = this.tribe(0) || {
      food: 0,
      wood: 0,
      stone: 0,
      age: 0,
      name: "",
      color: "",
      alive: true,
      id: 0,
      short: "",
      aggro: 0,
      expand: 0,
      tech: 0,
      lastRaid: 0,
      thinkT: 0,
      hostile: false,
      tradeCd: 0,
    };
    const ck = this.clockState();
    const units = this.selectedUnits();
    const workers=units.filter(u=>civilianWorkEligible(this,u));
    let selection: HudSnapshot["selection"] = {
      name: "No selection",
      info: "C: people · B: buildings · H: controls",
      hp: 0,
      maxHp: 1,
      kind: "none",
    };
    if (units.length > 1) {
      selection = {
        name: units.length + " people",
        info: units.map((u) => UNITS[u.type]?.name || u.type).join(", "),
        hp: units.reduce((s, u) => s + u.hp, 0),
        maxHp: units.reduce((s, u) => s + u.maxHp, 0),
        kind: "units",
        type: units[0].type,
        team: 0,
        job:
          units.some((u) => u.drill != null)
            ? "drill"
            : workers[0]?.type === "worker" && workers[0].order === "hold"
              ? "hold"
              : (workers[0]?.job ?? null),
      };
    } else if (units.length === 1) {
      const u = units[0];
      const info = u.coastalCommissionId || u.coastalVoyageId || u.societyMissionId || u.productionProjectId || u.exploreAfterDelivery || u.campMoveId || u.seasonCampId || u.contactDemand || u.contactAttackTargetId!==undefined || u.farmToolWork || u.haulageWork || u.weaponWork || u.studyCrop || u.expedition || u.scout || u.foundingJourney || /^(Sleeping|Sheltering|Seeking shelter)/.test(u.workReason || "")
        ? u.workReason || "Traveling"
        : u.emergency||u.demobilizing
        ? u.workReason || "Responding to danger"
        : u.order === "idle" && u.type === "worker"
          ? u.workReason || "Looking for useful work"
          : u.order === "build"
            ? "Raising a building"
            : u.order === "gather"
              ? (u.workReason || "Gathering " + (u.job === "food" ? "food" : u.job || ""))
              : u.order === "return"
                ? "Returning"
                : u.order === "attack"
                  ? "Attacking"
                  : u.order === "move"
                    ? "Moving"
                    : u.order === "attackmove"
                      ? "Advance"
                      : u.order === "trade"
                        ? "Trading"
                        : u.order === "explore"
                          ? "Exploring"
                          : u.order === "hold"
                            ? "Resting"
                            : u.type === "worker"
                              ? "Working"
                              : "Ready — right-click to fight";
      const cap = carryingCapacity(u,u.carryType||"wood");
      selection = {
        name: (isDependent(this, u) ? "Young " : "") + personName(u),
        info: (u.fullWeaponKit?"Bow · Spear · Short sword · ":"") + (u.expedition ? `${info} · journey food ${u.expedition.food.toFixed(1)}` : info) + ` · fatigue ${Math.round((u.fatigue||0)*100)}%` + (u.enslavedFrom!==undefined?` · captive · resistance ${Math.round(u.captivityUnrest||0)}%`:"") + (u.haulage?` · ${u.motor!==undefined?lorryName(this.tribe(u.team).age):HAULAGE[u.haulage].name}`:"") + (u.farmTool?` · ${FARM_TOOLS[u.farmTool].name}`:""),
        hp: u.hp,
        maxHp: u.maxHp,
        kind: "unit",
        type: u.type,
        team: u.team,
        skills: u.team===0?personSkillCard(this,u):undefined,
        carry: u.carry > 0 && u.carryType ? (u.carryType==="food"?Object.entries(carriedFoodLots(u)).map(([k,n])=>`${Math.max(1,Math.round(n))} ${k}`).join(" · "):u.carryType+" "+Math.max(1,Math.round(u.carry))) + "/" + cap : "",
        job: u.order === "hold" ? "hold" : u.job,
      };
    } else if (this.state.selBld && this.state.selBld.hp > 0) {
      const b = this.state.selBld;
      let info = b.ownCamp ? "Tents, a store and the people who live here. Six who stay can make it a town." : b.raiderCamp ? "Raiders live here and rob the paths nearby. Clear the camp and the raids from here stop." : BUILDINGS[b.type]?.hint || "";
      if(b.type==="farm"&&this.finished(b))info="Seasonal field";
      if(b.type==="henhouse"&&this.finished(b))info=henReport(this,b);
      if(b.type==="warehouse"&&this.finished(b))info="Protected storage and deliveries";
      if(b.expansion)info+=" · "+expansionStatus(this,b);
      if(b.type==="dock"&&this.finished(b))info+=" · "+fishingReport(this,b);
      if(b.type==="bridge"&&b.bridge)info+=` · ${Math.hypot(b.bridge.bx-b.bridge.ax,b.bridge.bz-b.bridge.az).toFixed(1)} m crossing · ${this.finished(b)?"open to people and cargo":"builders work from either reachable bank"}`;
      if(b.type==="quarry"&&this.finished(b))info+=" · "+quarryReport(this,b);
      if(b.type==="cornerstone"&&this.finished(b)&&b.team===0)info+=" · "+frontierReport(this,b);
      if((b.type==="watermill"||b.type==="windmill")&&this.finished(b))info+=" · "+millSummary(this,b); // Grok T4: live mill power
      if(this.state.ladderF===1&&this.finished(b))info+=gridSummary(this,b); // ELEC1: live grid supply and draw
      if (b.build < 1)
        info = b.plannedCost ? "Plan · "+planStatus(this,b) : "Raising " + Math.floor(b.build * 100) + "% — " + (siteBlockedWords(this,b) ?? "gatherers must work the plot");
      if (b.queue.length) {
        const q = b.queue[0];
        info += " · " + (UNITS[q.unit]?.name || q.unit) + " " + Math.ceil(q.max - q.t) + "s";
        if (b.queue.length > 1) info += " (+" + (b.queue.length - 1) + ")";
      }
      selection = {
        name: b.raiderCamp ? "Raider camp" : b.ownCamp ? "Camp" : b.type==="temple"&&b.team!==0?"Temple":b.type==="hut"&&b.tier==="large"?"Longhouse":b.type==="hut"&&b.tier==="medium"?"Family lodge":BUILDINGS[b.type]?.name || b.type,
        info,
        hp: b.hp,
        maxHp: b.maxHp,
        kind: "building",
        type: b.type,
        team: b.team,
        buildingId: b.id,
        completed: this.finished(b),
        queue: b.queue.map((q,i) => i===0&&q.recruit?recruitQueueStatus(this,b)??UNITS[q.unit].name:UNITS[q.unit].name).join(", "),
        canRecycle: b.team === 0 && (b.type !== "townhall" || !this.finished(b)),
        planned: !!b.plannedCost,
      };
    } else {
      const foreign = this.state.units.filter(u=>u.selected&&u.team!==0&&u.hp>0&&this.visibleAt(u.x,u.z));
      const enemy = foreign[0];
      if(foreign.length>1){selection={name:`${foreign.length} ${foreign.every(u=>activeRaider(this,u))?'raiders':'foreign people'}`,info:'Selected hostile group',hp:foreign.reduce((s,u)=>s+u.hp,0),maxHp:foreign.reduce((s,u)=>s+u.maxHp,0),kind:'units',type:enemy.type,team:enemy.team};}
      else if (enemy) {
        const tr = this.tribe(enemy.team);
        selection = {
          name: enemy.type === "leader" && tr ? tr.leader : bandById(this,enemy.raiderBand)?.name || tr?.name || "Rival",
          info:
            (enemy.type === "leader" && tr
              ? tr.leaderTitle + " of " + tr.name + " · " + tr.csType + " city-state"
              : enemy.team === 3
                ? "Raiders"
                : tr?.hostile
                  ? "Warring"
                  : tr?.ally
                    ? "Allied"
                    : "Peaceful") +
            " · " +
            (UNITS[enemy.type]?.name || enemy.type) +
            (enemy.team === 3 && enemy.seaRaid?.phase === 'retreat'
              ? enemy.workReason?.startsWith('Stranded') ? ' · Stranded at the landing' : ' · Withdrawing'
              : ''),
          hp: enemy.hp,
          maxHp: enemy.maxHp,
          kind: "unit",
          type: enemy.type,
          team: enemy.team,
        };
      }
    }

    if(!units.length&&!this.state.selBld&&this.selectedWaterReach){
      selection={name:this.selectedWaterReach.kind==='river'?'River reach':'Lake shore',info:'Local fish and clay',hp:0,maxHp:1,kind:'resource',type:'waterReach'};
    }
    if(!units.length&&!this.state.selBld&&this.selectedPlotId!==null){const p=this.state.foragers?.plots?.find(p=>p.id===this.selectedPlotId);if(!p)this.selectedPlotId=null;else selection={name:cap1(cropName(this,p.team,p.kind)),info:'',hp:Math.round(100*p.health),maxHp:100,kind:'resource',type:'plot'};}
    if(!units.length&&!this.state.selBld&&this.selectedResource){
      const n=this.selectedResource;
      const fish=n.kind==="fish";
      const count=fish?Math.floor(n.amount):Math.ceil(n.amount);
      const recovery=fish?fishRecoveryEstimateSeconds(this,n):0;
      selection={
        name:fish?"Fishing ground":n.kind==="gold"?"Native gold deposit":n.kind==="flint"?FLINT_WORDS[flintGround(n)].name:n.cropCandidate?(plotsOn(this)?cap1(plantName(this,n.cropCandidate,n.x,n.z)):CROP_NAMES[n.cropCandidate]):n.kind==="tree"?"Tree":n.kind,
        info:n.cropCandidate&&plotsOn(this)?'':fish?(recovery?`Resting · about ${recovery} game seconds to the next fish at current conditions`:
          "Select a resident and right-click the ground to fish from a reachable bank"):
          `Selected · ${count} remaining${n.kind==="gold"?" · Mine gold to haul nuggets to stores for trade":n.kind==="flint"?" · "+FLINT_WORDS[flintGround(n)].info:""}${n.cropCandidate?" · gather to bring samples home":""}${isRockFace(n)?` · ${faceCrew(this,n)} of ${facePlaces(this,n,0)} places taken`:""}`,
        hp:fish?count:n.amount,maxHp:Math.max(1,n.maxAmt),kind:"resource",
        type:n.kind
      };
    }
    if(this.selectedCritter&&!units.length&&!this.state.selBld){const c=this.selectedCritter;if(!this.state.wildlife.includes(c)||!huntable(this,c,0)||(c.hp>0?!this.visibleAt(c.x,c.z):!this.exploredAt(c.x,c.z)))this.selectedCritter=null;else if(liveSelectedAnimals(this).length<=1)selection={name:c.hp>0?`Wild ${c.species}`:`${c.species} carcass`,type:c.species,info:c.hp>0?"Living wild animal · select hunters first, then click it to hunt":"Finite carcass · butcher and carry raw meat, hides and bones home before cooking or preserving",hp:c.hp>0?c.hp:c.carcass?.meat||0,maxHp:c.hp>0?c.maxHp:32,kind:"resource"};}
    {const grp=!units.length&&!this.state.selBld?liveSelectedAnimals(this):[];if(grp.length&&(grp.length>1||!this.selectedCritter)){
      const wildSet=new Set<Critter>(this.state.wildlife),tally=new Map<string,number>();for(const a of grp){const k=(wildSet.has(a)?'':'penned ')+a.species;tally.set(k,(tally.get(k)||0)+1);}
      const lead=this.selectedCritter&&grp.includes(this.selectedCritter)?this.selectedCritter:grp[0],wildN=grp.filter(a=>wildSet.has(a)).length;
      selection={name:grp.length>1?`${grp.length} animals`:wildSet.has(lead)?`Wild ${lead.species}`:`Penned ${lead.species}`,type:lead.species,info:`${[...tally].map(([k,n])=>`${n} ${k}`).join(' · ')}${wildN?" · select hunters first, then click to hunt":" · pen work is ordered at the pen"}`,hp:grp.reduce((n,a)=>n+a.hp,0),maxHp:grp.reduce((n,a)=>n+a.maxHp,0),kind:"resource"};}}
    if(this.selectedForeignBoat !== null) {
      const f=this.state.boats?.find(b=>b.id===this.selectedForeignBoat&&b.team!==0&&b.hp>0);
      if(f&&this.visibleAt(f.x,f.z)){
        const owner=f.team===3?'Raiders':this.tribe(f.team)?.name??'Foreign',crew=this.state.units.filter(u=>u.hp>0&&u.boat?.id===f.id&&u.boat.phase==='aboard').length;
        selection={name:`${owner} ${f.hullClass?boatClass(f).name:'riverboat'}`,info:`${crew} crew visible · right-click it with one of your hulls to attack`,hp:f.hp,maxHp:boatClass(f).maxHp,kind:'boat',type:'riverboat',team:f.team};
      } else this.selectedForeignBoat=null;
    }
    if(this.selectedBoat !== null) {
      const b=this.state.boats?.find(b=>b.id===this.selectedBoat&&b.team===0&&b.hp>0);
      if(b) {
        const crew=this.state.units.filter(u=>u.hp>0&&u.boat?.id===b.id);
        selection={name:b.hullClass?boatClass(b).name:'Riverboat',info:`${crew.length}/${b.capacity} seats · ${b.captain ? 'Click water to sail' : 'Board residents to take the helm'}`,hp:b.hp,maxHp:boatClass(b).maxHp,kind:'boat',type:'riverboat',team:b.team};
      } else this.selectedBoat=null;
    }
    const age = t.age;
    const next = ageCostFor(this, age + 1);
    const trainOptions: HudSnapshot["trainOptions"] = [];
    const hasBar = this.hasBld(0, "barracks");
    const hasSt = this.hasBld(0, "stables");
    if (hasBar) {
      trainOptions.push({
        type: "spearman",
        name: UNITS.spearman.name,
        cost: { food: UNITS.spearman.food, wood: UNITS.spearman.wood },
        age: 0,
      });
      trainOptions.push({
        type: "archer",
        name: UNITS.archer.name,
        cost: { food: UNITS.archer.food, wood: UNITS.archer.wood },
        age: 1,
      });
      trainOptions.push({
        type: "swordsman",
        name: UNITS.swordsman.name,
        cost: {
          food: UNITS.swordsman.food,
          wood: UNITS.swordsman.wood,
          copper: UNITS.swordsman.copper,
        },
        age: 1,
      });
    }
    if (hasBar) {
      for (const heavy of (this.state.ladderE === 1 ? ["hoplite", "pikeman", "arquebusier", "rifleman", "fieldGun", ...(this.state.ladderG === 1 ? ["tank" as const] : [])] as const : ["hoplite", "pikeman", "arquebusier"] as const))
        trainOptions.push({
          type: heavy,
          name: UNITS[heavy].name,
          cost: { food: UNITS[heavy].food, wood: UNITS[heavy].wood, iron: UNITS[heavy].iron },
          age: UNITS[heavy].age,
        });
    }
    if (hasSt)
      trainOptions.push({
        type: "cavalry",
        name: UNITS.cavalry.name,
        cost: { food: UNITS.cavalry.food, wood: UNITS.cavalry.wood, iron: UNITS.cavalry.iron },
        age: 4,
      });

    // Methods games (P1b): the unit's method decides, and the lock names it; legacy snapshots carry no lock field.
    if (this.state.methods) for (const o of trainOptions) o.lock = unitEraIssue(this, o.type, 0);
    const buildOptions = BUILD_ORDER.filter((type) => !ladderEBuildingIssue(this, type) && (this.state.methods || this.state.stoneCampVersion === 1 ? buildingEraIssue(this, type, 0) === null : BUILDINGS[type].age <= age)).map((type) => ({
      type,
      name: BUILDINGS[type].name,
      cost: buildingCost(type,this,0),
      age: BUILDINGS[type].age,
      hint: type==="farm"?cultivationIssue(this)||BUILDINGS[type].hint:BUILDINGS[type].hint,
    }));

    const prestigeView=this.prestigeBreakdown();
    return {
      food: Math.floor(t.food),
      foodLots: foodInventory(t),
      wood: Math.floor(t.wood),
      stone: Math.floor(t.stone),
      copper: Math.floor(t.copper || 0),
      iron: Math.floor(t.iron || 0),
      pop: this.popNow(0),
      popCap: this.popCap(0),
      age,
      ages: (finalAge(this) > 5 ? AGE_NAMES.slice(0, finalAge(this) + 1) : [...AGES]).map((name,i)=>i===0&&age===0?stoneProgress(this,0).name:name),
      time: this.state.time,
      day: ck.day,
      clock: ck.time,
      daylight: ck.daylight,
      period: ck.period,
      weather: ck.weather,
      season: ck.season,
      paused: this.state.paused,
      speed: simulationSpeed(this.state.speed),
      ended: this.state.ended,
      endReason: this.state.endReason,
      objective: this.currentObjective(),
      placing: this.state.placing,
      placeIssue: this.state.placing ? this.state.placeIssue : null,
      banner: this.state.bannerT > 0 ? this.state.banner : null,
      selection,
      canAge: this.ageUpIssue(0) === null,
      ageIssue: this.ageUpIssue(0),
      ageCost: next ? {...next,food:Math.max(next.food||0,ageFoodReserve(this,0))} : null,
      nextAge: age < finalAge(this) ? ageName(age + 1) : null,
      tribes: this.state.tribes
        .filter((tr) => tr.id !== 3 && (tr.id===0 || knownSettlement(this,tr.id)))
        .map((tr) => ({
          id: tr.id,
          name: tr.short,
          color: tr.color,
          age: tr.age,
          alive: tr.id===0?tr.alive:tr.peaceTerm!=="annexation",
          hostile: tr.id===0?tr.hostile:knownDiplomaticRelation(this,tr.id).hostile===true,
          ally: tr.id===0?tr.ally:knownDiplomaticRelation(this,tr.id).ally===true,
          relationKnown:tr.id===0||knownDiplomaticRelation(this,tr.id).known,
          relationStale:tr.id!==0&&knownDiplomaticRelation(this,tr.id).stale,
          spec: tr.spec,
          leader: tr.leader,
          csType: tr.csType,
          tension: tr.id===0?tr.tension:knownDiplomaticRelation(this,tr.id).tension??0,
        })),
      trainOptions,
      buildOptions,
      fps: this.fps,
      started: this.started,
      awaitingStart: this.awaitingStart,
      founding: !!this.state.founding,
      cornerstoneCount: this.state.buildings.filter(b => b.team === 0 && b.hp > 0 && b.type === "cornerstone").length,
      muted: this.muted,
      quality: this.quality,
      workerSelected: workers.length,
      villageSkills: villageSkillCard(this,0),
      militiaSelected: units.filter(u=>u.militia).length,
      militarySelected: units.filter((u) => u.type !== "worker" && u.type !== "leader").length,
      job:
        workers.some(u=>u.drill!=null)
          ? "drill"
          : workers[0]?.type === "worker" && workers[0].order === "hold"
            ? "hold"
            : workers.find(u=>u.huntOnly)
              ? "hunt"
              : (workers[0]?.job ?? null),
      canRaid: this.state.units.some(
        (u) => u.team === 0 && u.type !== "worker" && u.type !== "leader" && u.hp > 0,
      ),
      trade: (() => {
        const rival = this.pickTradeRival();
        if (!rival) return null;
        const camp = knownSettlementSite(this,rival.id);
        if (!camp) return null;
        return {
          rival: rival.name,
          hostile: knownDiplomaticRelation(this,rival.id).hostile===true,
          relationKnown:knownDiplomaticRelation(this,rival.id).known,
          relationStale:knownDiplomaticRelation(this,rival.id).stale,
          alive: rival.peaceTerm!=="annexation",
          cd: rival.tradeCd,
          offers: this.offersFor(rival.spec),
          canCycle: this.state.tribes.filter(
            (t) =>
              t.id !== 0 &&
              t.id !== 3 &&
              t.peaceTerm!=="annexation" &&
              knownSettlement(this,t.id),
          ).length > 1,
          ally: knownDiplomaticRelation(this,rival.id).ally===true,
          spec: rival.spec,
          canPact: knownDiplomaticRelation(this,rival.id).hostile!==true && knownDiplomaticRelation(this,rival.id).ally!==true && rival.peaceTerm!=="annexation",
          leader: rival.leader,
          leaderTitle: rival.leaderTitle,
          csType: rival.csType,
        };
      })(),
      rivalX: knownSettlementSite(this,this.tradeTeam || 1)?.x ?? this.world.camps.find(c=>c.team===(this.tradeTeam||1))?.x ?? 0,
      rivalZ: knownSettlementSite(this,this.tradeTeam || 1)?.z ?? this.world.camps.find(c=>c.team===(this.tradeTeam||1))?.z ?? 0,
      homeX: this.campOf(0).x,
      homeZ: this.campOf(0).z,
      camps: this.world.camps
        .filter((c) => c.team !== 0)
        .map((c) => {
          const tr = this.tribe(c.team);
          const at=knownSettlementSite(this,c.team);
          return {
            x: at?.x ?? c.x,
            z: at?.z ?? c.z,
            team: c.team,
            name: tr?.name || TEAM_NAMES[c.team] || "Rival",
            color: tr?.color || TEAM_COLORS[c.team] || "#8a3030",
            alive: tr?.peaceTerm!=="annexation",
            hostile: knownDiplomaticRelation(this,c.team).hostile===true,
            known: knownSettlement(this,c.team),
          };
        }),
      raidName: this.pickRaidRival()?.name ?? null,
      idleWorkers: this.idleWorkers().length,
      pendingAge:
        this.state.pendingAge && age < finalAge(this)
          ? { next: ageName(age + 1), ...ageChoiceFor(this.state, age) }
          : null,
      routeOffer: this.state.routeOffer,
      routes: this.state.routes.map((r) => ({
        rival: r.rival,
        give: r.give,
        giveAmt: r.giveAmt,
        get: r.get,
        getAmt: r.getAmt,
        t: r.t,
      })),
      event:
        this.state.weather === "storm"
          ? "Storm — building paused"
          : this.state.weather === "frost"
            ? "Frost — foraging slow"
            : this.state.weather === "rain"
              ? snowing(this)?"Snow is falling":"Rain — berries swell, wood is wet"
              : this.state.weather === "mist"
                ? "Mist on the island"
                : this.state.weather === "golden"
                  ? (this.state.worldOptions?.region??this.state.worldOptions?.preset)==='desert'?"Hot wind — drought ahead. Plant near the river.":"Golden light — work runs easy"
                  : this.state.weather === "flood"
                    ? "Flood — the river takes the banks"
                    : this.state.weather === "drought"
                      ? (this.state.worldOptions?.region??this.state.worldOptions?.preset)==='desert'?"Drought — riverside fields hold moisture longer.":"Drought — yields run thin"
                      : null,
      regions: this.state.regions.map((r) => ({
        name: r.name,
        res: r.res,
        owner: r.owner,
        color: r.owner >= 0 ? this.tribe(r.owner)?.color || "#6a5a48" : "#6a5a48",
        x: r.x,
        z: r.z,
        r: r.r,
        cluster: r.clusterName,
      })),
      richRes: this.state.richRes,
      clusters: REGION_CLUSTERS.map((c) => ({
        name: c.name,
        bonus: c.hint,
        held: this.clusterHeld(c.id, 0),
      })),
      prestige: Math.round(prestigeView.total??0),
      prestigeBreakdown: prestigeView,
      prestigeRivals: gamePrestigeRivals(this),
      stockCap: this.stockCap(0),
      yearLength: this.state.yearLength,
      resourceCaps: resourceCaps(this,0),
      port: this.hasBld(0, "dock"),
      night: this.isNight(),
      threat: this.raidThreat(),
      spears: t.spears || 0,
      bows: t.bows || 0,
      blades: (t.blades||0)+(t.items?.ironBlade||0)+(t.items?.bronzeBlade||0)+(t.items?.steelBlade||0),
      armed: this.state.units.filter(
        (u) =>
          u.team === 0 && u.hp > 0 && (u.militia || (u.type !== "worker" && u.type !== "leader")),
      ).length,
      raidIn: Math.max(0, this.state.raidT),
    };
  }

  serialize() {
    const s = this.state;
    return {
      seed: s.seed,
      time: s.time,
      tribes: s.tribes,
      units: s.units.map((u) => ({
        ...u,
        node: null,
        target: null,
      })),
      buildings: s.buildings.map((b) => ({ ...b })),
      trees: s.trees,
      stones: s.stones,
      forage: s.forage,
      fish: s.fish,
      placing: null,
      nextId: s.nextId,
    };
  }
}

export function dist2(ax: number, az: number, bx: number, bz: number) {
  const dx = ax - bx,
    dz = az - bz;
  return dx * dx + dz * dz;
}
