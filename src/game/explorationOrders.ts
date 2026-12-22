import {surveyFor,surveyTarget} from './settlements/scoutRoute';
import {expeditionAtOwnCache} from './expeditionProvisions';
import {goatSearchPen,goatSearchTarget,finishGoatSearch,searchSpecies} from './animalOrders';
import{productionOwnershipIssue}from'./productionOwnership';
import{unloadProductionProject,productionAI}from'./production';
import type {Game} from './sim';
import type {Unit} from './types';
import {isDependent} from './settlement';
import {beginExpedition} from './journeys';
/** A saved intent, not a second cargo inventory or prepaid expedition. */
export const EXPLORE_ORDER_RULES={retrySeconds:5} as const;
const nextAttempt=new WeakMap<Unit,number>();
export function explorationLoad(u:Unit){const cargo=(u as Unit&{itemCargo?:Record<string,number>}).itemCargo;return u.carry>0||(u.waterWork?.liters||0)>0||Object.values(cargo||{}).some(n=>n>0);}
export function explorationOrderIssue(g:Game,u:Unit){return u.team!==0||u.hp<=0?'Select a living resident':isDependent(g,u)?'Children cannot depart on an independent expedition':u.prisoner?'Release or escort this person through the custody controls first':u.emergency?'Wait until this resident is safe from the current attack':u.boat?'Disembark before starting a land expedition':u.escortId!==undefined||u.conflictIntent==='occupy'||u.conflictIntent==='capture'?'Withdraw the guarding or occupation duty before exploring':u.order==='trade'||u.visit||u.tributeJourney?'Finish or recall the physical shipment before exploring':null;}
/** Start (or continue) a journey. A resident who carries goods does NOT walk home first: they set out with the load,
 * packing journey food only if they already stand at a cache, eating carried food and foraging on the way. */
export function startExploration(g:Game,u:Unit,target?:{x:number;z:number}|null){const goal=u.goatSearchPen;const pen=goal===undefined?undefined:goatSearchPen(g,goal);if(goal!==undefined&&!pen)return 'The animal pen is gone';target??=pen?goatSearchTarget(g,u,pen):surveyFor(g,u)?surveyTarget(g,u):g.findExploreTarget(u);if(!target)return 'No unknown reachable ground found';const loaded=explorationLoad(u);if(!beginExpedition(g,u)){if(!loaded)return 'Not enough food to pack a safe journey';u.expedition={food:0,returning:false,forage:0};}g.interruptMission(u);if(goal!==undefined){u.goatSearchPen=goal;u.jobLock=false;}Object.assign(u,{order:'explore',pillage:-1,attackDestination:null,stuckT:0,workReason:pen?'Searching for wild '+searchSpecies(pen):loaded?'Exploring with the goods they carry — eating and foraging on the way':'Exploring until you give another order',tx:target.x,tz:target.z,target:null,node:null,trade:null,wanderT:0,gatherT:0});return null;}
export function orderExploration(g:Game,u:Unit,target?:{x:number;z:number},penId?:number){const issue=explorationOrderIssue(g,u);if(issue)return issue;delete u.goatSearchPen;if(penId!==undefined)u.goatSearchPen=penId;if(productionOwnershipIssue(g,u)&&u.productionProjectId!==undefined){if(!unloadProductionProject(g,u.productionProjectId)){
 const project=g.state.production?.projects.find(p=>p.id===u.productionProjectId);
 return project?.blockedReason||'The paid batch needs its original living carrier and a reachable cache';
}u.exploreAfterDelivery=true;u.workReason='Explore queued — physically unloading the paid batch first';nextAttempt.delete(u);return null;}if(explorationLoad(u)||u.expedition||expeditionAtOwnCache(g,u))return startExploration(g,u,target);g.interruptMission(u);if(penId!==undefined)u.goatSearchPen=penId;u.exploreAfterDelivery=true;u.recalled=true;u.stationOnArrival=false;u.order='return';u.target=null;u.node=null;u.pillage=-1;u.attackDestination=null;u.workReason='Explore queued — returning to cache to pack journey provisions';nextAttempt.delete(u);return null;}
/** An empty-handed resident walks to a cache to pack provisions, then Explore starts. A loaded resident (including an
 * older save that queued 'carry home first') sets out at once with the load. Paid production batches still unload. */
export function queuedExplorationAI(g:Game,u:Unit,dt:number){if(!u.exploreAfterDelivery||u.demobilizing)return false;if(u.productionProjectId!==undefined){productionAI(g,u,dt);if(u.exploreAfterDelivery)u.workReason='Explore queued — '+(u.workReason||'unloading the paid batch at cache');return true;}if(explorationLoad(u)&&u.goatSearchPen===undefined){u.recalled=undefined;u.exploreAfterDelivery=undefined;const issue=startExploration(g,u);if(issue){u.order='hold';u.workReason='Explore — '+issue.toLowerCase();}return true;}if(u.recalled){g.workerAI(u,dt);if(u.exploreAfterDelivery)u.workReason='Explore queued — '+(u.recalled?((u.workReason?.includes('no reachable')||u.workReason?.includes('cache full'))?u.workReason:'returning to the cache to pack journey provisions'):'at the cache; packing the journey');return true;}
 if(g.state.time<(nextAttempt.get(u)||0))return true;nextAttempt.set(u,g.state.time+EXPLORE_ORDER_RULES.retrySeconds);const issue=startExploration(g,u);if(issue){
  if(u.goatSearchPen!==undefined){
   const pen=goatSearchPen(g,u.goatSearchPen);
   if(!pen||issue.startsWith('No unknown'))finishGoatSearch(g,u,pen?'No '+searchSpecies(pen)+' found nearby':issue,true);
   else{u.order='hold';u.workReason=issue;if(pen.goatSearch){pen.goatSearch.state='waiting';pen.goatSearch.reason='food';}}
  }else{u.order='hold';u.workReason='Explore queued — '+issue.toLowerCase();}
 }return true;}
