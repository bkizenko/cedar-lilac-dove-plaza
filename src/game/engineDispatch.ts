import {sendByNight} from './nightRaid';
import {tellStance,type StanceWord} from './arms/cover';
import {useFloor} from './townDensity';
import {eraChoice} from './eras/shared/core';
import {goReady,notSent} from './battle';
import {tellPace} from './looseBody';
import {ARRIVAL_RULES} from './civs/arrivals';
import {introduceEveryone} from './societyRelations';
import {workshopSalvageUnits} from './ruinsWorld';
import {attackCamp} from './raiderCampAttack';
import {answerDemand,sendWord} from './bands/deals';
import type {OfferKind} from './bands/state';
import {setWinterTraining} from './arms/winterTraining';
import {callUp,disbandSoldiers,standDownKeepArms,startDrill,stopDrill} from './soldierLife';
import {formUp} from './formUp';
import {callPower,POWERS,type Power} from './company/powers';
import {packUp,unfold} from './company/pack';
import {sendAtTown,isTownGoal,type TownGoal} from './townWar';
import {answerDefeat} from './capitulation';
import {requestArmor} from './armorRequests';
import {UNITS} from './constants';
import {cancelPlayerRecruit} from './playerRecruitment';
import {testAction,testSetAge,type TestAction} from './testing';
import {answerEraChoice} from './eras/choices';
import {beginWaterCollections} from './survivalNeeds';
import {validSimulationSpeed,type SimulationSpeed} from './simulationSpeed';
import {performContactAction} from './encounters';
import {declareSocietyHostility,societyRelation} from './societyRelations';
import {lifeEvent} from './communities';
import {armTownDefense,villageCenters,repelRaider,repelRaiders} from './defense';
import {soundHorn} from './horn';
import {ADVISORS,type Advisor,type AdvisorMode} from './advisors';
import {queueBuildingRepair,pauseBuildingRepair,setBuildingRepairPriority} from './buildingMaintenance';
import {recallExplorer} from './journeys';
import {dispatchExploration,recallExploration,answerExplorerColony,type ExplorationOrder} from './explorationParties';
import {recallPlayerSeaVoyage,answerSeaColony} from './playerSeaVoyages';
import {orderReclaim} from './settlements/reclaim';
import {renameTown,renamePeople} from './naming/society';
import {nameIssue} from './naming/names';
import {raiseOutpost} from './settlements/outpost';
import {guardFrontier} from './frontiers';
import {staffQuarry} from './mining';
import {staffField,directFieldCrew} from './fieldWork';
import {setFieldCrop,setFieldRest,beginCropTrial,seekCropSamples,cropTrialWorkplace,trialSamples,CROPS} from './cultivation';
import {isLodeKind} from './ladder/ladderA';
import {sendSettlers,recallSettlers} from './settlements/pioneers';
import {buildHousehold,type HouseholdBuilding} from './householdBuild';
import {clothingSeasonAt} from './clothingNeed';
import {localAirTemperature} from './survivalNeeds';
import {matchesWorkplace} from './workplaceTypes';
import {exchangeOrder,townGood,type TownGood} from './townExchange';
import {FOCUS_MODES,setFocusMode,type FocusMode} from './focusModes';
import {mineInspectedNode,visitFind} from './explorationFinds';
import {applySiegeCommand} from './siege/index';
import {fillProductionSlots} from './slotFill';
import {applySendExpedition,type SendExpeditionCommand} from './expeditionOrder';
import {faceBuilding} from './masonry';
import {applyPlayerTradeCommand,playerTradeGood,type PlayerTradeCommand} from './playerTrade';
import {sendCamp,breakCamp} from './foragers/camps';
import {makeCamp,leaveOwnCamp} from './ownCamp';
import {personName} from './people';
import {beginMethodTrial} from './methods/trial';
import {ensureMethodRecord} from './methods/state';
import {validMethodId} from './methods/schema';
import {workOnMethod} from './methods/topics';
import {dropPlot,gatherSeed,plotsOn,sowPlot} from './foragers/plots';
import {peopleWay} from './foragers/state';
import {applyHuntAnimal,clearOrders,clearHuntOn} from './huntOrder';
import {isPenPolicy} from './penPolicy';
import {applyHusbandryCommand,HUSBANDRY_ACTIONS,type HusbandryCommand} from './husbandryCommands';
import {pauseWildWork,resumeWildWork,WILD_RECIPES} from './wildCraft';
import {applyWildCommand,type WildBeginCommand,type WildCollectCommand} from './wildCraftControl';
import {beginMethodRecordPickup} from './methodRecordPickup';
import {beginMethodRecordTrade,cancelMethodRecordTrade} from './methodRecordTrade';
import {requestTownEquipment,townEquipmentKind,type TownEquipmentKind} from './townEquipment';
import {beginDraftCartOrder,recoverDraftCart,setDraftCartPaused,cancelDraftCartOrder} from './draftCart';
import {gunOrder,gunsWith} from './guns';
import {manWall,stormWall} from './wallTop';
import {peaceOptions,sendPeace} from './campaign/terms';
import {landOptions} from './campaign/land';
import {answerEnvoy} from './deals/treaties';
import {freePeople,rejectPeace,peaceOfferIssue} from './peace';
import {acceptConquest,type ConquestChoice,type ConquestPeople} from './conquest';
import {repatriateCaptive,releasePrisoner,assignPrisonerGuard} from './captivity';
import {sendCaptiveEscort} from './caravans';
import {armorRepairIssue,beginArmorRepair,pauseArmorRepair,resumeArmorRepair,cancelArmorRepair} from './armorRepair';
import {beginCopperStudy,copperStudyIssue} from './materialStudy';
import {validEquipment,orderEquipment,type Equipment} from './equipmentOrders';
import {landArrival,openSlots,strengths,type Strength} from './civs/landing';
import {emptyCivsState,ARRIVAL_KINDS,RUMOUR_SIDES} from './civs/schema';
import {setTownTax,callTownTroops,aidTown,callEmpireTroops,levyEmpireLabor,setEmpireTribute} from './settlements/hallOrders';
import {answerSettlementOption} from './settlements/incentives';
import {delegateTown,setPolicyPaused} from './realm/policy';
import {answerArrivalOption} from './civs/behaviour';
import {answerParty,PARTY_CHOICES,type PartyChoice} from './settlements/volunteers';
import {foundHearth} from './settlements/foundingCard';
import {CHARTERS,type Charter} from './settlements/schema';
import {setTownPurpose,isGood,type Good} from './settlements/purpose';
import {setHallSpeciality,SPECIALITY_IDS,type SpecialityId} from './settlements/speciality';
import {orderGrowth,dropGrowth} from './biggerTaller';
import {cancelExpansion} from './plotExpansion';
import {queueRaise} from './forces/buildings';
import {type Plan,validPlan,stockForOrder,canWaitForBatch} from './batchOrders';
import {orderGatherTargets} from './treeDesignation';
import {beginTradedTeaching,cancelTradedTeaching,TRADED_TEACHING_RULES} from './tradedTeaching';
import type {ResKind,PeaceTerm,CropKind,UnitType} from './types';
import {beginGarmentRepair,garmentRepairIssue,pauseGarmentRepair,resumeGarmentRepair,cancelGarmentRepair,type GarmentSlot} from './garmentRepair';
import {beginEraUpgrade,setHousingPaused} from './housing';
import type {ExtensionSide} from './extensionFootprints';
import {equipArmor,unequipArmor} from './armor';
import {surveyFibre,beginFibreGather,returnFibreLoad,equipBasket} from './fibre';
import {surveyClay,beginClayGather,equipWaterVessel,requestClay} from './pottery';
import {GARMENT_KINDS,type GarmentKind} from './textiles';
import type {Game} from './sim';
import type {ProductionRecipe} from './production';
import {PRODUCTION_RECIPES,beginProduction,pauseProductionProject,resumeProduction,productionIssue,unloadProductionProject,queueDairyVesselCleaning,discardDairyProject,equipClothing,swapClothing} from './production';
import {craftSiteReport,controlCraftSiteJob,type CraftSiteJob} from './craftSiteReport';
import {queueConstruction,setConstructionPriority,pauseConstructionQueue,resumeConstructionQueue,editConstructionQueue} from './constructionQueue';
import {setSitePreparationPaused} from './sitePreparation';
import {orderConstruction} from './construction';
import {acceptCapitulation,refuseCapitulation,type CapitulationOutcome} from './capitulation';
import {foundWonder,wonderLabel} from './wonderFounding';
import {WONDER_FAMILIES,validLook,type WonderLook} from './wonderRecords';
import {answerProposal} from './societyCivicRuntime';
import {answerRefugees} from './refugees';
import {payBloodPrice} from './bloodPrice';
import {marryHouses,kinDealRefusal,fosterHouses,exchangeHostages} from './rulersRuntime';
import {setPreferredFormation} from './combatDoctrine';
import {tellFire} from './arms/fireWord';
import {validFormationKind,type FormationKind} from './formations';
import {beginPortWork,resumePortWork,resupplyVessel} from './navalPorts';
import {improveHarbour} from './sea/planner';
import {caulkVessel,commissionVessel,resumeVesselCommission,beginBoarding,boardNearest,attackBoat} from './navalFleet';
import {PORT_WORK_IDS,DESIGN_IDS,type PortWork} from './navalClasses';
import {appointCommander,assignToCommander,releaseFromCommander,promoteCommander,commandersOf} from './commanders';
import {setRoutesEnabled} from './routeWear';
import {setWaystationsEnabled,setRaidersTargetStops} from './waystations';
import {formSquads,disbandSquads,setSquadOrder,SQUAD_SIZES,type SquadSize} from './squads';
import {manWalls} from './wallWalk';
import {assignGuardDuty,assignTowerGuard,manGatesAndTowers,onGuardDuty,releaseGuardDuty,type GuardDutyKind} from './guardDuty';
import {hasPrisonerGuardDuty} from './prisonerGuardQueries';
import {isDependent} from './settlement';
import {setCustom,cancelDebts} from './wealth/runtime';
import {adoptGovernment,setPolicy,appointGovernor,dismissGovernor} from './governance';
export type EngineSelection={selectedUnitIds:readonly number[];selectedBuildingId?:number;selectedBoatId?:number};
export type EngineDispatchCommand=
 |HusbandryCommand|PlayerTradeCommand|SendExpeditionCommand
 |{kind:'face-building';buildingId:number}
 |{kind:'wild-work-control';projectId:number;paused:boolean}
 |WildBeginCommand|WildCollectCommand
 |{kind:'method-record-pickup';recordId:number;unitId:number}
 |{kind:'method-record-purchase';recordId:number;unitId?:number}
 |{kind:'cancel-method-record-purchase';unitId:number}
 |{kind:'draft-cart';unitId:number;mode:'hitch'|'detach'}
 |import('./siege/index').SiegeCommand
 |{kind:'recover-draft-cart';unitId:number;cartId:number}
 |{kind:'pause-draft-cart';unitId:number;paused:boolean}
 |{kind:'cancel-draft-cart';unitId:number}
 |{kind:'begin-era-upgrade';buildingId:number;mode:'rebuild'}
 |{kind:'begin-era-upgrade';buildingId:number;mode:'extend';side:ExtensionSide}
 |{kind:'era-upgrade-pause';buildingId:number;paused:boolean}
 |{kind:'cancel-interaction'}|{kind:'hold-selected';unitIds:number[]}
 |{kind:'try-method';method:string;unitId?:number}|{kind:'wonder-method';method:string;unitId?:number}|{kind:'spare-hands';spare:0|1|2}
 |{kind:'sow-plot';crop:CropKind;x?:number;z?:number;unitIds?:number[]}|{kind:'drop-plot';plotId:number}|{kind:'gather-seed';nodeId:number;unitIds?:number[]}
 |{kind:'season-camp';x:number;z:number;unitIds?:number[]}|{kind:'end-season-camp';campId:number}|{kind:'camp-marriages';open:boolean}
 |{kind:'hunt-animal';animalId:number}|{kind:'clear-orders';unitIds?:number[];animalId?:number}
 |{kind:'pause';paused:boolean}|{kind:'speed';speed:SimulationSpeed;resume?:boolean}
 |{kind:'move';unitIds:number[];x:number;z:number;attackMove?:boolean;/** a plain click: soldiers deal with whom they meet, unless they are being pulled out of a fight */sent?:boolean}
 |{kind:'attack';unitIds:number[];targetId:number;targetKind:'unit'|'building'}
 |{kind:'fall-back';unitIds:number[]}
 |{kind:'clear-camp';campId:number;count:number}
 |{kind:'band-word';band:number;deal:OfferKind;pay:'food'|'coins';against?:number;foe?:number}|{kind:'band-answer';band:number;yes:boolean}
 |{kind:'fire-word';unitIds:number[];word:'hold'|'fire'|'free'|StanceWord}
 |{kind:'guns';unitIds:number[];order:'hold'|'free'}
 |{kind:'assault';unitIds:number[];targetId?:number;targetKind?:'unit'|'building'}
 |{kind:'soldier-life';unitIds:number[];order:'guard'|'patrol'|'drill'|'stand-down'|'disband'|'call-up'}
 |{kind:'form-up';unitIds:number[];formation:FormationKind}
 |{kind:'power';commanderId:number;power:Power}
 |{kind:'column';unitIds:number[];action:'pack'|'unfold';x?:number;z?:number;facing?:number}
 |{kind:'man-wall';unitIds:number[];wallId:number}
 |{kind:'pace';unitIds:number[];run:boolean}
 |{kind:'night-raid';unitIds:number[];buildingId:number;deed:'steal'|'burn'|'spy'}
 |{kind:'attack-town';unitIds:number[];hallId:number;goal:TownGoal}
 |{kind:'answer-defeat';frontId:number;answer:'yield'|'pay'|'fight'}
 |{kind:'begin-traded-teaching';learnerId:number;teacherId:number;siteId:number;methodId:ProductionRecipe;good:ResKind;qty:number}
 |{kind:'cancel-traded-teaching';learnerId:number}
 |{kind:'begin-copper-study';workplaceId:number;fuel:'logs'|'charcoal'}
 |{kind:'equipment-order';workplaceId:number;item:Equipment;cancel?:boolean;repeat?:boolean}
 |{kind:'building-repair';buildingId:number;action:'queue'|'pause'|'priority';priority?:0|1|2}
 |{kind:'train-unit';unitType:UnitType;buildingId?:number}
 |{kind:'cancel-recruit';buildingId:number}
 |{kind:'barracks-drill';buildingId:number;count:number;field?:boolean}
 |{kind:'recall-explorer';unitId:number}
 |{kind:'dispatch-exploration';order:ExplorationOrder}|{kind:'recall-exploration';partyId:number;sea?:boolean}|{kind:'explorer-colony';partyId:number;accept:boolean;sea?:boolean}
 |{kind:'begin-production';plan?:Plan|null;cancelQueued?:boolean;recipe:ProductionRecipe;workplaceId:number;unitId?:number}
 |{kind:'pause-production';projectId:number}|{kind:'resume-production';projectId:number;unitId?:number}
 |{kind:'survey-fibre';unitId:number}
 |{kind:'return-fibre';unitId:number}
 |{kind:'equip-basket';unitId:number}
 |{kind:'request-clay';depositId:number}
 |{kind:'survey-clay';unitId:number}
 |{kind:'equip-water-vessel';unitId:number}
 |{kind:'swap-clothing';unitId:number}
 |{kind:'gather-fibre';unitId:number;patchId:number}|{kind:'gather-clay';unitId:number;depositId:number}
 |{kind:'request-armor';unitIds:number[];cancel?:boolean}
 |{kind:'equip-armor';unitId:number;armorId:number}|{kind:'unequip-armor';unitId:number}
 |{kind:'armor-repair';unitId:number;workplaceId?:number}
 |{kind:'armor-repair-control';unitId:number;action:'pause'|'resume'|'cancel'}
 |{kind:'garment-repair';unitId:number;slot:GarmentSlot;workplaceId?:number}
 |{kind:'garment-repair-control';unitId:number;action:'pause'|'resume'|'cancel'}
 |{kind:'equip-clothing';unitId:number;item:GarmentKind}
 |{kind:'send-settlers'}|{kind:'recall-settlers';partyId?:number}
 |{kind:'town-focus';mode:FocusMode}|{kind:'growth-policy';policy:'stable'|'welcome'|'eager'|'open'}
 |{kind:'town-export';from:number;to:number|null;good:TownGood}
 |{kind:'town-equipment';hall:number;equipment:TownEquipmentKind;stop?:boolean}
 |{kind:'outfit-village';enabled:boolean;standing?:true}
 |{kind:'build-household';building:HouseholdBuilding}
 |{kind:'advisor-mode';advisor:Advisor;mode:AdvisorMode}
 |{kind:'set-full-autonomy';enabled:boolean}
 |{kind:'winter-training';on:boolean}|{kind:'set-auto-work';enabled:boolean}|{kind:'set-route-switches';routes?:boolean;waystations?:boolean;raiders?:boolean}|{kind:'collect-water'}|{kind:'defense-horn';hall?:number;empire?:boolean}|{kind:'repel-raider';targetId:number}|{kind:'repel-raiders';targetIds:number[]}|{kind:'foreign-person-order';targetId:number;action:'attack'|'capture'|'rob'|'interrogate'|'ransom'|'release-prisoner';personId?:number}|{kind:'recall';hall?:number}
 |{kind:'production-control';projectId:number;action:'pause'|'resume'|'unload';unitId?:number}
 |{kind:'dairy-clean';projectId:number;unitId?:number}|{kind:'dairy-discard';projectId:number}
 |{kind:'visit-find';id:string}
 |{kind:'assign-job';job:Parameters<Game['assignJob']>[0]}
 |{kind:'mine-node';ore:'copper'|'iron'|'gold';nodeId:number}
 |{kind:'gather-iron';nodeId:number}
 |{kind:'reclaim-site';buildingId:number}
 |{kind:'rename-town';hall:number;name:string}
 |{kind:'rename-people';name:string}
 |{kind:'raise-outpost';buildingId:number}
 |{kind:'make-camp';unitIds:number[]}|{kind:'leave-camp';buildingId:number}
 |{kind:'guard-outpost';buildingId:number}
 |{kind:'toggle-continuous-mining';buildingId:number;ore:Parameters<typeof staffQuarry>[2]}
 |{kind:'crop-trial';crop:CropKind}|{kind:'seek-crop-samples'}
 |{kind:'field-order';buildingId:number;action:'staff'|'deliver'|'release'|'rest'|'resume'|'grain'|'pulses'|'tubers'}
 |{kind:'staff-quarry';buildingId:number;ore:Parameters<typeof staffQuarry>[2]}
 |{kind:'answer-proposal';proposalId:number;accept:boolean}|{kind:'found-wonder';family:string;x?:number;z?:number;look?:WonderLook}|{kind:'pay-blood-price';team:number}|{kind:'governance';action:'adopt'|'policy-on'|'policy-off'|'appoint'|'dismiss'|'stores-auto'|'stores-common'|'stores-families'|'cancel-debts';id?:string;hallId?:number;unitId?:number}|{kind:'marry-houses';team:number}|{kind:'foster-houses';team:number}|{kind:'exchange-hostages';team:number}|{kind:'take-in-refugees';team:number}|{kind:'turn-away-refugees';team:number}
 |{kind:'set-formation';formation:FormationKind}|{kind:'guard-duty';unitId:number;duty:GuardDutyKind}|{kind:'release-guard';unitId:number}|{kind:'tower-guard';unitId:number;buildingId:number}|{kind:'form-squads';size:number}|{kind:'disband-squads'}|{kind:'man-walls';unitIds:number[]}|{kind:'squad-order';squadId:number;order:'none'|'post'|'patrol';x:number;z:number;rotate?:boolean}
 |{kind:'accept-capitulation';frontId:number;outcome:CapitulationOutcome}|{kind:'refuse-capitulation';frontId:number}
 |{kind:'accept-conquest';frontId:number;choice:ConquestChoice;people:ConquestPeople}|{kind:'declare-war';team:number}|{kind:'propose-peace';team:number;term?:PeaceTerm}|{kind:'peace-terms';team:number;option:string}|{kind:'answer-terms';envoyId:number;accept:boolean}|{kind:'accept-peace';team:number}|{kind:'decline-peace';team:number}
 |{kind:'commander-order';action:'appoint'|'replace'|'assign'|'release'|'promote';unitId?:number;commanderId?:number;commandKind?:'army'|'fleet';ids?:number[];promotionId?:string;replacesId?:number}
 |{kind:'naval-order';action:'port-work'|'resume-port-work'|'resume-commission'|'commission'|'board'|'attack'|'resupply'|'caulk'|'improve';dockId?:number;work?:PortWork;design?:string;builderId?:number;projectId?:number;boatId?:number;targetBoatId?:number;food?:number;missileLoads?:number}
 |{kind:'free-captives';team:number}|{kind:'repatriate-captive';unitId:number}|{kind:'escort-captive';unitId:number}
 |{kind:'boat-stop';boatId:number}
 |{kind:'settlement-decision';option:string}
 |{kind:'world-action';action:TestAction}
 |{kind:'world-age';age:number}
 |{kind:'world-weather';weather:Game['state']['weather']}
 |{kind:'world-conflict';conflict:Game['state']['conflict']}
 |{kind:'world-reveal';enabled:boolean}
 |{kind:'world-relations';team:number;hostile:boolean}
 |{kind:'world-civs';strength:Strength;count:number}
 |{kind:'lab-civs';strength:Strength;count:number}
 |{kind:'town-tax';hall:number;rate:number;good:'wood'|'stone'}
 |{kind:'town-troops';hall:number;count:number}
 |{kind:'town-aid';hall:number}|{kind:'empire-muster'}|{kind:'empire-labor'}|{kind:'empire-tribute';rate:number;good:'wood'|'stone'}
 |{kind:'town-speciality';hall:number;speciality?:SpecialityId}
 |{kind:'town-purpose';hall:number;purpose?:Good|'all'}
 |{kind:'town-auto';hall:number;enabled:boolean}|{kind:'arm-town';hall:number;empire?:boolean}
 |{kind:'answer-party';partyId:number;choice:PartyChoice;x?:number;z?:number}
 |{kind:'found-town';x:number;z:number;charter:Charter;speciality?:SpecialityId;purpose?:Good|'all'}
 |{kind:'raise-floor';buildingId:number}
 |{kind:'era-choice';buildingId:number;choice:string}
 |{kind:'grow-building';buildingId:number;way:'wider'|'deeper'|'taller'}
 |{kind:'drop-growth';buildingId:number}|{kind:'use-floor';buildingId:number;home:boolean}
 |{kind:'clear-debris';buildingId:number;ruinId:number}
 |{kind:'construction-priority';buildingId:number;priority:0|1|2}
 |{kind:'site-preparation-pause';buildingId:number;paused:boolean}
 |{kind:'paused-plan';buildingId:number;paused:boolean}
 |{kind:'queue-construction';buildingId:number}|{kind:'order-construction';buildingId:number}
 |{kind:'mark-chop';treeIds:number[];clear?:boolean}|{kind:'gather-targets';stoneIds:number[];animalIds:number[]}
 |{kind:'construction-queue-control';unitId:number;action:'pause'|'resume'|'up'|'down'|'remove';siteId?:number}
 |{kind:'craft-site-control';buildingId:number;jobKind:CraftSiteJob['kind'];projectId?:number;actorId:number|null;action:'pause'|'resume'|'unload'};
