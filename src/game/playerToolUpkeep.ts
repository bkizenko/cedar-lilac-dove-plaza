import type {Game} from './sim';
import {FARM_TOOL_MAINTENANCE,beginFarmToolRepair,farmToolRepairIssue,farmToolCondition,resumeFarmToolWork} from './farmTools';
import {directedBlocker} from './directedWork';
import {hasTaskCommitment} from './workCommitments';
import {canAutoResumeCraft} from './crafting';
import {resumeWeaponWork} from './warfare';
import {resumeHaulageWork} from './haulage';
/** A worker whose farming tool has worn to (almost) nothing walks to a crafting
 * shelter and repairs it on their own, ahead of ordinary hauling and gathering,
 * however busy the village is. Uses the normal paid repair, so materials, bench
 * and walking rules are the player-order ones. Works even while Auto work is off. */
export const PLAYER_TOOL_UPKEEP_RULES={reviewSeconds:10,repairAtCondition:.55} as const;
const next=new WeakMap<Game,{state:Game['state'];at:number}>();
export function reviewPlayerToolUpkeep(g:Game){
 if(g.state.ended)return false;
 let c=next.get(g);if(!c||c.state!==g.state){c={state:g.state,at:-Infinity};next.set(g,c);}
 if(g.state.time<c.at)return false;c.at=g.state.time+PLAYER_TOOL_UPKEEP_RULES.reviewSeconds;
 const people=g.state.units.filter(u=>u.team===0&&u.hp>0&&(u.farmTool||u.farmToolWork)&&u.type==='worker'&&!u.militia);
 // Already-paid repairs that were interrupted come first and cost nothing more.
 for(const u of people){
  const job=u.farmToolWork;
  if(!job?.paused||u.jobLock||u.stationOnArrival||u.buildOrder!==undefined||
    !['idle','hold','gather'].includes(u.order)||directedBlocker(g,u))continue;
  if(job.mode!=='repair'&&!canAutoResumeCraft(g,u,job.workplace))continue;
  if(g.state.buildings.some(b=>b.id===job.workplace&&g.finished(b)&&g.interactionSpot(u,b))&&resumeFarmToolWork(g,u))return true;
 }
 for(const u of g.state.units){
  if(u.team!==0||u.hp<=0||u.jobLock||u.stationOnArrival||u.buildOrder!==undefined||!['idle','hold','gather'].includes(u.order)||directedBlocker(g,u))continue;
  if(u.weaponWork?.paused&&canAutoResumeCraft(g,u,u.weaponWork.workplace)&&resumeWeaponWork(g,u))return true;
  if(u.haulageWork?.paused&&canAutoResumeCraft(g,u,u.haulageWork.workplace)&&resumeHaulageWork(g,u))return true;
 }

 for(const u of people.filter(u=>!u.farmToolWork&&farmToolCondition(u)<=PLAYER_TOOL_UPKEEP_RULES.repairAtCondition&&u.buildOrder===undefined&&!hasTaskCommitment(u)&&!directedBlocker(g,u)).sort((a,b)=>farmToolCondition(a)-farmToolCondition(b)||a.id-b.id)){
  const cost=FARM_TOOL_MAINTENANCE.repair[u.farmTool!],t=g.tribe(0);if(t.wood<cost.wood||t.stone<cost.stone||t.copper<cost.copper||t.iron<cost.iron)continue; // nothing to mend it with: no need to look for a bench
  if(farmToolRepairIssue(g,u.id))continue;
  if(beginFarmToolRepair(g,u.id)){u.workReason='Tool worn out — walking to a crafting shelter to repair it';return true;}
 }
 return false;
}
