import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {availableToPlanner} from '../workCommitments';
import {isDependent} from '../settlement';
import {lifeEvent} from '../communities';
import {setHallCharter} from './daughter';
import {rivalKnows} from '../rivalDevelopment';
import {buildingCost} from '../construction';
const radius=65,anchorRange=105;
const distance=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const knows=(g:Game,team:number,b:{x:number;z:number})=>team===0?g.exploredAt(b.x,b.z):rivalKnows(g,team,b.x,b.z);
/** Empty for good, not merely quiet: nobody of theirs is about, and any hall standing here has no household left; or our own fighters hold the ground. */
function vacant(g:Game,b:Building,team=0){
 if(b.team===team||b.team===0||b.team===3||b.hp<=0||!knows(g,team,b))return false;
 if(g.state.units.some(u=>u.hp>0&&!u.prisoner&&u.team!==team&&u.team!==3&&distance(u,b)<radius))return false;
 if(!g.tribe(b.team)?.alive)return true;
 const here=g.state.buildings.filter(h=>h.team===b.team&&h.type==='townhall'&&h.hp>0&&distance(h,b)<radius*1.4);
 if(here.some(h=>g.state.units.some(u=>u.team===b.team&&u.hp>0&&!u.prisoner&&u.homeHall===h.id)))return heldByUs(g,b,team);
 if(here.length||heldByUs(g,b,team))return true;
 // A lone camp or mine is still theirs while they live; a place whose hall has fallen is not.
 return !!g.state.communities?.some(c=>c.team===b.team&&c.status==='abandoned'&&!g.state.buildings.some(h=>h.id===c.hall&&h.hp>0&&distance(h,b)>=radius*1.4))||
  !g.state.units.some(u=>u.team===b.team&&u.hp>0&&!u.prisoner);
}
const heldByUs=(g:Game,b:Building,team:number)=>g.isFoe(team,b.team)&&g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner&&(u.militia||!['worker','leader'].includes(u.type))&&distance(u,b)<45).length>=2;
export const canReclaimSite=(g:Game,b:Building,team=0)=>vacant(g,b,team);
const anchor=(g:Game,b:Building,team:number)=>g.state.buildings.find(h=>h.team===team&&h.hp>0&&g.finished(h)&&['townhall','cornerstone'].includes(h.type)&&distance(h,b)<anchorRange);
export function orderReclaim(g:Game,id:number,team=0){
 const b=g.state.buildings.find(b=>b.id===id);
 if(!b||!vacant(g,b,team))return {accepted:false,reason:'People still live here'};
 if(g.state.units.some(u=>u.hp>0&&u.team===team&&u.foundingJourney?.reclaimId===id))return {accepted:true,reason:'Someone is already on the way'};
 const worker=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!u.militia&&!u.prisoner&&!isDependent(g,u)&&availableToPlanner(u)).sort((a,c)=>distance(a,b)-distance(c,b)).find(u=>!!g.interactionSpot(u,b));
 if(!worker)return {accepted:false,reason:'No free adult can reach it'};
 const spot=g.interactionSpot(worker,b)!;g.interruptMission(worker);
 worker.foundingJourney={...spot,leader:true,reclaimId:b.id};worker.order='move';worker.tx=spot.x;worker.tz=spot.z;worker.workReason='Going to claim an empty town';g.invalidateRoute(worker);
 return {accepted:true,reason:'Someone is on the way to claim it'};
}
export function reclaimJourney(g:Game,u:Unit,dt:number){
 const m=u.foundingJourney;if(m?.reclaimId===undefined)return false;
 const b=g.state.buildings.find(b=>b.id===m.reclaimId);
 const team=u.team,end=(reason:string)=>{delete u.foundingJourney;u.order='idle';u.workReason=reason;if(team===0)g.banner(reason,5);return true;};
 if(!b||!vacant(g,b,team))return end('People live there again: it cannot be claimed');
 if(u.stuckT>16)return end('No way to reach the empty town');
 if(distance(u,m)>2){u.tx=m.x;u.tz=m.z;g.steer(u,dt);return true;}
 // Assets with live paid work or animals are not silently transferred.
 const group=g.state.buildings.filter(h=>h.team===b.team&&h.hp>0&&distance(h,b)<radius&&vacant(g,h,team)&&g.finished(h)&&
  !(g.state.production?.projects||[]).some(p=>p.workplace===h.id&&!['complete','lost'].includes(p.phase))&&
  !(g.state.livestock||[]).some(a=>a.pen===h.id));
 if(!group.length)return end('Nothing usable is left there');
 // Without a hall of theirs or a place of ours beside it, the town needs a new hall, raised and paid for like any other.
 if(!group.some(h=>h.type==='townhall')&&!anchor(g,b,team)){
  const spot=g.findDryFoundation('townhall',b.x,b.z,50,(x,z)=>knows(g,team,{x,z})&&g.placementValid('townhall',x,z,team)&&g.workBoard.connected(g,u.x,u.z,x,z));
  if(!spot)return end('No room there for a town hall');
  if(team!==0&&!g.canAfford(team,buildingCost('townhall',g,team)))return end('Not enough timber for a hall there');
  if(!g.placeBuilding('townhall',spot.x,spot.z,team))return end(team===0&&g.state.banner||'No room there for a town hall');
 }
 for(const h of group){
  h.team=team;h.selected=false;h.queue=[];
  if(h.type==='townhall'){
   const c=g.state.communities?.find(c=>c.hall===h.id);if(c){c.team=team;c.status='growing';c.emptySince=null;}
   if(team===0)setHallCharter(g,h.id,'town');
  }
 }
 g.state.walkDirty=true;g.workBoard.reset();
 delete u.foundingJourney;u.order='idle';u.node=null;u.workReason='Settling the empty town';
 const local=group.find(h=>h.type==='townhall');if(local)u.homeHall=local.id;
 lifeEvent(g,team,`${team===0?'We have':g.tribe(team).name+' has'} claimed an empty town: ${group.length} ${group.length===1?'building':'buildings'}`,b.x,b.z);
 return true;
}
