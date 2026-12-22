import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {availableToPlanner} from '../workCommitments';
import {isDependent} from '../settlement';
import {lifeEvent} from '../communities';
import {setHallCharter} from './daughter';
const radius=65,anchorRange=105;
const distance=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
function vacant(g:Game,b:Building){
 if(b.team===0||b.team===3||b.hp<=0||!g.exploredAt(b.x,b.z))return false;
 if(g.state.units.some(u=>u.hp>0&&!u.prisoner&&u.team!==0&&u.team!==3&&distance(u,b)<radius))return false;
 // No settlement may be taken just because its people have gone hunting.
 if(g.state.buildings.some(h=>h.team===b.team&&h.type==='townhall'&&h.hp>0&&distance(h,b)<radius&&g.state.units.some(u=>u.team===b.team&&u.hp>0&&!u.prisoner&&u.homeHall===h.id)))return false;
 return !g.tribe(b.team)?.alive||!!g.state.communities?.some(c=>c.team===b.team&&c.status==='abandoned'&&g.state.buildings.some(h=>h.id===c.hall&&distance(h,b)<radius))||
 !g.state.units.some(u=>u.team===b.team&&u.hp>0&&!u.prisoner);
}
export const canReclaimSite=(g:Game,b:Building)=>vacant(g,b);
const anchor=(g:Game,b:Building)=>g.state.buildings.find(h=>h.team===0&&h.hp>0&&g.finished(h)&&['townhall','cornerstone'].includes(h.type)&&distance(h,b)<anchorRange);
export function orderReclaim(g:Game,id:number){
 const b=g.state.buildings.find(b=>b.id===id);
 if(!b||!vacant(g,b))return {accepted:false,reason:'This site is still inhabited or not yet known.'};
 if(g.state.units.some(u=>u.hp>0&&u.foundingJourney?.reclaimId===id))return {accepted:true,reason:'A reclamation party is already travelling.'};
 const worker=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker'&&!u.militia&&!u.prisoner&&!isDependent(g,u)&&availableToPlanner(u)).sort((a,c)=>distance(a,b)-distance(c,b)).find(u=>!!g.interactionSpot(u,b));
 if(!worker)return {accepted:false,reason:'Waiting for a reachable adult worker.'};
 const spot=g.interactionSpot(worker,b)!;g.interruptMission(worker);
 worker.foundingJourney={...spot,leader:true,reclaimId:b.id};worker.order='move';worker.tx=spot.x;worker.tz=spot.z;worker.workReason='Travelling to reclaim an abandoned settlement';g.invalidateRoute(worker);
 return {accepted:true,reason:'Reclamation party dispatched.'};
}
export function reclaimJourney(g:Game,u:Unit,dt:number){
 const m=u.foundingJourney;if(m?.reclaimId===undefined)return false;
 const b=g.state.buildings.find(b=>b.id===m.reclaimId);
 const end=(reason:string)=>{delete u.foundingJourney;u.order='idle';u.workReason=reason;g.banner(reason,5);return true;};
 if(!b||!vacant(g,b))return end('Reclamation cancelled: the settlement is no longer abandoned.');
 if(u.stuckT>16)return end('Reclamation party could not reach the site.');
 if(distance(u,m)>2){u.tx=m.x;u.tz=m.z;g.steer(u,dt);return true;}
 if(!anchor(g,b)){
  let post=g.state.buildings.find(h=>h.team===0&&h.type==='cornerstone'&&h.hp>0&&distance(h,b)<anchorRange);
  if(!post){
   const spot=g.findDryFoundation('cornerstone',b.x,b.z,50,(x,z)=>g.exploredAt(x,z)&&g.placementValid('cornerstone',x,z,0)&&g.workBoard.connected(g,u.x,u.z,x,z));
   if(!spot||!g.placeBuilding('cornerstone',spot.x,spot.z,0))return end('No suitable frontier outpost could be planned here.');
   post=g.state.buildings.find(h=>h.team===0&&h.type==='cornerstone'&&h.hp>0&&distance(h,b)<anchorRange);
  }
  if(!post)return end('Outpost unavailable.');
  // The ordinary construction system must complete and pay for the post before claiming.
  u.workReason='Waiting for the frontier outpost to be completed';return true;
 }
 // Assets with live paid work or animals are not silently transferred.
 const group=g.state.buildings.filter(h=>h.team===b.team&&h.hp>0&&distance(h,b)<radius&&vacant(g,h)&&g.finished(h)&&
  !(g.state.production?.projects||[]).some(p=>p.workplace===h.id&&!['complete','lost'].includes(p.phase))&&
  !(g.state.livestock||[]).some(a=>a.pen===h.id));
 if(!group.length)return end('No usable abandoned structures remain.');
 for(const h of group){
  h.team=0;h.selected=false;h.queue=[];
  if(h.type==='townhall'){
   const c=g.state.communities?.find(c=>c.hall===h.id);if(c){c.team=0;c.status='growing';c.emptySince=null;}
   setHallCharter(g,h.id,'outpost');
  }
 }
 g.state.walkDirty=true;g.workBoard.reset();
 delete u.foundingJourney;u.order='idle';u.node=null;u.workReason='Abandoned village reclaimed';
 const local=group.find(h=>h.type==='townhall');if(local)u.homeHall=local.id;
 lifeEvent(g,0,'Reclaimed '+group.length+' abandoned structures',b.x,b.z);
 return true;
}
