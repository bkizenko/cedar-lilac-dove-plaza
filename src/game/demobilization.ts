import {peacefulFrontierVisitor} from './frontierRaids';
import {returnArmedWeapon} from './armingCall';
import {supplyDrops,supplyApproach,supplyReached,atSupplyDrop} from './campAnchor';
import type {Game} from './sim';
import type {Unit} from './types';
import {UNITS} from './constants';

export function militiaStoresReached(g:Game,u:Unit){
 const camp=supplyDrops(g,u.team).find(drop=>drop.kind==='camp');
 const approach=camp?supplyApproach(g,u,camp):null;
 return !!camp&&!!approach&&supplyReached(g,u,camp,approach)||g.state.buildings.some(b=>b.team===u.team&&g.finished(b)&&['townhall','warehouse','barracks'].includes(b.type)&&Math.hypot(u.x-b.x,u.z-b.z)<20);
}
/** Returning borrowed weapons needs the same physical cache frontage as cargo,
 * rather than the wider neighborhood used to answer an arming call. */
function standDownStoresReached(g:Game,u:Unit){
 return atSupplyDrop(g,u,u.team)||g.state.buildings.some(b=>b.team===u.team&&b.type==='barracks'&&g.finished(b)&&!!g.interactionSpot(u,b)&&g.buildingWorkReached(u,b));
}
/** A withdrawing raider remains a real resident, and can still fight if attacked. */
export function withdrawingRaider(u: Unit) {
 // An empty-handed lookout carrying a report back to camp is leaving.
 // End automatic village pursuit, while still allowing explicit interception.
 const returningScout=!!u.campReport&&u.homeCamp===u.campReport.campId&&u.order==='move'&&!u.carry&&!u.prisoner;
 return u.team===3 && (returningScout||u.seaRaid?.phase==='retreat') && u.order!=='attack' && u.order!=='attackmove';
}
function threatened(g:Game,u:Unit){
 return !!u.emergency||g.state.units.some(e=>e.hp>0&&!peacefulFrontierVisitor(e)&&!withdrawingRaider(e)&&g.isFoe(u.team,e.team)&&Math.hypot(e.x-u.x,e.z-u.z)<25);
}
function finish(g:Game,u:Unit){
 if(!u.militia||u.carry>0||(u.waterWork?.liters??0)>0||u.expedition||!standDownStoresReached(g,u)||threatened(g,u))return false;
 returnArmedWeapon(g,u);
 const loaded=Object.values(u.itemCargo??{}).some(amount=>(amount??0)>0),d=UNITS.worker;
 Object.assign(u,{type:'worker',militia:false,range:d.range,dmg:d.dmg,rof:d.rof,order:loaded?'return':'idle',huntOnly:false,target:null,node:null,pillage:-1});
 u.demobilizing=undefined;u.recalled=undefined;u.stationOnArrival=undefined;u.caravanArmed=undefined;u.escortId=undefined;u.attackDestination=null;
 u.workCheckAt=0;u.workReason=loaded?'Stood down — keeping carried materials for delivery':'Stood down — returning to village work';g.workBoard.reset();
 return true;
}
export function standDownMilitia(g:Game,team=0){
 let ready=0,returning=0,guarding=0;
 for(const u of g.state.units){
  if(u.team!==team||!u.militia||u.hp<=0)continue;
  if(u.prisoner||u.conflictIntent==='occupy'||u.conflictIntent==='capture'||u.escortId!==undefined){guarding++;continue;}
  // Cancel explicit missions once, retaining carried cargo and paid projects.
  queueStandDown(g,u);
  if(finish(g,u))ready++;else returning++;
 }
 if(team===0)g.banner(ready+returning?`${ready} back at work; ${returning} returning to stand down. Weapons and carried supplies are kept.`:guarding?'Armed residents are guarding prisoners or securing a village; withdraw those duties first.':'No armed civilian militia to stand down.',5);
}
export function queueStandDown(g:Game,u:Unit,preserveWork=false){
 g.interruptMission(u);u.demobilizing=!!u.militia;u.recalled=true;u.stationOnArrival=!u.militia;
 u.target=null;u.node=null;u.pillage=-1;u.attackDestination=null;if(!preserveWork){u.job=null;u.jobLock=false;}u.huntOnly=false;u.order='move';
 u.workReason='Combat finished — returning with supplies to resume work';
}
/** Runs after emergency defense: retain weapons until immediate danger passes. */
export function demobilizationAI(g:Game,u:Unit,dt:number){
 if(u.returnAfterCombat&&!u.emergency&&u.pillage>=0&&!g.nextPillage(u)){
  // The raiders stay until the raided people are beaten or the player orders them away; any new order clears `pillage`.
  const foe=g.raidFoeNear(u);
  if(foe){u.target=foe;u.tx=foe.x;u.tz=foe.z;u.order='attack';u.workReason='Raiding — fighting on until the village is beaten or you call us back';return false;}
 }
 if(u.returnAfterCombat&&!u.emergency&&(u.pillage<0||!g.nextPillage(u)))queueStandDown(g,u);
 if(!u.demobilizing)return false;
 if(!u.militia){u.demobilizing=undefined;u.stationOnArrival=false;return false;}
 if(finish(g,u))return false;
 u.recalled=true;u.stationOnArrival=false;g.workerAI(u,dt);
 if(finish(g,u))return true;
 if(!u.workReason?.includes('no reachable')&&!u.workReason?.includes('cache full'))u.workReason='Standing down — bringing supplies and weapons home';
 return true;
}