export type EngineCommandOutcome={accepted:boolean;reason:string;projectId?:number};
export type EngineDispatchResult=EngineCommandOutcome&{sequence:number;stateRevision:number;epoch:number};
export type EngineDispatch=(command:EngineDispatchCommand,selection?:EngineSelection)=>Promise<EngineDispatchResult>;
const integer=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>0;
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const R={maximumActorsPerCommand:600};
function selectedOwnedPeople(g:Game,s:EngineSelection){return s.selectedUnitIds.map(id=>g.state.units.find(u=>u.id===id&&u.team===0&&u.hp>0)).filter((u):u is NonNullable<typeof u>=>!!u);}
/** Shared native executor. Only authoritative WorkerGame or main-mode Game may call this. */
export function applyEngineCommand(g:Game,command:EngineDispatchCommand,selection:EngineSelection={selectedUnitIds:[]}):EngineCommandOutcome{
  const no=(reason:string)=>({accepted:false,reason});if(!isEngineDispatchCommand(command)||!isEngineSelection(selection))return no('Unsupported or malformed command payload');
  if('unitId' in command&&command.unitId!==undefined&&!g.state.units.some(u=>u.id===command.unitId&&u.team===0&&u.hp>0))return no('Original owned person unavailable');
  switch(command.kind){
   case 'face-building':return faceBuilding(g,0,command.buildingId);
   case 'send-expedition':return applySendExpedition(g,command);
   case 'husbandry-order':return applyHusbandryCommand(g,command);
   case 'take-best-offer':case 'propose-needs-trade':case 'answer-needs-trade':case 'mint-coins':case 'melt-coins':case 'strike-silver':case 'press-regional':case 'consume-regional':case 'sell-captive':case 'craft-container':case 'adorn':case 'transfer-migrants':return applyPlayerTradeCommand(g,command);
   case 'wild-begin':case 'wild-collect':return applyWildCommand(g,command,selection.selectedUnitIds);
   case 'wild-work-control':{const p=g.state.wildCraft?.projects.find(p=>p.id===command.projectId&&p.team===0),u=p&&g.state.units.find(u=>u.id===p.actorId&&u.team===0&&u.hp>0&&u.wildWorkId===p.id);if(!p||!u)return no('Original owned wild work unavailable');if(!!p.paused===command.paused)return no('Work is already in that state');const accepted=command.paused?pauseWildWork(g,u):resumeWildWork(g,u.id);return{accepted,reason:accepted?'Original paid work updated; contents retained at their actual place':'Original worker or paid workplace is unavailable'};}

   case 'draft-cart':return beginDraftCartOrder(g,command.unitId,command.mode);
   case 'siege-order':return applySiegeCommand(g,command,selection.selectedUnitIds);
   case 'method-record-purchase':return beginMethodRecordTrade(g,command.recordId,command.unitId);
   case 'cancel-method-record-purchase':{const u=g.state.units.find(u=>u.id===command.unitId&&u.team===0&&u.hp>0),accepted=!!u&&cancelMethodRecordTrade(g,u,'Purchase cancelled; carried payment or record remains with this person');return{accepted,reason:accepted?'Purchase cancelled; actual carried goods return physically':'No active record purchase for this person'};}
   case 'method-record-pickup':{if(!selection.selectedUnitIds.includes(command.unitId))return no('Select the original resident before ordering record pickup');return beginMethodRecordPickup(g,command.unitId,command.recordId);}
   case 'recover-draft-cart':return recoverDraftCart(g,command.unitId,command.cartId);
   case 'pause-draft-cart':{const accepted=setDraftCartPaused(g,command.unitId,command.paused);return{accepted,reason:accepted?'Original fitting progress and goods retained':'No owned cart fitting'};}
   case 'cancel-draft-cart':{const u=g.state.units.find(u=>u.id===command.unitId&&u.team===0),accepted=!!u&&cancelDraftCartOrder(g,u);return{accepted,reason:accepted?'Cart remains with its actual owner; spent fitting inputs are not refunded':'No owned cart fitting'};}
   case 'begin-copper-study':{const issue=copperStudyIssue(g,command.workplaceId,0,command.fuel);if(issue)return no(issue);const accepted=beginCopperStudy(g,command.workplaceId,0,command.fuel);return{accepted,reason:accepted?'Copper trial assigned; materials load at storage, original payment retained on resume':copperStudyIssue(g,command.workplaceId,0,command.fuel)||'Copper trial unavailable'};}
   case 'begin-traded-teaching':{
    if(!g.state.units.some(u=>u.id===command.learnerId&&u.team===0&&u.hp>0))return no('Original owned learner unavailable');
    return beginTradedTeaching(g,{learnerId:command.learnerId,teacherId:command.teacherId,siteId:command.siteId,methodId:command.methodId,good:command.good,qty:command.qty});
   }
   case 'cancel-traded-teaching':{
    if(!g.state.units.some(u=>u.id===command.learnerId&&u.team===0&&u.hp>0))return no('Original owned learner unavailable');
    const accepted=cancelTradedTeaching(g,command.learnerId);return{accepted,reason:accepted?'Lesson cancelled; undelivered cargo retained, delivered payment not refunded':'No active paid lesson belongs to this learner'};
   }
   case 'begin-era-upgrade':{
    if(selectedOwnedPeople(g,selection).length!==selection.selectedUnitIds.length)return no('An explicitly selected original resident is unavailable');
    applyEngineSelection(g,selection);
    return beginEraUpgrade(g,command.buildingId,command.mode,command.mode==='extend'?command.side:undefined);
   }
   case 'era-upgrade-pause':{
    const b=g.state.buildings.find(b=>b.id===command.buildingId&&b.team===0&&b.hp>0);
    if(!b?.renovation||!['rebuild','extend'].includes(b.renovation.mode))return no('Original owned fabric upgrade unavailable');
    const accepted=setHousingPaused(g,b.id,command.paused);return{accepted,reason:accepted?'Paid fabric work updated; physical inputs retained':'Fabric work cannot make that transition'};
   }
   case 'cancel-interaction':g.state.placing=null;g.state.pendingAge=false;g.clearSelect();return{accepted:true,reason:'Interaction cancelled'};
   case 'try-method':return beginMethodTrial(g,0,command.method,{unitId:command.unitId});
   case 'wonder-method':{const m=ensureMethodRecord(g,0,command.method);if(command.unitId!==undefined){if(!m)return no('No such craft');m.by=command.unitId;const u=g.state.units.find(u=>u.id===command.unitId);return{accepted:true,reason:`${u?personName(u):'They'} will see to it`};}return workOnMethod(g,command.method);}
   case 'spare-hands':if(!g.state.methods)return no('Not in this older world');g.state.methods.spare=command.spare;return{accepted:true,reason:['Everybody stays at their work','A few may try things when there is food','More hands try things, fewer work']  [command.spare]};
   case 'sow-plot':{if(g.state.ended)return no('The campaign has ended');const r=sowPlot(g,0,command.crop,command.x!==undefined&&command.z!==undefined?{x:command.x,z:command.z}:undefined,command.unitIds?.[0]);return{accepted:r.accepted,reason:r.reason};}
   case 'drop-plot':return dropPlot(g,command.plotId)?{accepted:true,reason:'Left to the birds'}:no('That patch is gone');
   case 'gather-seed':{const r=gatherSeed(g,command.nodeId,command.unitIds);return{accepted:r.accepted,reason:r.reason};}
   case 'season-camp':return sendCamp(g,0,command.x,command.z,command.unitIds??[]);
   case 'end-season-camp':{const c=g.state.foragers?.camps.find(c=>c.id===command.campId&&c.team===0);if(!c)return no('That camp is over');breakCamp(g,c);return{accepted:true,reason:'They are coming home'};}
   case 'camp-marriages':{const w=peopleWay(g,0);if(!w)return no('Not in this world');if(command.open)delete w.keepsOwn;else w.keepsOwn=1;return{accepted:true,reason:command.open?'Families may match at camp':'Our people marry at home'};}
   case 'hunt-animal':return applyHuntAnimal(g,command.animalId,selection.selectedUnitIds);
   case 'clear-orders':{if(command.animalId!==undefined)return clearHuntOn(g,command.animalId);const r=clearOrders(g,command.unitIds??selection.selectedUnitIds);return{accepted:r.accepted,reason:r.reason};}
   case 'hold-selected':{
    const people=command.unitIds.map(id=>g.state.units.find(u=>u.id===id&&u.team===0&&u.hp>0));if(people.some(u=>!u))return no('An original selected resident is unavailable');
    for(const u of people)notSent(u!);const result=clearOrders(g,command.unitIds);return{accepted:result.accepted,reason:result.accepted?'Selected residents holding':result.reason};
   }
   case 'pause':if(typeof command.paused!=='boolean')return no('Invalid pause value');g.state.paused=command.paused;return{accepted:true,reason:'Pause applied'};
   case 'speed':if(!validSimulationSpeed(command.speed))return no('Invalid simulation speed');g.state.speed=command.speed;if(command.resume===true)g.state.paused=false;return{accepted:true,reason:'Speed applied'};
   case 'move':{
    if(!Array.isArray(command.unitIds)||!command.unitIds.length||command.unitIds.length>R.maximumActorsPerCommand||command.unitIds.some(id=>!integer(id))||new Set(command.unitIds).size!==command.unitIds.length)return no('Choose distinct existing residents');
    if(!Number.isFinite(command.x)||!Number.isFinite(command.z)||Math.abs(command.x)>g.world.size/2-1||Math.abs(command.z)>g.world.size/2-1||command.attackMove!==undefined&&typeof command.attackMove!=='boolean')return no('Invalid destination');
    const units=command.unitIds.map(id=>g.state.units.find(u=>u.id===id&&u.team===0&&u.hp>0&&!u.prisoner&&!u.boat)).filter(u=>!!u);if(!units.length)return no('Nobody left to go');
    g.clearSelect();for(const u of units)g.selectEntity(u!,true);g.issueMove(command.x,command.z,command.attackMove===true||command.sent===true&&goReady(g,g.selectedUnits()));return{accepted:true,reason:'Move issued to original residents'};
   }
   case 'attack':{
    const units=command.unitIds.map(id=>g.state.units.find(u=>u.id===id&&u.team===0&&u.hp>0&&!u.prisoner&&!u.shelterId&&u.boat?.phase!=='aboard')).filter(u=>!!u);
    if(!units.length)return no('Nobody left to go');
    const target=(command.targetKind==='unit'?g.state.units:g.state.buildings).find(t=>t.id===command.targetId&&t.team!==0&&t.hp>0);
    if(!target||!g.visibleAt(target.x,target.z))return no('The original enemy is no longer visible');
    g.clearSelect();for(const u of units)g.selectEntity(u!,true);
    return g.issuePlayerAttack(target)?{accepted:true,reason:'Attack issued to original residents'}:no('No original available adults can attack');
   }
   case 'fire-word':{const units=command.unitIds.map(id=>g.state.units.find(u=>u.id===id&&u.team===0&&u.hp>0)).filter((u):u is NonNullable<typeof u>=>!!u),w=command.word;if(w==='down'||w==='up'||w==='high'||w==='flat')return tellStance(units,w)?{accepted:true,reason:w==='down'?'Get down!':w==='up'?'On your feet':w==='high'?'Shooting high':'Shooting straight'}:no('Nobody here can do that');
    const n=tellFire(g,units,w);
    for(const q of gunsWith(g,units))if(command.word==='hold')q.quiet=true;else delete q.quiet;
    return n||gunsWith(g,units).length?{accepted:true,reason:command.word==='hold'?'Holding fire':command.word==='fire'?'Fire!':'Firing as they think best'}:no('Nobody here can shoot');}
   case 'guns':{const crew=command.unitIds.map(id=>g.state.units.find(u=>u.id===id&&u.team===0&&u.hp>0)).filter((u):u is NonNullable<typeof u>=>!!u),list=gunsWith(g,crew);if(!list.length)return no('They serve no gun');
    for(const q of list)if(command.order==='hold')q.quiet=true;else{delete q.quiet;q.mark=undefined;}return{accepted:true,reason:command.order==='hold'?'Holding fire':'Firing as they think best'};}
   case 'assault':{
    const units=command.unitIds.map(id=>g.state.units.find(u=>u.id===id&&u.team===0&&u.hp>0)).filter(u=>!!u);if(!units.length)return no('Nobody left to go'); // some fell between the click and the order: the rest go
    const target=command.targetId===undefined?undefined:(command.targetKind==='building'?g.state.buildings:g.state.units).find(t=>t.id===command.targetId&&t.team!==0&&t.hp>0);
    if(command.targetId!==undefined&&(!target||!g.visibleAt(target.x,target.z)))return no('That enemy is no longer in sight');
    g.clearSelect();for(const u of units)g.selectEntity(u!,true);const n=g.issueAssault(target);return n?{accepted:true,reason:`${n} attacking`}:no('No enemy in sight');
   }
   case 'soldier-life':{
    const units=command.unitIds.map(id=>g.state.units.find(u=>u.id===id&&u.team===0&&u.hp>0)).filter((u):u is NonNullable<typeof u>=>!!u);let n=0,why='Select soldiers first';
    if(command.order==='drill'&&units.length&&units.every(u=>u.drilling)){const n=stopDrill(units);return{accepted:true,reason:`${n} stopped drilling`};}
    if(command.order==='drill'){const r=startDrill(g,units);if(r.started)return{accepted:true,reason:r.reason};n=r.started;why=r.reason;}
    else if(command.order==='stand-down')n=standDownKeepArms(g,units);
    else if(command.order==='disband')n=disbandSoldiers(g,units);
    else if(command.order==='call-up'){n=callUp(g,units);why='Nobody here keeps arms at home';}
    else{const watch=new Set<number>();if(command.order==='guard'){const fit=units.filter(u=>u.type!=='leader'&&(u.militia||u.type!=='worker'));for(const u of fit){g.interruptMission(u);delete u.standingGuard;}
      if(fit.length){const x=fit.reduce((v,u)=>v+u.x,0)/fit.length,z=fit.reduce((v,u)=>v+u.z,0)/fit.length;for(const id of manGatesAndTowers(g,fit,x,z)){watch.add(id);n++;const u=fit.find(u=>u.id===id)!;u.order='hold';u.pillage=-1;u.target=null;}}}
     for(const u of units){if(watch.has(u.id)||u.type==='leader'||!u.militia&&u.type==='worker')continue;g.interruptMission(u);delete u.standingGuard;const r=assignGuardDuty(g,u.id,command.order==='guard'?'post':'patrol',u.x,u.z);if(r.accepted){u.order='hold';u.pillage=-1;u.target=null;n++;}else why=r.reason;}}
    return n?{accepted:true,reason:{guard:`${n} standing guard here`,patrol:`${n} on patrol round here`,drill:`${n} drilling`,'stand-down':`${n} back at work, arms kept ready`,disband:`${n} leaving the army`,'call-up':`${n} back under arms`}[command.order]}:no(why);
   }
   case 'man-wall':{const foe=g.state.buildings.find(b=>b.id===command.wallId&&b.team!==0&&b.hp>0&&g.visibleAt(b.x,b.z));const units=command.unitIds.map(id=>g.state.units.find(u=>u.id===id&&u.team===0&&u.hp>0)).filter((u):u is NonNullable<typeof u>=>!!u),wall=g.state.buildings.find(b=>b.id===command.wallId&&b.team===0),n=wall?manWall(g,units,wall):0;if(foe){const foot=gunOrder(g,units,{at:foe}),sent=stormWall(g,foot,foe)+units.length-foot.length;return sent?{accepted:true,reason:''}:no('Nobody can go there');}
    return n?{accepted:true,reason:n<units.length?`${n} go up on the wall. There is no more room`:'Up on the wall'}:no('Nobody can go up there');}
   case 'pace':{
    const units=command.unitIds.map(id=>g.state.units.find(u=>u.id===id&&u.team===0&&u.hp>0)).filter((u):u is NonNullable<typeof u>=>!!u);if(!units.length)return no('Select people first');
    tellPace(g,units,command.run);return{accepted:true,reason:command.run?'They run':'They walk'};
   }
   case 'form-up':{
    const units=command.unitIds.map(id=>g.state.units.find(u=>u.id===id&&u.team===0&&u.hp>0)).filter((u):u is NonNullable<typeof u>=>!!u);
    if(!formUp(g,units,command.formation))return no('Formations are not available in this save');
    return{accepted:true,reason:'Formation set'};
   }
   case 'power':{
    if(!commandersOf(g,0).some(c=>c.id===command.commanderId))return no('Not one of your commanders');return callPower(g,command.commanderId,command.power);
   }
   case 'column':{
    const units=command.unitIds.map(id=>g.state.units.find(u=>u.id===id&&u.team===0&&u.hp>0)).filter((u):u is NonNullable<typeof u>=>!!u);if(!units.length)return no('Select people first');
    if(command.action==='pack')return packUp(g,units);
    if(command.x===undefined||command.z===undefined||command.facing===undefined)return no('Show where the line shall stand');
    return unfold(g,units,{x:command.x,z:command.z},command.facing);
   }
   case 'night-raid':return sendByNight(g,command.buildingId,command.deed,g.state.units.filter(u=>command.unitIds.includes(u.id)));
   case 'attack-town':{
    const units=command.unitIds.map(id=>g.state.units.find(u=>u.id===id&&u.team===0&&u.hp>0));if(units.some(u=>!u))return no('An original owned fighter is unavailable');
    g.clearSelect();for(const u of units)g.selectEntity(u!,true);return sendAtTown(g,command.hallId,command.goal);
   }
   case 'answer-defeat':return answerDefeat(g,command.frontId,command.answer);
   case 'band-word':return sendWord(g,0,command.band,command.deal,command.pay,command.against,command.foe);
   case 'band-answer':return answerDemand(g,0,command.band,command.yes);
   case 'clear-camp':applyEngineSelection(g,selection);return attackCamp(g,0,command.campId,command.count);
   case 'fall-back':{
    const units=command.unitIds.map(id=>g.state.units.find(u=>u.id===id&&u.team===0&&u.hp>0));
    if(units.some(u=>!u))return no('An original owned fighter is unavailable');
    g.clearSelect();for(const u of units)g.selectEntity(u!,true);
    const n=g.issueRetreat();return n?{accepted:true,reason:`${n} falling back home`}:no('Select fighters who can walk home');
   }
   case 'equipment-order':return orderEquipment(g,command.workplaceId,command.item,command.cancel,command.repeat);
   case 'building-repair':{
    const b=g.state.buildings.find(b=>b.id===command.buildingId&&b.team===0&&b.hp>0);if(!b)return no('Building unavailable');
    if(command.action==='queue')return queueBuildingRepair(g,b.id);
    if(command.action==='priority'){setBuildingRepairPriority(g,b,command.priority??1);return {accepted:true,reason:'Repair priority changed'};}
    const u=g.state.units.find(u=>u.id===b.repair?.actorId);if(!u)return no('No active repairer');pauseBuildingRepair(g,u);return {accepted:true,reason:'Repair paused; paid materials kept'};
   }
   case 'train-unit':return g.trainSelected(command.unitType,command.buildingId);
   case 'cancel-recruit':return cancelPlayerRecruit(g,command.buildingId);
   case 'barracks-drill':return g.orderBarracksDrill(command.buildingId,command.count,command.field);
   case 'dispatch-exploration':{applyEngineSelection(g,selection);return dispatchExploration(g,command.order);}
   case 'explorer-colony':return command.sea?answerSeaColony(g,command.partyId,command.accept):answerExplorerColony(g,command.partyId,command.accept);
   case 'recall-explorer':{
     const u=g.state.units.find(a=>a.id===command.unitId);
     if(!u?.expedition||u.expedition.returning||u.order!=='explore'||u.prisoner||u.emergency)return no('Explorer unavailable');
     return recallExplorer(g,u)?{accepted:true,reason:'Recall ordered'}:no('No reachable home for this explorer');
   }
   case 'recall-exploration':{const accepted=command.sea?recallPlayerSeaVoyage(g,command.partyId):recallExploration(g,command.partyId);return {accepted,reason:accepted?'Recall ordered':'Party unavailable'};}
   case 'begin-production':{
    if(!integer(command.workplaceId)||(command.unitId!==undefined&&!integer(command.unitId))||typeof command.recipe!=='string'||!Object.hasOwn(PRODUCTION_RECIPES,command.recipe))return no('Invalid recipe or original actor/workplace ID');
    const b=g.state.buildings.find(b=>b.id===command.workplaceId&&b.team===0&&b.hp>0),u=command.unitId===undefined?undefined:g.state.units.find(u=>u.id===command.unitId&&u.team===0&&u.hp>0);if(!b||command.unitId!==undefined&&!u)return no('The original owned workplace or person is unavailable');
    if(command.plan!==undefined){
     const plan=command.plan,recipe=command.recipe;
     if(!g.finished(b)||!matchesWorkplace(b.type,PRODUCTION_RECIPES[recipe].workplace)||plan!==null&&(!validPlan(plan)||plan.mode==='reserve'&&stockForOrder(g,recipe)===null))return no('Invalid production plan');
     const q=g.state.batchOrders??=[],i=q.findIndex(o=>o.site===b.id&&o.recipe===recipe&&o.plan);
     if(i>=0)q.splice(i,1);
     if(plan){
      if(q.length>=64)return no('Order list full');
      q.push({recipe,site:b.id,plan:{...plan}});
     }
     return {accepted:true,reason:plan?'Production set':'Stopped'};
    }
    if(command.cancelQueued){
     const q=g.state.batchOrders,i=q?.findIndex(o=>!o.plan&&o.site===b.id&&o.recipe===command.recipe)??-1;
     if(!q||i<0)return no('Order already started');
     const recipient=q[i].armorFor;if(recipient!==undefined){const cancelled=requestArmor(g,0,[recipient],true);if(cancelled.accepted)return cancelled;}
     q.splice(i,1);return {accepted:true,reason:'Order cancelled'};
    }
    const issue=productionIssue(g,command.recipe,b.id,command.unitId);
    if(issue&&command.unitId===undefined&&canWaitForBatch(issue)){
     const q=g.state.batchOrders??=[];
     if(q.length>=64)return no('Order list full');
     q.push({site:b.id,recipe:command.recipe});return {accepted:true,reason:'Queued'};
    }
    if(issue)return no(issue);
    const before=new Set(g.state.production?.projects.map(p=>p.id)||[]);
    if(!beginProduction(g,command.recipe,b.id,command.unitId))return no(g.state.banner||'Paid production admission failed');
    const extra=command.unitId===undefined?0:fillProductionSlots(g,command.recipe,b.id);
    return{accepted:true,reason:extra?`Actual inputs paid; ${extra+1} workplace slots started automatically`:'Actual inputs paid once; original person begins work',projectId:g.state.production?.projects.find(p=>!before.has(p.id)&&p.workplace===b.id&&p.recipe===command.recipe)?.id};
   }
   case 'pause-production':case 'resume-production':{
    if(!integer(command.projectId)||!g.state.production?.projects.some(p=>p.id===command.projectId&&p.team===0))return no('The original owned project is unavailable');
    if(command.kind==='resume-production'&&command.unitId!==undefined&&(!integer(command.unitId)||!g.state.units.some(u=>u.id===command.unitId&&u.team===0&&u.hp>0)))return no('The original owned person is unavailable');
    const accepted=command.kind==='pause-production'?pauseProductionProject(g,command.projectId):resumeProduction(g,command.projectId,command.unitId);return{accepted,reason:accepted?'Original paid project updated':'Original paid project cannot make that transition'};
   }
   case 'armor-repair':{const issue=armorRepairIssue(g,command.unitId,command.workplaceId);if(issue)return no(issue);const accepted=beginArmorRepair(g,command.unitId,command.workplaceId);return{accepted,reason:accepted?'Armor repair paid; same armor carried to tailor':g.state.banner||'Armor repair unavailable'};}
   case 'armor-repair-control':{const u=g.state.units.find(u=>u.id===command.unitId&&u.team===0);if(!u)return no('Original owned person unavailable');const accepted=command.action==='pause'?pauseArmorRepair(g,u):command.action==='resume'?resumeArmorRepair(g,u.id):cancelArmorRepair(g,u.id);return{accepted,reason:accepted?'Original armor repair updated':'Armor repair waits for its owner and tailor'};}
   case 'garment-repair':{const issue=garmentRepairIssue(g,command.unitId,command.slot,command.workplaceId);if(issue)return no(issue);const accepted=beginGarmentRepair(g,command.unitId,command.slot,command.workplaceId);return{accepted,reason:accepted?'Repair paid; original garment carried to clothing shelter':g.state.banner||'Repair unavailable'};}
   case 'garment-repair-control':{const u=g.state.units.find(u=>u.id===command.unitId&&u.team===0);if(!u)return no('Original owned person unavailable');const accepted=command.action==='pause'?pauseGarmentRepair(g,u):command.action==='resume'?resumeGarmentRepair(g,u.id):cancelGarmentRepair(g,u.id);return{accepted,reason:accepted?'Original garment repair updated':'Repair waits for an available owner and clothing shelter'};}
   case 'request-armor':return requestArmor(g,0,command.unitIds,command.cancel);
   case 'equip-armor':return equipArmor(g,command.unitId,command.armorId);
   case 'unequip-armor':return unequipArmor(g,command.unitId);
   case 'request-clay':return requestClay(g,command.depositId);
   case 'survey-fibre':case 'return-fibre':case 'equip-basket':case 'survey-clay':case 'equip-water-vessel':case 'swap-clothing':case 'gather-fibre':case 'gather-clay':case 'equip-clothing':{
    const accepted=command.kind==='survey-fibre'?surveyFibre(g,command.unitId):command.kind==='return-fibre'?returnFibreLoad(g,command.unitId):command.kind==='equip-basket'?equipBasket(g,command.unitId):command.kind==='survey-clay'?surveyClay(g,command.unitId):command.kind==='equip-water-vessel'?equipWaterVessel(g,command.unitId):command.kind==='swap-clothing'?swapClothing(g,command.unitId):command.kind==='gather-fibre'?beginFibreGather(g,command.unitId,command.patchId):command.kind==='gather-clay'?beginClayGather(g,command.unitId,command.depositId):equipClothing(g,command.unitId,command.item);
    if(accepted&&(command.kind==='swap-clothing'||command.kind==='equip-clothing')){
     const u=g.state.units.find(u=>u.id===command.unitId);
     if(u)u.manualDressWeather=clothingSeasonAt(localAirTemperature(g,u.x,u.z));
    }
    return{accepted,reason:accepted?'Original resident and goods updated':g.state.banner||'Physical request refused'};
   }
   case 'set-route-switches':{
    if(command.routes!==undefined)setRoutesEnabled(g,command.routes);
    if(command.waystations!==undefined)setWaystationsEnabled(g,command.waystations);
    if(command.raiders!==undefined)setRaidersTargetStops(g,command.raiders);
    return{accepted:true,reason:'Routes and waystations updated'};
   }
   case 'send-settlers':return sendSettlers(g);
   case 'recall-settlers':return recallSettlers(g,command.partyId);
   case 'town-focus':return setFocusMode(g,command.mode)?{accepted:true,reason:'Town focus updated'}:no('This world does not support new towns');
   case 'growth-policy':g.setGrowthPolicy(command.policy);return{accepted:true,reason:'Village growth updated'};
   case 'town-export':return exchangeOrder(g,command.from,command.to,command.good);
   case 'town-equipment':return requestTownEquipment(g,command.hall,command.equipment,command.stop);
   case 'outfit-village':
    if(g.state.ended)return no('The game has ended');
    if(command.standing){
     if(command.enabled)g.state.keepWardrobe=true;else delete g.state.keepWardrobe;
     return {accepted:true,reason:command.enabled?'Keeping a warm and a light outfit for each resident':'Wardrobe target stopped'};
    }
    if(command.enabled)g.state.outfitVillage=true;else delete g.state.outfitVillage;
    return {accepted:true,reason:command.enabled?'Warm clothing requested':'Clothing order stopped'};
   case 'build-household':return buildHousehold(g,command.building);
   case 'set-full-autonomy':
    if(command.enabled&&(g.state.ended||!g.tribe(0)?.alive))return no('There is no living village to govern');
    g.setFullAutonomy(command.enabled);return{accepted:true,reason:command.enabled?'Council in charge':'Manual control'};
   case 'advisor-mode':(g.state.advisors??={})[command.advisor]=command.mode;return {accepted:true,reason:'Advisor updated'};
   case 'set-auto-work':g.setAutoWork(command.enabled);return{accepted:true,reason:'Auto work updated'};
   case 'repel-raiders':{const r=repelRaiders(g,command.targetIds);return r?{accepted:true,reason:g.state.banner||'Defenders rallied'}:no('Select at least one visible hostile raider on land');}
   case 'foreign-person-order':return performContactAction(g,command.action,command.targetId,command.personId);
   case 'repel-raider':{const r=repelRaider(g,command.targetId);return r?{accepted:true,reason:g.state.banner||'Defenders rallied'}:no('Select a visible hostile raider on land');}
   case 'collect-water':return g.state.ended?no('The village has ended'):beginWaterCollections(g);
   case 'winter-training':setWinterTraining(g,command.on);return{accepted:true,reason:command.on?'Everybody trains in winter, in turns':'No more winter training'};
   case 'defense-horn':if(command.hall!==undefined&&!g.state.buildings.some(b=>b.id===command.hall&&b.team===0&&b.hp>0&&['townhall','barracks'].includes(b.type)&&g.finished(b)))return no('Choose a completed hall or barracks');if(command.empire)soundHorn(g,villageCenters(g,0),true);else g.soundDefenseHorn(command.hall);return{accepted:true,reason:g.state.banner||'Defense horn sounded'};
   case 'recall':if(command.hall!==undefined&&!g.state.buildings.some(b=>b.id===command.hall&&b.team===0&&b.hp>0&&['townhall','barracks'].includes(b.type)&&g.finished(b)))return no('Choose a completed hall or barracks');g.soundRecall(command.hall);return{accepted:true,reason:g.state.banner||'Recall issued'};
   case 'production-control':{
    const project=g.state.production?.projects.find(p=>p.id===command.projectId&&p.team===0);if(!project)return no('Original paid project unavailable');
    const accepted=command.action==='unload'?unloadProductionProject(g,project.id):command.action==='pause'?pauseProductionProject(g,project.id):resumeProduction(g,project.id,command.unitId);
    return{accepted,reason:accepted?'Original paid project updated':g.state.banner||'Project cannot make that transition',projectId:project.id};
   }
   case 'dairy-clean':case 'dairy-discard':{
    const project=g.state.production?.projects.find(p=>p.id===command.projectId&&p.team===0);if(!project)return no('Original vessel project unavailable');
    const accepted=command.kind==='dairy-clean'?queueDairyVesselCleaning(g,project.id,command.unitId):discardDairyProject(g,project.id);return{accepted,reason:accepted?'Original held vessel updated':g.state.banner||'Vessel request refused',projectId:project.id};
   }
   case 'found-wonder':{const r=foundWonder(g,0,command.family as never,{...(command.x!==undefined&&command.z!==undefined?{site:{x:command.x,z:command.z}}:{}),...(command.look?{look:command.look}:{})});return r.ok?{accepted:true,reason:`Work begins on a ${wonderLabel(command.family)}`}:no(r.reason);}
   case 'assign-job':{if(!selection.selectedUnitIds.length)return no('Select an adult first');applyEngineSelection(g,selection);
    const job=command.job,blocked=g.assignJob(job,{sendSoldiersToWork:true});if(blocked!==undefined)return no(blocked);
    const ids=new Set(selection.selectedUnitIds),ok=g.state.units.some(u=>ids.has(u.id)&&(u.nextManualJob===job|| (job==='auto'||job==='rest'?!u.jobLock:job==='hold'?u.order==='hold':job==='drill'?u.drill!==undefined:u.jobLock&&u.job===(job==='hunt'?'food':job))));return{accepted:ok,reason:ok?'Order issued':g.state.banner||'No selected adult can take this order'};}
   case 'mine-node':{const r=mineInspectedNode(g,command.ore,command.nodeId);g.banner(r.reason,4);return {accepted:r.ok,reason:r.reason};}
   case 'gather-iron':{
    const node=g.state.iron.find(n=>n.id===command.nodeId&&n.kind==='iron'&&n.amount>0&&g.exploredAt(n.x,n.z));
    if(!node)return no('Choose an explored iron seam with ore remaining');
    const issue=g.ironMiningIssue();if(issue!==null)return no(issue);
    const originalIds=new Set(selection.selectedUnitIds);
    const eligible=g.state.units.filter(u=>originalIds.has(u.id)&&u.team===0&&u.hp>0&&u.type==='worker'&&!u.militia&&!u.prisoner&&u.boat?.phase!=='aboard'&&!isDependent(g,u)&&!u.standingGuard&&!onGuardDuty(g,u)&&!hasPrisonerGuardDuty(g,u.id));
    if(!eligible.length)return no('No selected civilian can mine this seam');
    applyEngineSelection(g,{selectedUnitIds:eligible.map(u=>u.id)});
    const n=g.issueGather(node);return n?{accepted:true,reason:`${n} ${n===1?'resident':'residents'} sent to mine iron`}:no(g.state.banner||'No selected civilian could take this mining order');
   }
   case 'make-camp':{const r=makeCamp(g,command.unitIds);g.banner(r.reason,4);return r;}
   case 'leave-camp':{const n=leaveOwnCamp(g,command.buildingId);return{accepted:n>0,reason:n?'They are coming home':'Nobody lives there'};}
   case 'raise-outpost':{const r=raiseOutpost(g,command.buildingId);g.banner(r.reason,5);return r;}
   case 'guard-outpost':{const n=guardFrontier(g,command.buildingId);return{accepted:n>0,reason:n?`${n} on the way to the outpost`:'No spare fighters'};}
   case 'reclaim-site':return orderReclaim(g,command.buildingId);
   case 'rename-town':return renameTown(g,command.hall,command.name);
   case 'rename-people':return renamePeople(g,command.name);
   case 'toggle-continuous-mining':{
    const b=g.state.buildings.find(b=>b.id===command.buildingId&&b.team===0&&b.type==='quarry'&&g.finished(b));if(!b)return no('Choose a completed quarry');
    const ore=command.ore??'stone',set=new Set(b.continuousMining??[]);if(set.has(ore))set.delete(ore);else set.add(ore);b.continuousMining=[...set];
    if(set.has(ore))staffQuarry(g,b.id,ore,true);
    return {accepted:true,reason:set.has(ore)?'Continuous mining enabled':'Continuous mining stopped'};
   }
   case 'crop-trial':{
    const t=g.tribe(0),crop=command.crop;
    if(g.state.ended)return no('The campaign has ended');
    if(t.cultivated?.includes(crop))return no('This crop is already known');
    if(plotsOn(g)&&!t.cropTrial){const r=sowPlot(g,0,crop);return{accepted:r.accepted,reason:r.reason};}
    if(t.cropTrial&&t.cropTrial.kind!==crop)return no('Finish the current seed trial first');
    if(!t.cropTrial&&(t.cropSamples?.[crop]??0)<trialSamples(g,0))return no('Bring more seed samples home');
    if(!cropTrialWorkplace(g,0))return no('A reachable hearth or camp seed patch is needed');
    if(!beginCropTrial(g,crop))return no('A free adult and an open, reachable trial position are needed');
    return {accepted:true,reason:'Cultivation trial assigned · '+crop};
   }
   case 'seek-crop-samples':{
    if(g.state.ended)return no('The campaign has ended');
    const sent=seekCropSamples(g);return {accepted:sent>0,reason:g.state.banner};
   }
   case 'field-order':{
    const b=g.state.buildings.find(site=>site.id===command.buildingId&&site.type==='farm'&&site.team===0&&site.hp>0&&g.finished(site));
    if(!b||g.state.ended)return no('Choose a finished field in your village');
    const action=command.action;
    if(action==='staff')return {accepted:staffField(g,b)>0,reason:g.state.banner};
    if(action==='deliver'||action==='release')return directFieldCrew(g,b,action==='release');
    if(action==='rest'||action==='resume'){
     if(!setFieldRest(g,b.id,action==='rest'))return no('Rest a field in spring before sowing');
     return {accepted:true,reason:action==='rest'?'Field resting this year':'Ready for sowing'};
    }
    if(!setFieldCrop(g,b.id,action))return no('Try growing this crop at a hearth first');
    return {accepted:true,reason:'Planting plan updated · '+action};
   }
   case 'staff-quarry':{applyEngineSelection(g,selection);const n=staffQuarry(g,command.buildingId,command.ore);return {accepted:n>0,reason:g.state.banner||'Mining order processed'};}
   case 'visit-find':{const r=visitFind(g,command.id,selection.selectedUnitIds);return {accepted:r.ok,reason:r.reason};}
   case 'answer-proposal':return answerProposal(g,0,command.proposalId,command.accept);
   case 'governance':{const r=command.action==='cancel-debts'?cancelDebts(g,0):command.action==='stores-auto'||command.action==='stores-common'||command.action==='stores-families'?setCustom(g,0,command.action.slice(7) as 'auto'|'common'|'families'):command.action==='adopt'?adoptGovernment(g,0,command.id??''):command.action==='appoint'?appointGovernor(g,0,command.hallId??-1,command.unitId??-1):command.action==='dismiss'?dismissGovernor(g,0,command.hallId??-1):setPolicy(g,0,command.id??'',command.action==='policy-on');
    if(r.ok&&command.action==='adopt'&&g.state.realm){
     for(const b of g.state.buildings)if(b.team===0&&b.type==='townhall'&&b.hp>0&&g.finished(b))delegateTown(g,b.id);
    }
    return r.ok?{accepted:true,reason:r.reason}:no(r.reason);}
   case 'marry-houses':{
    const other=g.tribe(command.team);if(!other||command.team===0||command.team===3)return no('That society is not known');
    const cold=kinDealRefusal(g,command.team);if(cold)return no(cold);const r=marryHouses(g,0,command.team);return r?{accepted:true,reason:`A marriage binds the houses (${r.why[0]})`}:no('No suitable match, or a house is too small to exchange spouses');
   }
   case 'foster-houses':case 'exchange-hostages':{
    const other=g.tribe(command.team);if(!other||command.team===0||command.team===3)return no('That society is not known');
    const cold=kinDealRefusal(g,command.team);if(cold)return no(cold);const fos=command.kind==='foster-houses',r=(fos?fosterHouses:exchangeHostages)(g,0,command.team);
    return r?{accepted:true,reason:`${fos?'Children are fostered':'Hostages are exchanged'} (${r.why[0]})`}:no(fos?'No child to foster, or a house is too small, or you are at war':'No kinsman to send, or a house is too small, or you are at war');
   }
   case 'pay-blood-price':{const r=payBloodPrice(g,command.team);return r.ok?{accepted:true,reason:r.reason}:no(r.reason);}
   case 'take-in-refugees':case 'turn-away-refugees':{const r=answerRefugees(g,command.team,command.kind==='take-in-refugees');return r.ok?{accepted:true,reason:r.reason}:no(r.reason);}
   case 'free-captives':{const held=g.state.units.filter(u=>u.team===0&&u.hp>0&&(u.enslavedFrom===command.team||u.prisoner?.captorTeam===0&&u.prisoner.phase!=='released'&&u.prisoner.originTeam===command.team));if(!held.length)return no('No captives from that society');for(const u of held)if(u.prisoner)releasePrisoner(g,u.id);if(held.some(u=>u.enslavedFrom===command.team))freePeople(g,command.team);return{accepted:true,reason:'Captives released; people in custody walk home with their belongings'};}
   case 'repatriate-captive':{const u=g.state.units.find(u=>u.id===command.unitId),p=u?.prisoner;if(p)return p.captorTeam===0&&p.phase!=='released'&&releasePrisoner(g,command.unitId)?{accepted:true,reason:'Released; walking home with belongings'}:no('That person is not held in your custody');return repatriateCaptive(g,command.unitId)?{accepted:true,reason:'Released; walking home with belongings'}:no('That captive cannot be sent home now');}
   case 'escort-captive':{const u=g.state.units.find(u=>u.id===command.unitId),p=u?.prisoner;if(p)return p.captorTeam===0&&p.phase!=='released'?assignPrisonerGuard(g,command.unitId):no('That person is not held in your custody');return sendCaptiveEscort(g,command.unitId)?{accepted:true,reason:'A guard will escort them'}:no('No spare guard to escort');}
   case 'set-formation':return setPreferredFormation(g,command.formation)?{accepted:true,reason:'Groups of four or more will form up this way when ordered to move'}:no('Combat doctrine is not enabled for this save');
   case 'guard-duty':{
    const u=g.state.units.find(u=>u.id===command.unitId&&u.team===0&&u.hp>0&&!u.prisoner);if(!u)return no('Original owned person unavailable');
    const r=assignGuardDuty(g,u.id,command.duty,u.x,u.z);return r.accepted?{accepted:true,reason:command.duty==='patrol'?'On patrol':'Standing watch'}:no(r.reason);
   }
   case 'tower-guard':{const u=g.state.units.find(u=>u.id===command.unitId&&u.team===0&&u.hp>0&&!u.prisoner);if(!u)return no('Original owned person unavailable');const r=assignTowerGuard(g,u.id,command.buildingId);return r.accepted?{accepted:true,reason:'Climbing to the watchtower'}:no(r.reason);}
   case 'form-squads':{const r=formSquads(g,command.size as SquadSize,0);return r.accepted?{accepted:true,reason:g.state.banner||'Squads formed'}:no(r.reason);}
   case 'man-walls':{const r=manWalls(g,command.unitIds,0);return r.accepted?{accepted:true,reason:r.reason}:no(r.reason);}
   case 'disband-squads':{const n=disbandSquads(g,0);return n?{accepted:true,reason:`${n} squads disbanded; people keep their weapons`}:no('There are no squads');}
   case 'squad-order':{const r=setSquadOrder(g,command.squadId,command.order,command.x,command.z,!!command.rotate);return r.accepted?{accepted:true,reason:r.reason}:no(r.reason);}
   case 'release-guard':{const u=g.state.units.find(u=>u.id===command.unitId&&u.team===0);if(!u)return no('Original owned person unavailable');delete u.standingGuard;return releaseGuardDuty(g,u.id)?{accepted:true,reason:'Back to ordinary work'}:no('That person is not on duty');}
   case 'accept-capitulation':return acceptCapitulation(g,command.frontId,command.outcome,0);
   case 'accept-conquest':return acceptConquest(g,command.frontId,command.choice,command.people);
   case 'declare-war':{const t=g.state.tribes.find(t=>t?.id===command.team);if(!t?.alive||t.id===0||t.id===3)return no('Nobody there to declare war on');if(societyRelation(g,0,t.id).hostile||t.hostile)return no(`Already at war with ${t.name}`);t.compactUntil=0;if(!declareSocietyHostility(g,0,t.id))return no('War cannot be declared on them');lifeEvent(g,0,`War was declared on ${t.name}.`);return{accepted:true,reason:`War is declared on ${t.name}`};}
   case 'peace-terms':{const o=(g.isFoe(0,command.team)?peaceOptions(g,0,command.team):landOptions(g,command.team)).find(o=>o.id===command.option);if(!o)return no('That can no longer be offered');const r=sendPeace(g,o.terms,0);return r.ok?{accepted:true,reason:r.reason}:no(r.reason);}
   case 'answer-terms':return answerEnvoy(g,command.envoyId,command.accept)?{accepted:true,reason:command.accept?'It is agreed':'Their envoy goes home'}:no('Nobody waits for an answer');
   case 'propose-peace':{const term=command.term??'whitePeace';return g.proposePeace(command.team,term)?{accepted:true,reason:'A messenger carries your offer of peace'}:no(peaceOfferIssue(g,command.team)??'Peace or a ceasefire can be offered to a known tribe you are at war with, at odds with, or have only just met');}
   case 'accept-peace':{const o=g.tribe(command.team)?.peaceOffer;if(!o||o.expires<=g.state.time)return no('There is no peace offer from them now');return g.resolvePeaceTerm(command.team,o.term)?{accepted:true,reason:'Peace accepted'}:no('They cannot agree to these terms right now');}
   case 'decline-peace':{if(!g.tribe(command.team)?.peaceOffer)return no('There is no peace offer from them now');rejectPeace(g,command.team);return{accepted:true,reason:'Peace offer declined'};}
   case 'refuse-capitulation':{const ok=refuseCapitulation(g,command.frontId,0);return ok?{accepted:true,reason:'Terms refused; they will resist harder'}:no('No offer to refuse here');}
   case 'commander-order':{
    const c=command;
    if(c.action==='appoint'||c.action==='replace'){if(c.unitId===undefined||!c.commandKind||c.action==='replace'&&c.replacesId===undefined)return no('Appoint needs a person and a command kind');return appointCommander(g,c.unitId,c.commandKind,{team:0,replaces:c.action==='replace'?c.replacesId:undefined});}
    const mine=c.commanderId!==undefined?commandersOf(g,0).find(x=>x.id===c.commanderId):undefined;if(!mine)return no('Not one of your commanders');
    if(c.action==='assign')return assignToCommander(g,mine.id,c.ids??[]);
    if(c.action==='release')return releaseFromCommander(g,mine.id,c.ids??[]);
    return c.promotionId?promoteCommander(g,mine.id,c.promotionId):no('Choose a promotion');
   }
   case 'naval-order':{
    const c=command;
    if(c.action==='improve')return c.dockId!==undefined?improveHarbour(g,c.dockId,0,c.work):no('Choose a dock');
    if(c.action==='port-work')return c.dockId!==undefined&&c.work&&c.builderId!==undefined?beginPortWork(g,c.dockId,c.work,c.builderId,0):no('Port work needs a dock, a work and a builder');
    if(c.action==='resume-port-work')return c.projectId!==undefined&&c.builderId!==undefined?resumePortWork(g,c.projectId,c.builderId):no('Choose the paused work and a new builder');
    if(c.action==='resume-commission')return c.projectId!==undefined&&c.builderId!==undefined?resumeVesselCommission(g,c.projectId,c.builderId,0):no('Choose the paused hull and a replacement shipwright');
    if(c.action==='commission')return c.dockId!==undefined&&c.design&&c.builderId!==undefined?commissionVessel(g,c.dockId,c.design,c.builderId,0):no('A hull needs a dock, a design and a shipwright');
    if(c.action==='caulk')return c.boatId!==undefined?caulkVessel(g,c.boatId,0):no('Choose the hull to caulk');
    if(c.action==='attack')return c.boatId!==undefined&&c.targetBoatId!==undefined?attackBoat(g,c.boatId,c.targetBoatId,0):no('Choose your hull and the hull to attack');
    if(c.action==='board')return c.boatId===undefined?no('Choose your hull'):c.targetBoatId!==undefined?beginBoarding(g,c.boatId,c.targetBoatId,0):boardNearest(g,c.boatId,0);
    return c.boatId!==undefined?resupplyVessel(g,c.boatId,{food:c.food,missileLoads:c.missileLoads},0):no('Choose the hull to resupply');
   }
   case 'boat-stop':{
    const boat=g.state.boats?.find(b=>b.id===command.boatId&&b.team===0&&b.hp>0);if(!boat)return no('Original owned boat unavailable');
    const captain=g.state.units.find(u=>u.id===boat.captain&&u.hp>0&&u.team===boat.team&&u.boat?.id===boat.id&&u.boat.phase==='aboard');if(!captain)return no('Original aboard captain unavailable');
    delete boat.exploration;captain.order='hold';g.invalidateRoute(captain);return{accepted:true,reason:'Actual boat stopped'};
   }
   case 'world-action':return testAction(g,command.action,true)?{accepted:true,reason:'Village updated'}:no(g.state.banner||'Action unavailable');
   case 'world-age':
    if(command.age>10)return no('Age unavailable');
    testSetAge(g,command.age,true);return {accepted:true,reason:'Age updated'};
   case 'world-weather':g.state.weather=command.weather;g.state.weatherT=180;return {accepted:true,reason:'Weather updated'};
   case 'world-conflict':g.state.conflict=command.conflict;return {accepted:true,reason:'Raid schedule updated'};
   case 'world-reveal':g.revealMap=command.enabled;g.updateVision(0);if(command.enabled)introduceEveryone(g);return {accepted:true,reason:command.enabled?'Map revealed':'Visibility restored'};
   case 'world-relations':{
    const t=g.state.tribes.find(t=>t.alive&&t.id===command.team&&t.id!==0&&t.id!==3);
    if(!t)return no('No such neighbour');
    if(command.hostile){t.recoveryUntil=0;g.makeHostile(t.id);}else g.agreeTruce(t.id);
    return {accepted:true,reason:'Relations updated'};
   }
   case 'world-civs':
   case 'lab-civs':{
    if(command.kind==='lab-civs'&&!g.testMode)return no('Test Lab only');
    const c=g.state.civs??=emptyCivsState(),names:string[]=[];
    for(let i=0;i<command.count&&openSlots(g,ARRIVAL_RULES.handCap)>0;i++){
     const id=c.nextId++,at=g.state.time;
     const res=landArrival(g,{id,at,lands:at,side:RUMOUR_SIDES[id%4],kind:ARRIVAL_KINDS[id%ARRIVAL_KINDS.length]},command.strength,0,false,ARRIVAL_RULES.handCap);
     if(res){c.arrivals++;names.push(res.name+' ('+res.people.length+')');}
    }
    const why=names.length<command.count?'No open land left for more':'';
    if(!names.length)return no(why);
    g.rebuildWalk();g.updateVision();
    return {accepted:true,reason:[names.join(', '),why].filter(Boolean).join(' · ')};
   }
   case 'town-tax':return setTownTax(g,command.hall,command.rate,command.good);
   case 'town-troops':return callTownTroops(g,command.hall,command.count);
   case 'town-aid':return aidTown(g,command.hall);
   case 'empire-muster':return callEmpireTroops(g);
   case 'empire-labor':return levyEmpireLabor(g);
   case 'empire-tribute':return setEmpireTribute(g,command.rate,command.good);
   case 'town-purpose':{const r=setTownPurpose(g,command.hall,command.purpose);return {accepted:r.ok,reason:r.reason};}
   case 'town-speciality':{const r=setHallSpeciality(g,command.hall,command.speciality??null);return {accepted:r.ok,reason:r.reason};}
   case 'arm-town':{
    const hall=g.state.buildings.find(b=>b.id===command.hall&&b.team===0&&b.type==='townhall'&&b.hp>0&&g.finished(b));if(!hall)return no('Choose a completed town hall');
    armTownDefense(g,hall,command.empire);return {accepted:true,reason:g.state.banner||'Arming ordered'};
   }
   case 'town-auto':{
    const record=g.state.settlements?.halls.find(h=>h.hall===command.hall&&!h.intent&&h.stage!=='breakaway');
    if(!record||record.hall===g.state.settlements?.capital)return no('Choose an outlying hall');
    const r=setPolicyPaused(g,{kind:'village',hallId:record.hall},!command.enabled);
    return {accepted:r.ok,reason:r.reason};
   }
   case 'settlement-decision':{
    const r=answerEraChoice(g,command.option)??answerArrivalOption(g,command.option)??answerSettlementOption(g,command.option);
    if(!r)return no('That decision has closed');
    g.banner(r.reason,5);return {accepted:r.ok,reason:r.reason};
   }
   case 'answer-party':case 'found-town':{
    const {x,z}=command;
    if((x===undefined)!==(z===undefined)||x!==undefined&&(!Number.isFinite(x)||!Number.isFinite(z)))return no('Choose a site on the map');
    const result=command.kind==='answer-party'?answerParty(g,command.partyId,command.choice,x===undefined?undefined:{x,z:z!}):
      foundHearth(g,{x:command.x,z:command.z},command.charter,{speciality:command.speciality,purpose:command.purpose});
    g.banner(result.reason,6);
    return {accepted:result.ok,reason:result.reason};
   }
   case 'era-choice':return eraChoice(g,0,command.buildingId,command.choice);
   case 'grow-building':{const r=orderGrowth(g,command.buildingId,command.way,0);return{accepted:r.accepted,reason:r.reason};}
   case 'use-floor':return useFloor(g,command.buildingId,command.home,0);
   case 'drop-growth':{const b=g.state.buildings.find(b=>b.id===command.buildingId&&b.team===0);if(!b)return{accepted:false,reason:'Choose one of your buildings'};dropGrowth(g,b);cancelExpansion(g,b);return{accepted:true,reason:'Stopped'};}
   case 'raise-floor':return queueRaise(g,command.buildingId,undefined,0);
   case 'clear-debris':{
    const hall=g.state.buildings.find(b=>b.id===command.buildingId&&b.team===0&&b.type==='townhall'&&b.hp>0&&g.finished(b));
    const sites=g.state.ruins?.sites;
    const i=sites?.findIndex(s=>s.id===command.ruinId&&s.kind==='village'&&s.team===0)??-1;
    if(!hall||!sites||i<0)return no('No debris here');
    if(workshopSalvageUnits(g,sites[i])>0)return no('Send a worker to recover the workshop goods before clearing debris.');
    const src=sites[i].src;const original=src===undefined?undefined:g.state.buildings.find(b=>b.id===src&&b.hp<=0);if(original)original.dismantled=true;
    sites.splice(i,1);g.state.walkDirty=true;g.workBoard.reset();
    return {accepted:true,reason:'Debris cleared'};
   }
   case 'construction-priority':case 'site-preparation-pause':case 'paused-plan':case 'queue-construction':case 'order-construction':case 'craft-site-control':{
    const b=g.state.buildings.find(b=>b.id===command.buildingId&&b.team===0&&b.hp>0);if(!b)return no('Original owned building unavailable');
    if((command.kind==='queue-construction'||command.kind==='order-construction')&&selectedOwnedPeople(g,selection).length!==selection.selectedUnitIds.length)return no('An explicitly selected original resident is unavailable');let accepted=false;
    if(command.kind==='construction-priority')accepted=setConstructionPriority(g,b,command.priority);
    else if(command.kind==='site-preparation-pause')accepted=setSitePreparationPaused(g,b,command.paused);
    else if(command.kind==='paused-plan'){if(!b.plannedCost)return no('This building has no paid construction plan');b.planPaused=command.paused;accepted=true;}
    else if(command.kind==='queue-construction'){const result=queueConstruction(g,b,selectedOwnedPeople(g,selection));accepted=result.accepted;g.banner(result.reason,3);}
    else if(command.kind==='order-construction')accepted=orderConstruction(g,b,selectedOwnedPeople(g,selection));
    else{const job=craftSiteReport(g,b)?.jobs.find(j=>j.kind===command.jobKind&&j.projectId===command.projectId&&j.actorId===command.actorId);if(!job)return no('Original workplace task unavailable');accepted=controlCraftSiteJob(g,b,job,command.action);}
    return{accepted,reason:accepted?'Original building/task updated':(command.kind==='craft-site-control'&&command.jobKind==='production'?g.state.production?.projects.find(p=>p.id===command.projectId)?.blockedReason:undefined)||g.state.banner||'Waiting for an available worker and a clear route'};
   }
   case 'gather-targets':{const n=orderGatherTargets(g,command.stoneIds,command.animalIds);return{accepted:n>0,reason:n>0?'Gathering ordered':g.state.banner||'No stone or animal could be ordered'};}
   case 'mark-chop':{const n=g.markChop(command.treeIds,command.clear!==false);return{accepted:n>0,reason:n>0?'Trees marked for felling':g.state.banner||'No tree could be marked'};}
   case 'construction-queue-control':{
    const u=g.state.units.find(u=>u.id===command.unitId&&u.team===0&&u.hp>0);if(!u)return no('Original owned builder unavailable');
    const accepted=command.action==='pause'?pauseConstructionQueue(g,u):command.action==='resume'?resumeConstructionQueue(g,u):command.siteId!==undefined&&editConstructionQueue(g,u,command.siteId,command.action);
    return{accepted:!!accepted,reason:accepted?'Original builder queue updated':'Queue request refused'};
   }
   default:return no('This gameplay command is not implemented');
  }
}

