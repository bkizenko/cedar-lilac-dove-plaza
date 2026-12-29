import {handsOn} from './eras/farmMachines';
import type {Game} from './sim';
import {onGuardDuty,occupiesGathererSlot} from './guardDuty';
import {acceptWorkerCommand} from './commandGateway';
import {availableToPlanner} from './workCommitments';
import {fieldCrewMember,fieldLoad,pendingDefenseField,pendingFieldRecovery} from './fieldTransit';
import {territoryHall} from './settlements/hearthCap';
import type {Building,Unit} from './types';
import {calendar,farmAvailable,farmWork,isDependent} from './settlement';
import {fieldCrewSlots} from './plots';
import {shapeContains,nearestShapeCentre} from './fieldShape';
type Station={lane:number;point:number;worked:number;key:string;x:number;z:number};
const crews=new WeakMap<Building,Map<Unit,Station>>();
function point(b:Building,lane:number,index:number,slots:number){
 const width=b.w-2.4,depth=b.d-2.4;
 const cols=Math.min(slots,Math.max(1,Math.floor(width/1.8))),rows=Math.ceil(slots/cols);
 let x=b.x-width/2+(lane%cols+.5)*width/cols;
 const band=depth/rows,z0=b.z-depth/2+Math.floor(lane/cols)*band;
 const fraction=[.18,.5,.82,.5][index%4];
 let z=z0+band*fraction;
 // Keep the one tool shed at the far corner clear of routine field labor.
 if(x>b.x+b.w/2-3.8&&z>b.z+b.d/2-3.5)z=Math.min(z,b.z+b.d/2-3.7);
 // A painted field: stand on the nearest cultivated cell, never in the notch of an L.
 if(b.shape&&!shapeContains(b,x,z)){const n=nearestShapeCentre(b,b.shape,x,z);if(n){x=n.x;z=n.z;}}
 return {x,z};
}
/** A neighbour can finish the last row while this carrier is still filling
 * their basket. Sheaves are item cargo and never increment u.carry. */
function leaveRow(u:Unit,b:Building,reason?:string){
 crews.get(b)?.delete(u);
 u.stuckT=0;
 const loaded=fieldLoad(u)>0;
 u.node=loaded?b:null;
 u.order=loaded||u.carry>0?'return':'idle';
 if(loaded)u.workReason='Carrying the harvest home';
 else if(reason)u.workReason=reason;
}
/** Temporary row reservations derive from actual assignments; no saved crop state is reset. */
export function fieldWorkStep(g:Game,u:Unit,b:Building,dt:number){
 if(!g.finished(b)||!farmAvailable(g,b)){leaveRow(u,b);return;}
 let crew=crews.get(b);if(!crew){crew=new Map();crews.set(b,crew);}
 for(const person of crew.keys())if(person.hp<=0||person.node!==b||person.order!=='gather')crew.delete(person);
 const cal=calendar(g),key=`${cal.year}:${cal.phase}:${b.w}:${b.d}`,slots=fieldCrewSlots(b);
 let station=crew.get(u);
 if(!station||station.key!==key){
   const used=new Set([...crew.entries()].filter(([p,s])=>p!==u&&s.key===key).map(([,s])=>s.lane));
   let lane=0;while(used.has(lane)&&lane<slots)lane++;
   if(lane>=slots){leaveRow(u,b,'Field crew full — finding other work');return;}
   station={lane,point:0,worked:0,key,...point(b,lane,0,slots)};crew.set(u,station);
 }
 // A blocked row must not leave a villager walking into an obstacle forever.
 if(!g.walkable(station.x,station.z)||u.stuckT>6){
   let found=false;
   for(let n=1;n<=4;n++){const p=point(b,station.lane,station.point+n,slots);if(g.walkable(p.x,p.z)&&g.workBoard.connected(g,u.x,u.z,p.x,p.z)){station.point+=n;Object.assign(station,p);u.stuckT=0;found=true;break;}}
   if(!found){u.blockedTask=b.id;u.retryWorkAt=g.state.time+30;leaveRow(u,b,'Field row blocked — finding another task');return;}
 }
 if(Math.hypot(u.x-station.x,u.z-station.z)>1){
   u.tx=station.x;u.tz=station.z;g.steer(u,dt);u.workReason=cal.phase>=2?'Walking to the harvest row':'Walking to the next field row';return;
 }
 farmWork(g,u,b,dt);u.vx=0;u.vz=0;u.facing=station.point<2?0:Math.PI;
 station.worked+=dt;
 if(station.worked>=8){station.worked=0;station.point=(station.point+1)%4;Object.assign(station,point(b,station.lane,station.point,slots));}
}
export function staffField(g:Game,b:Building){
 if(g.state.ended||b.team!==0||b.type!=='farm'||b.hp<=0||!g.finished(b)||!farmAvailable(g,b)){
  const cal=calendar(g);
  g.banner(b.fallowYear===cal.year?'Resting this year · resume sowing in spring':cal.phase===2?(b.crop?.ripened?'Harvest finished':'The crop is not ripe'):'No more field work this season',3);
  return 0;
 }
 const slots=handsOn(g,b);
 const existing=g.state.units.filter(u=>occupiesGathererSlot(g,u,b)).length;
 if(existing>=slots){g.banner('All field rows are staffed',3);return 0;}
 const halls=g.state.buildings.filter(h=>h.type==='townhall'&&h.team===b.team&&h.hp>0&&g.finished(h));
 const hall=territoryHall(halls,b),ids=new Set(halls.map(h=>h.id));
 // Respect other towns, manual posts, paid projects, loads and rows on
 // neighbouring fields. Prefer idle hands to pulling someone off another job.
 const candidates=g.state.units.filter(u=>u.team===b.team&&u.hp>0&&u.type==='worker'&&!u.militia&&!u.standingGuard&&!isDependent(g,u)&&!onGuardDuty(g,u)&&!u.target&&availableToPlanner(u)&&
   !(u.node&&'type' in u.node&&u.node.type==='farm')&&
   (halls.length<2||(u.homeHall!==undefined&&ids.has(u.homeHall)?u.homeHall:territoryHall(halls,u)?.id)===hall?.id))
   .sort((a,c)=>Number(a.order==='gather')-Number(c.order==='gather')||Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(c.x-b.x,c.z-b.z)||a.id-c.id);
 let sent=0,refusal='';
 for(const u of candidates){if(existing+sent>=slots)break;if(!g.workBoard.connected(g,u.x,u.z,b.x,b.z))continue;
   if(!acceptWorkerCommand(g,u,'gather')){refusal=g.state.banner;continue;}
   if(u.blockedTask===b.id){u.blockedTask=undefined;u.retryWorkAt=0;}
   g.interruptMission(u);u.order='gather';u.node=b;u.job='food';u.jobLock=false;u.huntOnly=false;u.target=null;u.gatherT=0;u.workReason='Assigned to this field';sent++;
 }
 if(sent)g.workBoard.reset();
 g.banner(sent?`${existing+sent}/${slots} farmers assigned`:refusal?refusal:candidates.length?'No route to this field · clear a path to the rows':'Local workers are busy · finish a delivery or release a worker from another job',3);return sent;
}

