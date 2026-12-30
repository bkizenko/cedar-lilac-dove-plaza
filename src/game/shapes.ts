import type {Building,Unit} from './types';
/** One layout for every person, and one for every building.
 *
 * A JavaScript engine reads a field fast when it has seen objects of the same layout before. People get their fields one at a time (a trade, a coat, a wound), each in another order, so in a town of
 * 230 there were 230 layouts and every read of every field was a slow search. Given all the usual fields from the start, in one order, the same step takes a third less time.
 * A field that is not there is undefined, as before; nothing in the rules asks whether a person HAS a field. Saves leave the empty ones out (lean). Fields missing from these lists still work. */
const UNIT_FIELDS=('ageT aggroT carry carryType cd dmg facing gatherT hp huntOnly jobLock maxHp militia name node order pillage r range rof selected sex speed stature stride stuckT target tint trade tradeTeam tx tz vx vz wanderT x '+
 'y z coldSeconds hunger thirstSeconds job fatigue workReason homeHall profession workCheckAt diplomaticAccount garment skills house homeDwelling craftingXP mate productionSkills basket combatXP attackDestination '+
 'parents blockedTask retryWorkAt craftingPractice equipmentPractice farmTool farmToolCondition farmToolQuality haulage motor carryFood stationOnArrival packFrame shield waterWork sitePreparationId farmToolWork '+
 'structureReportCargo bladeMaterial productionProjectId husbandryWork domesticationPractice boat workTools cartIdentity haulageWork campObserveAt homeCamp emergency spareGarment standingGuard itemCargo resting '+
 'maturesAt nerve seasonCampId constructionQueue ranks discipline huntTrail make bidden playerTactical weaponWork arrows wallStand housingSkill seedSamples horse scoutProvisions scout returnAfterCombat drill '+
 'drillHall settlementJourney rawHuntMeat recalled host townGoal frontierArrival raiderBand seaRaid buildOrder rout firearm shelterId tamingWork lame tryWork tradeNeedsId ride carryFoodLots ration buildingRepairId '+
 'safe packAnimal societyMissionId bowAside caravanArmed fibreWork refugee copperStudy autoDefenseHunt foundingJourney portWorkId sheaf sickUntil withdraw demobilizing pregnantUntil gunId pursuit assault fetchFor '+
 'housingWorkId visit camper envoy waterCargoEvidence prowl cargoRecoveryId clayWork expedition searchJob townResourceDelivery fullWeaponKit plunder roadWorkId rustling seaExplorationId tributeJourney called '+
 'housingUse prisoner raidLevy reserve escortId housingCargo procurement shipSectionId studyCrop').split(' ');
const BUILDING_FIELDS=('build cd d hp maxHp queue rally reclaimed selected w x y z maintenance fabric site sitePreparation cerealProcessingVersion crop cropType storeys dismantled faced pasture penWater penPolicy fertility soilLoss '+
 'aisled gateFacing gateOpen grazing localFoodFlow housingReceipt equipmentPractice charred localPractice excavation storeCare ownCamp nextRecruitAt raiderCamp penBedding stress pond hen renovation lootClaimed '+
 'lootTeam raidLoot expansion repair towerPlatform citySince buried frameJob plannedCost service growWish cisternLiters excavationDepth excavationVolume excavationWorkSeconds pit townPurpose bridge campEconomy '+
 'campSeen campCall settlerOrigin townBond vine').split(' ');
const blank=(fields:readonly string[])=>{const o:Record<string,unknown>={id:0,kind:'',type:'',team:0};for(const k of fields)o[k]=undefined;return o;};
const UNIT=blank(UNIT_FIELDS),BUILDING=blank(BUILDING_FIELDS);
export const shapeUnit=(u:Unit):Unit=>({...UNIT,...u} as unknown as Unit);
export const shapeBuilding=(b:Building):Building=>({...BUILDING,...b} as unknown as Building);
/** Without the empty fields: for saves and for anything sent to a worker. */
export function lean<T extends object>(o:T):T{const out:Record<string,unknown>={},from=o as Record<string,unknown>;for(const k in from)if(from[k]!==undefined)out[k]=from[k];return out as T;}