/** Explicit flat registry: no arbitrary Game method names or executable closures. */
export function isEngineDispatchCommand(value:unknown):value is EngineDispatchCommand{
 if(!object(value)||typeof value.kind!=='string')return false;
 if(value.kind==='husbandry-order'&&(value.action==='policy'?!isPenPolicy(value.policy):value.policy!==undefined))return false;
 const bool=(v:unknown)=>typeof v==='boolean',id=(v:unknown)=>integer(v),optionalId=(v:unknown)=>v===undefined||id(v);
 const action=(v:unknown)=>v==='pause'||v==='resume'||v==='unload';
 const schema:Record<string,Record<string,(v:unknown)=>boolean>>={
  'propose-needs-trade':{team:id,give:playerTradeGood,get:playerTradeGood,amount:v=>Number.isSafeInteger(v)&&Number(v)>=1&&Number(v)<=480,counterTo:optionalId,expectedReturn:optionalId},
  'take-best-offer':{key:v=>typeof v==='string'&&v.length<120},
  'answer-needs-trade':{offerId:id,accept:bool},
  'send-expedition':{unitIds:v=>Array.isArray(v)&&v.length>=1&&v.length<=12&&v.every(x=>integer(x)),x:v=>typeof v==='number'&&Number.isFinite(v),z:v=>typeof v==='number'&&Number.isFinite(v)},
  'sell-captive':{prisonerId:id,buyerId:id},
  'face-building':{buildingId:id},
  'adorn':{adorn:v=>object(v)&&(v.target==='regalia'||(v.target==='charter')||(v.target==='building'||v.target==='wonder'||v.target==='glazing'||v.target==='tapestry')&&integer(v.id)||v.target==='hanging'&&integer(v.id)&&(v.cloth==='blueCloth'||v.cloth==='purpleCloth'))},
  'craft-container':{container:v=>v==='amphora'||v==='storageJar',count:v=>Number.isSafeInteger(v)&&Number(v)>=1&&Number(v)<=6},
  'transfer-migrants':{direction:v=>v==='send'||v==='receive',unitIds:v=>Array.isArray(v)&&v.length>=1&&v.length<=3&&v.every(x=>integer(x)),counterpartId:id,payKind:v=>typeof v==='string'&&['food','wood','stone','copper','iron','coins'].includes(v)},
  'press-regional':{good:v=>v==='oliveOil'||v==='wine',batches:v=>Number.isSafeInteger(v)&&Number(v)>=1&&Number(v)<=6},
  'consume-regional':{good:v=>v==='oliveOil'||v==='wine',jars:v=>Number.isSafeInteger(v)&&Number(v)>=1&&Number(v)<=12},
  'mint-coins':{copper:v=>Number.isSafeInteger(v)&&Number(v)>=1&&Number(v)<=24},
  'strike-silver':{silver:v=>Number.isSafeInteger(v)&&Number(v)>=1&&Number(v)<=8},
  'melt-coins':{coins:v=>Number.isSafeInteger(v)&&Number(v)>=6&&Number(v)<=144},
  'husbandry-order':{penId:id,policy:v=>v===undefined||isPenPolicy(v),action:v=>typeof v==='string'&&(HUSBANDRY_ACTIONS as readonly string[]).includes(v),species:v=>v===undefined||['goat','sheep','horse','cattle','donkey','camel','ox','boar'].includes(v as string),unitId:optionalId,group:v=>v===undefined||typeof v==='boolean',animalId:optionalId},
  'begin-era-upgrade':{buildingId:id,mode:v=>v==='rebuild'||v==='extend',side:v=>v===undefined||['north','south','east','west'].includes(v as string)},
  'era-upgrade-pause':{buildingId:id,paused:bool},
  'try-method':{method:validMethodId,unitId:optionalId},'wonder-method':{method:validMethodId,unitId:optionalId},'spare-hands':{spare:v=>v===0||v===1||v===2},
  'sow-plot':{crop:v=>v==='grain'||v==='pulses'||v==='tubers',x:v=>v===undefined||typeof v==='number'&&Number.isFinite(v),z:v=>v===undefined||typeof v==='number'&&Number.isFinite(v),unitIds:v=>v===undefined||Array.isArray(v)&&v.length<=600&&Array.from(v).every(id)},'drop-plot':{plotId:id},'gather-seed':{nodeId:id,unitIds:v=>v===undefined||Array.isArray(v)&&v.length<=600&&Array.from(v).every(id)},
  'season-camp':{x:v=>typeof v==='number'&&Number.isFinite(v),z:v=>typeof v==='number'&&Number.isFinite(v),unitIds:v=>v===undefined||Array.isArray(v)&&v.length<=600&&Array.from(v).every(id)},'end-season-camp':{campId:id},'camp-marriages':{open:bool},
  'cancel-interaction':{},'hunt-animal':{animalId:id},'clear-orders':{unitIds:v=>v===undefined||Array.isArray(v)&&v.length<=600&&Array.from(v).every(id)&&new Set(v).size===v.length,animalId:optionalId},'hold-selected':{unitIds:v=>Array.isArray(v)&&v.length<=600&&Array.from(v).every(id)&&new Set(v).size===v.length},
  pause:{paused:bool},speed:{speed:validSimulationSpeed,resume:v=>v===undefined||bool(v)},
  move:{unitIds:v=>Array.isArray(v)&&v.length>0&&v.length<=600&&Array.from(v).every(id)&&new Set(v).size===v.length,x:v=>typeof v==='number'&&Number.isFinite(v),z:v=>typeof v==='number'&&Number.isFinite(v),attackMove:v=>v===undefined||bool(v),sent:v=>v===undefined||v===true},
  attack:{unitIds:v=>Array.isArray(v)&&v.length>0&&v.length<=600&&Array.from(v).every(id)&&new Set(v).size===v.length,targetId:id,targetKind:v=>v==='unit'||v==='building'},
  'fire-word':{unitIds:v=>Array.isArray(v)&&v.length>0&&v.length<=600&&Array.from(v).every(id)&&new Set(v).size===v.length,word:v=>v==='hold'||v==='fire'||v==='free'||v==='down'||v==='up'||v==='high'||v==='flat'},
  'guns':{unitIds:v=>Array.isArray(v)&&v.length>0&&v.length<=600&&Array.from(v).every(id)&&new Set(v).size===v.length,order:v=>v==='hold'||v==='free'},'assault':{unitIds:v=>Array.isArray(v)&&v.length>0&&v.length<=600&&Array.from(v).every(id)&&new Set(v).size===v.length,targetId:optionalId,targetKind:v=>v===undefined||v==='unit'||v==='building'},'soldier-life':{unitIds:v=>Array.isArray(v)&&v.length>0&&v.length<=600&&Array.from(v).every(id)&&new Set(v).size===v.length,order:v=>['guard','patrol','drill','stand-down','disband','call-up'].includes(v as string)},'man-wall':{unitIds:v=>Array.isArray(v)&&v.length>0&&v.length<=600&&Array.from(v).every(id)&&new Set(v).size===v.length,wallId:id},'pace':{unitIds:v=>Array.isArray(v)&&v.length>0&&v.length<=600&&Array.from(v).every(id)&&new Set(v).size===v.length,run:v=>typeof v==='boolean'},'power':{commanderId:id,power:v=>(POWERS as readonly unknown[]).includes(v)},'column':{unitIds:v=>Array.isArray(v)&&v.length>0&&v.length<=600&&Array.from(v).every(id)&&new Set(v).size===v.length,action:v=>v==='pack'||v==='unfold',x:v=>v===undefined||typeof v==='number'&&Number.isFinite(v),z:v=>v===undefined||typeof v==='number'&&Number.isFinite(v),facing:v=>v===undefined||typeof v==='number'&&Number.isFinite(v)},'form-up':{unitIds:v=>Array.isArray(v)&&v.length>0&&v.length<=600&&Array.from(v).every(id)&&new Set(v).size===v.length,formation:v=>validFormationKind(v)},
  'night-raid':{unitIds:v=>Array.isArray(v)&&v.length>0&&v.length<=600&&Array.from(v).every(id),buildingId:id,deed:v=>v==='steal'||v==='burn'||v==='spy'},
  'attack-town':{unitIds:v=>Array.isArray(v)&&v.length>0&&v.length<=600&&Array.from(v).every(id)&&new Set(v).size===v.length,hallId:id,goal:isTownGoal},'answer-defeat':{frontId:id,answer:v=>v==='yield'||v==='pay'||v==='fight'},
  'band-word':{band:id,deal:v=>typeof v==='string'&&['stay','hire','land','ransom','rival'].includes(v),pay:v=>v==='food'||v==='coins',against:optionalId,foe:optionalId},'band-answer':{band:id,yes:bool},
  'clear-camp':{campId:id,count:v=>Number.isSafeInteger(v)&&Number(v)>0&&Number(v)<=64},
  'fall-back':{unitIds:v=>Array.isArray(v)&&v.length>0&&v.length<=600&&Array.from(v).every(id)&&new Set(v).size===v.length},
  'draft-cart':{unitId:id,mode:v=>v==='hitch'||v==='detach'},
  'siege-order':{action:v=>typeof v==='string'&&['mount','dismount','saddle','build','deploy','recall'].includes(v),unitId:optionalId,deviceKind:v=>v===undefined||typeof v==='string'&&v.length<16,workplaceId:optionalId,deviceId:optionalId,targetId:optionalId},
  'method-record-purchase':{recordId:id,unitId:optionalId},
  'cancel-method-record-purchase':{unitId:id},
  'method-record-pickup':{recordId:id,unitId:id},'recover-draft-cart':{unitId:id,cartId:id},
  'pause-draft-cart':{unitId:id,paused:bool},
  'cancel-draft-cart':{unitId:id},
  'begin-copper-study':{workplaceId:id,fuel:v=>v==='logs'||v==='charcoal'},
  'begin-traded-teaching':{learnerId:id,teacherId:id,siteId:id,methodId:v=>typeof v==='string'&&Object.hasOwn(PRODUCTION_RECIPES,v),good:v=>['food','wood','stone','copper','iron'].includes(v as string),qty:v=>Number.isSafeInteger(v)&&Number(v)>=1&&Number(v)<=TRADED_TEACHING_RULES.maximumPayment},
  'cancel-traded-teaching':{learnerId:id},
  'equipment-order':{workplaceId:id,item:validEquipment,cancel:v=>v===undefined||bool(v),repeat:v=>v===undefined||bool(v)},
  'building-repair':{buildingId:id,action:v=>['queue','pause','priority'].includes(v as string),priority:v=>v===undefined||[0,1,2].includes(v as number)},
  'train-unit':{unitType:v=>typeof v==='string'&&Object.hasOwn(UNITS,v),buildingId:optionalId},
  'cancel-recruit':{buildingId:id},
  'barracks-drill':{buildingId:id,count:v=>Number.isInteger(v)&&Number(v)>=1&&Number(v)<=20,field:v=>v===undefined||bool(v)},
  'dispatch-exploration':{order:v=>!!v&&typeof v==='object'&&['land','sea'].includes((v as ExplorationOrder).mode)&&Array.isArray((v as ExplorationOrder).members)&&(v as ExplorationOrder).members.length<=6&&(v as ExplorationOrder).members.every(id)&&Number.isFinite((v as ExplorationOrder).provisions)&&((v as ExplorationOrder).hallId===undefined||id((v as ExplorationOrder).hallId))&&((v as ExplorationOrder).crew===undefined||id((v as ExplorationOrder).crew)&&(v as ExplorationOrder).crew!<=6)&&((v as ExplorationOrder).weapon===undefined||['spears','bows','blades'].includes((v as ExplorationOrder).weapon!))},
  'recall-explorer':{unitId:id},
  'recall-exploration':{partyId:id,sea:v=>v===undefined||bool(v)},
  'begin-production':{plan:v=>v==null||validPlan(v),cancelQueued:v=>v===undefined||bool(v),recipe:v=>typeof v==='string'&&Object.hasOwn(PRODUCTION_RECIPES,v),workplaceId:id,unitId:optionalId},
  'wild-work-control':{projectId:id,paused:bool},
  'wild-begin':{recipe:v=>typeof v==='string'&&Object.hasOwn(WILD_RECIPES,v),unitId:optionalId,stationId:optionalId,critterId:optionalId,x:v=>v===undefined||typeof v==='number'&&Number.isFinite(v),z:v=>v===undefined||typeof v==='number'&&Number.isFinite(v)},'wild-collect':{unitId:optionalId,projectId:optionalId},
  'pause-production':{projectId:id},'resume-production':{projectId:id,unitId:optionalId},
  'armor-repair':{unitId:id,workplaceId:optionalId},'armor-repair-control':{unitId:id,action:v=>v==='pause'||v==='resume'||v==='cancel'},
  'garment-repair':{unitId:id,slot:v=>v==='worn'||v==='spare',workplaceId:optionalId},'garment-repair-control':{unitId:id,action:v=>v==='pause'||v==='resume'||v==='cancel'},
  'request-armor':{unitIds:v=>Array.isArray(v)&&v.length>0&&v.length<=600&&Array.from(v).every(id)&&new Set(v).size===v.length,cancel:v=>v===undefined||bool(v)},
  'equip-armor':{unitId:id,armorId:id},'unequip-armor':{unitId:id},
  'request-clay':{depositId:id},
  'survey-fibre':{unitId:id},'return-fibre':{unitId:id},'equip-basket':{unitId:id},'survey-clay':{unitId:id},'equip-water-vessel':{unitId:id},'swap-clothing':{unitId:id},'gather-fibre':{unitId:id,patchId:id},'gather-clay':{unitId:id,depositId:id},'equip-clothing':{unitId:id,item:v=>GARMENT_KINDS.includes(v as GarmentKind)},
  'send-settlers':{},'recall-settlers':{partyId:optionalId},
  'town-focus':{mode:v=>FOCUS_MODES.includes(v as FocusMode)},'growth-policy':{policy:v=>['stable','welcome','eager','open'].includes(v as string)},
  'town-export':{from:id,to:v=>v===null||id(v),good:townGood},
  'town-equipment':{hall:id,equipment:townEquipmentKind,stop:v=>v===undefined||bool(v)},
  'outfit-village':{enabled:bool,standing:v=>v===undefined||v===true},
  'build-household':{building:v=>v==='pen'||v==='tailor'},
  'advisor-mode':{advisor:v=>ADVISORS.includes(v as Advisor),mode:v=>['off','advise','auto'].includes(v as string)},
  'set-full-autonomy':{enabled:bool},
  'winter-training':{on:bool},'set-auto-work':{enabled:bool},'set-route-switches':{routes:v=>v===undefined||bool(v),waystations:v=>v===undefined||bool(v),raiders:v=>v===undefined||bool(v)},'collect-water':{},'defense-horn':{hall:optionalId,empire:v=>v===undefined||bool(v)},'repel-raider':{targetId:id},'repel-raiders':{targetIds:v=>Array.isArray(v)&&v.length>0&&v.length<=128&&v.every(id)&&new Set(v).size===v.length},'foreign-person-order':{targetId:id,action:v=>['attack','capture','rob','interrogate','ransom','release-prisoner'].includes(v as string),personId:optionalId},recall:{hall:optionalId},
  'production-control':{projectId:id,action,unitId:optionalId},'dairy-clean':{projectId:id,unitId:optionalId},'dairy-discard':{projectId:id},
  'assign-job':{job:v=>['food','wood','stone','copper','iron','hold','hunt','drill','rest','auto'].includes(v as string)},
  'mine-node':{ore:v=>v==='copper'||v==='iron'||v==='gold',nodeId:id},
  'gather-iron':{nodeId:id},
  'reclaim-site':{buildingId:id},
  'rename-town':{hall:id,name:v=>nameIssue(v)===null},'rename-people':{name:v=>nameIssue(v)===null},
  'raise-outpost':{buildingId:id},
  'leave-camp':{buildingId:id},
  'make-camp':{unitIds:v=>Array.isArray(v)&&v.length>0&&v.length<=600&&Array.from(v).every(id)&&new Set(v).size===v.length},
  'guard-outpost':{buildingId:id},
  'toggle-continuous-mining':{buildingId:id,ore:v=>v==='stone'||v==='copper'||v==='iron'||isLodeKind(v)},
  'crop-trial':{crop:v=>typeof v==='string'&&CROPS.includes(v as CropKind)},
  'seek-crop-samples':{},
  'field-order':{buildingId:id,action:v=>typeof v==='string'&&['staff','deliver','release','rest','resume','grain','pulses','tubers'].includes(v)},
  'staff-quarry':{buildingId:id,ore:v=>v==='stone'||v==='copper'||v==='iron'||isLodeKind(v)},
  'visit-find':{id:v=>typeof v==='string'&&v.length>0&&v.length<=128},
  'answer-proposal':{proposalId:id,accept:bool},'found-wonder':{family:v=>(WONDER_FAMILIES as readonly string[]).includes(v as string),x:v=>v===undefined||typeof v==='number'&&Number.isFinite(v),z:v=>v===undefined||typeof v==='number'&&Number.isFinite(v),look:v=>validLook(v)},
  'set-formation':{formation:v=>validFormationKind(v)},'guard-duty':{unitId:id,duty:v=>v==='post'||v==='patrol'},'release-guard':{unitId:id},'tower-guard':{unitId:id,buildingId:id},'form-squads':{size:v=>(SQUAD_SIZES as readonly number[]).includes(v as number)},'disband-squads':{},'man-walls':{unitIds:v=>Array.isArray(v)&&v.length>0&&v.length<=600&&Array.from(v).every(id)&&new Set(v).size===v.length},'squad-order':{squadId:id,order:v=>v==='none'||v==='post'||v==='patrol',x:v=>typeof v==='number'&&Number.isFinite(v),z:v=>typeof v==='number'&&Number.isFinite(v),rotate:v=>v===undefined||bool(v)},
  'accept-capitulation':{frontId:id,outcome:v=>['occupy','annex','tribute','puppet','autonomy','loot','captives','raze'].includes(v as string)},'refuse-capitulation':{frontId:id},'accept-conquest':{frontId:id,choice:v=>['annex','puppet','pillage'].includes(v as string),people:v=>['integrate','execute','spare'].includes(v as string)},'declare-war':{team:id},'peace-terms':{team:id,option:v=>typeof v==='string'&&v.length<20},'answer-terms':{envoyId:id,accept:v=>typeof v==='boolean'},'propose-peace':{team:id,term:v=>v===undefined||['whitePeace','tribute','forcedLabor','puppet','annexation'].includes(v as string)},'accept-peace':{team:id},'decline-peace':{team:id},'boat-stop':{boatId:id},'free-captives':{team:v=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0},'repatriate-captive':{unitId:id},'escort-captive':{unitId:id},'marry-houses':{team:id},'governance':{action:v=>['adopt','policy-on','policy-off','appoint','dismiss','stores-auto','stores-common','stores-families','cancel-debts'].includes(v as string),id:v=>v===undefined||typeof v==='string'&&v.length<=32,hallId:optionalId,unitId:optionalId},'foster-houses':{team:id},'exchange-hostages':{team:id},'pay-blood-price':{team:id},'take-in-refugees':{team:id},'turn-away-refugees':{team:id},'construction-priority':{buildingId:id,priority:v=>v===0||v===1||v===2},'naval-order':{action:v=>['port-work','resume-port-work','resume-commission','commission','board','attack','resupply','caulk','improve'].includes(v as string),dockId:optionalId,work:v=>v===undefined||PORT_WORK_IDS.includes(v as PortWork),design:v=>v===undefined||DESIGN_IDS.includes(v as string),builderId:optionalId,projectId:optionalId,boatId:optionalId,targetBoatId:optionalId,food:v=>v===undefined||typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1000,missileLoads:v=>v===undefined||typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100},'commander-order':{action:v=>['appoint','replace','assign','release','promote'].includes(v as string),unitId:optionalId,commanderId:optionalId,commandKind:v=>v===undefined||v==='army'||v==='fleet',ids:v=>v===undefined||Array.isArray(v)&&v.length<=32&&v.every(id)&&new Set(v).size===v.length,promotionId:v=>v===undefined||typeof v==='string'&&v.length<=32,replacesId:optionalId},
  'site-preparation-pause':{buildingId:id,paused:bool},'paused-plan':{buildingId:id,paused:bool},
  'queue-construction':{buildingId:id},'order-construction':{buildingId:id},
  'gather-targets':{stoneIds:v=>Array.isArray(v)&&v.length<=512&&v.every(integer),animalIds:v=>Array.isArray(v)&&v.length<=512&&v.every(integer)},
  'mark-chop':{treeIds:v=>Array.isArray(v)&&v.length>=1&&v.length<=1024&&v.every(integer),clear:v=>v===undefined||bool(v)},
  'construction-queue-control':{unitId:id,action:v=>v==='pause'||v==='resume'||v==='up'||v==='down'||v==='remove',siteId:optionalId},
  'settlement-decision':{option:v=>typeof v==='string'&&v.length<128&&/^(settlements(-party)?:[0-9]+:[a-z-]+|civs:[0-9]+:[a-zA-Z]+|era:[a-z]+:[0-9]+:[a-zA-Z0-9-]+)$/.test(v)},
  'world-action':{action:v=>typeof v==='string'&&['supplies','weapons','heal','cultivation','raid','finish','transport','ferry','town'].includes(v)},
  'world-weather':{weather:v=>typeof v==='string'&&['clear','rain','storm','mist','golden','frost','drought','flood'].includes(v)},
  'world-conflict':{conflict:v=>v==='quiet'||v==='balanced'||v==='dangerous'},
  'world-reveal':{enabled:v=>typeof v==='boolean'},
  'world-age':{age:v=>Number.isSafeInteger(v)&&Number(v)>=0},
  'world-relations':{team:v=>Number.isSafeInteger(v)&&Number(v)>0,hostile:v=>typeof v==='boolean'},
  'world-civs':{strength:v=>strengths.some(s=>s===v),count:v=>Number.isInteger(v)&&Number(v)>=1&&Number(v)<=8},
  'lab-civs':{strength:v=>strengths.some(s=>s===v),count:v=>Number.isInteger(v)&&Number(v)>=1&&Number(v)<=8},
  'town-tax':{hall:id,rate:v=>Number.isInteger(v)&&Number(v)>=0&&Number(v)<=3,good:v=>v==='wood'||v==='stone'},
  'town-troops':{hall:id,count:v=>Number.isInteger(v)&&Number(v)>=1&&Number(v)<=3},
  'town-aid':{hall:id},'empire-muster':{},'empire-labor':{},'empire-tribute':{rate:v=>Number.isInteger(v)&&Number(v)>=0&&Number(v)<=3,good:v=>v==='wood'||v==='stone'},
  'town-purpose':{hall:id,purpose:v=>v===undefined||v==='all'||isGood(v)},
  'town-speciality':{hall:id,speciality:v=>v===undefined||SPECIALITY_IDS.some(s=>s===v)},
  'town-auto':{hall:id,enabled:bool},'arm-town':{hall:id,empire:v=>v===undefined||bool(v)},
  'answer-party':{partyId:id,choice:v=>PARTY_CHOICES.some(c=>c===v),x:v=>v===undefined||Number.isFinite(v),z:v=>v===undefined||Number.isFinite(v)},
  'found-town':{charter:v=>CHARTERS.some(c=>c===v),speciality:v=>v===undefined||SPECIALITY_IDS.some(s=>s===v),purpose:v=>v===undefined||v==='all'||isGood(v),x:v=>Number.isFinite(v),z:v=>Number.isFinite(v)},
  'raise-floor':{buildingId:id},'use-floor':{buildingId:id,home:bool},'era-choice':{buildingId:id,choice:v=>typeof v==='string'&&/^[a-z]+:[a-z]+$/.test(v)&&v.length<40},'grow-building':{buildingId:id,way:v=>v==='wider'||v==='deeper'||v==='taller'},'drop-growth':{buildingId:id},'clear-debris':{buildingId:id,ruinId:id},
  'craft-site-control':{buildingId:id,jobKind:v=>['production','haulage','weapon','tool','copper','helper'].includes(v as string),projectId:optionalId,actorId:v=>v===null||id(v),action},
 };
 if(value.kind==='begin-era-upgrade'&&(value.mode==='extend'&&value.side===undefined||value.mode==='rebuild'&&value.side!==undefined))return false;
 const fields=Object.hasOwn(schema,value.kind)?schema[value.kind]:undefined;
 return !!fields&&Object.keys(value).every(k=>k==='kind'||Object.hasOwn(fields,k))&&Object.entries(fields).every(([k,validate])=>validate(value[k]));
}
export function isEngineSelection(value:unknown):value is EngineSelection{
 if(!object(value)||Object.keys(value).some(k=>!['selectedUnitIds','selectedBuildingId','selectedBoatId'].includes(k)))return false;
 const ids=value.selectedUnitIds;
 return Array.isArray(ids)&&ids.length<=600&&Array.from(ids).every(integer)&&new Set(ids).size===ids.length&&(value.selectedBuildingId===undefined||integer(value.selectedBuildingId))&&(value.selectedBoatId===undefined||integer(value.selectedBoatId));
}

/** Selection is an ordered simulation input: native work/transport eligibility reads it. */
export function applyEngineSelection(g:Game,selection:EngineSelection){
 if(!isEngineSelection(selection))throw new Error('Invalid selection digest');
 g.clearSelect();
 for(const id of selection.selectedUnitIds){const u=g.state.units.find(u=>u.id===id&&u.hp>0);if(u)g.selectEntity(u,true);}
 const b=g.state.buildings.find(b=>b.id===selection.selectedBuildingId&&b.hp>0);if(b)g.selectEntity(b,true);
 if(selection.selectedBoatId!==undefined)g.selectBoat(selection.selectedBoatId);
}