/** Rejoin the actual field only after the resident is free and a row still exists. */
export function resumeFieldAfterDefense(g:Game,u:Unit,b:Building|null){
 if(!b||b.hp<=0||u.type!=='worker'||u.militia||u.emergency||u.stationOnArrival||u.exploreAfterDelivery||u.prisoner||u.job!=='food'||
    u.jobLock||u.huntOnly||onGuardDuty(g,u)||isDependent(g,u)||b.team!==u.team||!g.state.buildings.includes(b)||
    !g.finished(b)||!farmAvailable(g,b)||!g.interactionSpot(u,b))return false;
 if(g.state.units.filter(other=>other!==u&&occupiesGathererSlot(g,other,b)).length>=handsOn(g,b))return false;
 u.node=b;
 u.order=fieldLoad(u)>0||u.carry>0?'return':'gather';
 u.gatherT=0;
 u.workReason=u.order==='return'?'Delivering the harvest before returning to the field':'Returning to the assigned field';
 g.invalidateRoute(u);
 g.workBoard.reset();
 return true;
}

/** An explicit delivery interrupts only this plot's current loading, never
 * another job. The ordinary return loop owns the walk, unloading and credit. */
export function directFieldCrew(g:Game,b:Building,release:boolean){
 let carriers=0,released=0;
 for(const u of g.state.units){
  if(release&&(pendingDefenseField(g,u,b)||pendingFieldRecovery(g,u,b))){
   // Release the next job without interrupting the fight, kit return or cargo recovery.
   u.node=null;u.job=null;u.jobLock=false;u.blockedTask=b.id;u.retryWorkAt=g.state.time+30;released++;
   if(u.emergency){delete u.emergency.fieldId;u.emergency.job=null;u.emergency.jobLock=false;}
   continue;
  }
  if(!fieldCrewMember(g,u,b))continue;
  if(release){
   // Avoid an immediate automatic reassignment to the row just released.
   // A new explicit staffing order can put the person straight back to work.
   u.job=null;u.jobLock=false;u.blockedTask=b.id;u.retryWorkAt=g.state.time+30;released++;
  }
  if(u.order==='return'){if(release)carriers++;continue;}
  if(fieldLoad(u)>0){
   leaveRow(u,b);g.invalidateRoute(u);carriers++;
  }else if(release){
   leaveRow(u,b,'Released from the field');u.gatherT=0;u.workCheckAt=0;g.invalidateRoute(u);
  }
 }
 const accepted=carriers+released>0;
 if(accepted)g.workBoard.reset();
 return {accepted,reason:accepted?[released?`${released} released from field work`:'',carriers?`${carriers} carrying the harvest home`:''].filter(Boolean).join(' · '):release?'No one is working these rows':'No loads left to send · check the carriers'};
}
