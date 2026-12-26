import {onHenTrip} from './henTrips';
import type {Unit} from './types';
/** New reserved activities register here so other schedulers cannot steal their owner. */
export const COMMITTED_TASKS=['townRun','drilling','herdWork','host','seasonCampId','armorCollectId','recruitingAt','townEquipmentRun','methodRecordTrade','methodRecordPickupId','methodRecordCargoId','draftCartOrder','draftCartPartner','armorRepair','tradedTeaching','garmentRepair','packPastureOrder','sitePreparationId','siegeRamId','housingWorkId','housingUse','buildingRepairId','campTrip','practicalHelper','fibreWork','productionApprentice','clayWork','exploreAfterDelivery','productionProjectId','wildWorkId','campMoveId','contactDemand','contactAttackTargetId','societyMissionId','coastalVoyageId','coastalCommissionId','seaExplorationId','tradeNeedsId','cargoRecoveryId','portWorkId','shipSectionId','roadWorkId','farmToolCargoId','armorCargoId','weaponCargo','prisoner','captureTargetId','waterWork','hullRecovery','boat','plantingWork','weaponWork','haulageWork','farmToolWork','tamingWork','husbandryWork','copperStudy','studyCrop','tryWork'] as const;
export type CommittedTask=typeof COMMITTED_TASKS[number] | 'henTrip';
export function hasTaskCommitment(u:Unit,except?:CommittedTask){
 if(except!=='henTrip'&&onHenTrip(u))return true;
 for(const key of COMMITTED_TASKS){if(key==='wildWorkId'&&u.wildWorkPaused)continue;if(key==='draftCartOrder'&&u.draftCartOrder?.paused)continue;if(key==='copperStudy'&&u.copperStudy?.paused)continue;if(key==='armorRepair'&&u.armorRepair?.phase==='paused')continue;if(key==='garmentRepair'&&u.garmentRepair?.phase==='paused')continue;if(key==='packPastureOrder'&&u.packPastureOrder?.phase==='queued')continue;if(key==='housingUse'&&u.housingUse?.paused)continue;if(key==='practicalHelper'&&u.practicalHelper?.phase==='paused')continue;if(key==='productionApprentice'&&u.productionApprentice&&['paused','waiting'].includes(u.productionApprentice.phase))continue;if(key!==except&&u[key])return true;}
 return false;
}

/** Secondary planners can redirect ordinary work. A manual move keeps its
 * station flag on arrival until the player gives the person another order.
 * An unmarked hold is also the ordinary starting state of a manual camp. */
/** The one or two people of a town who could make what it is about to try are not sent off with herds, gifts or goods (methods/tinker.ts keeps the list). */
export const keptHome=new WeakSet<Unit>();
export function availableToPlanner(u:Unit, except?:CommittedTask){
 return !keptHome.has(u) && !u.jobLock && !u.stationOnArrival && u.buildOrder===undefined && !u.constructionQueue &&
   !u.resting && !u.shelterId && !u.recalled && !u.emergency && !u.expedition && !u.scout &&
   !u.envoy && !u.visit && !u.trade && !u.foundingJourney && !u.tributeJourney &&
   u.escortId===undefined && u.drill==null && !u.carry && !u.huntOnly &&
   (u.order==='idle'||u.order==='hold'||u.order==='gather') &&
   !Object.values(u.itemCargo||{}).some(n=>n>0) && !hasTaskCommitment(u,except);
}
