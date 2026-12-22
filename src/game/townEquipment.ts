// A manual domestic transfer of a real spare asset. The receiving town sends
// one of its present, available civilians. There is no paid production output,
// scalar stock deduction, invented equipment, or teleport at either end.
import type {Game} from './sim';
import type {Building,GameState,Unit} from './types';
import {closestHall,SCOPE_RADIUS} from './realm/hallGeometry';
import {isDependent} from './settlement';
import {availableToPlanner,hasTaskCommitment} from './workCommitments';
import {onGuardDuty} from './guardDuty';
import {peekWorkRuntime} from './workRuntime';
import {exchangeHalls} from './townExchange';
import {supplyDrops,supplyApproach,supplyReached,uncrowdedApproach,type SupplyDrop} from './campAnchor';
import {clearCargoApproach,sameCargoCache,pickupFarmTool,equipCarriedFarmTool,dropCarriedFarmTool,type FarmToolCargo} from './farmToolCargo';
import {looseDraftCartOwner,takeLooseCartAtContact,type LooseDraftCart} from './draftCart';

export type TownEquipmentKind='farmTool'|'cart';
export type TownEquipmentRun={version:1;kind:TownEquipmentKind;assetId:number;fromHall:number;toHall:number;phase:'collect'|'return'};
type Spare={kind:TownEquipmentKind;id:number;x:number;z:number;source:Building;tool?:FarmToolCargo;cart?:LooseDraftCart};
const MAX_RANGE=650;
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const no=(reason:string)=>({accepted:false,reason});
export function townEquipmentKind(v:unknown):v is TownEquipmentKind{return v==='farmTool'||v==='cart';}
function directHall(g:Game,h:Building|undefined){const s=g.state.settlements;if(!s||!h||h.team!==0||!g.finished(h)||h.hp<=0)return false;
 return h.id===s.capital||s.halls.some(r=>r.hall===h.id&&!r.intent&&r.stage!=='breakaway');}
function adult(g:Game,u:Unit){return u.team===0&&u.hp>0&&u.type==='worker'&&!u.militia&&!u.prisoner&&u.enslavedFrom===undefined&&!isDependent(g,u)&&!u.standingGuard&&!onGuardDuty(g,u);}
function eligible(g:Game,u:Unit,h:Building,k:TownEquipmentKind){
 return adult(g,u)&&u.homeHall===h.id&&dist(u,h)<=SCOPE_RADIUS&&!u.selected&&availableToPlanner(u)&&!peekWorkRuntime(g)?.activeJob(u.id)&&
  (k==='farmTool'?!u.farmTool&&(u.job==='food'||u.profession==='farming'):!u.haulage&&!u.cartIdentity&&!u.draftCart&&(u.job==='wood'||u.job==='stone'||u.job==='food'));
}
function spares(g:Game,halls:Building[],dest:Building,k:TownEquipmentKind):Spare[]{
 const reserved=new Set(g.state.units.flatMap(u=>[...(u.townEquipmentRun?[u.townEquipmentRun.assetId]:[]),...(u.draftCartOrder?.mode==='recover'?[u.draftCartOrder.cartId]:[])]));
 const rows:Spare[]=[];
 const add=(id:number,p:{x:number;z:number},asset:Pick<Spare,'tool'|'cart'>)=>{
  const source=closestHall(halls,p);
  if(!source||!directHall(g,source)||dist(p,source)>SCOPE_RADIUS||dist(source,dest)>MAX_RANGE||reserved.has(id)||!g.visibleAt(p.x,p.z))return;
  rows.push({kind:k,id,x:p.x,z:p.z,source,...asset});
 };
 if(k==='farmTool')for(const t of g.state.farmToolCargo?.tools??[])if(t.team===0&&t.condition>0&&t.holder.kind!=='carrier')add(t.id,t.holder,{tool:t});
 if(k==='cart')for(const c of g.state.looseDraftCarts??[])if(looseDraftCartOwner(g.state,c)===0)add(c.cart.id,c,{cart:c});
 return rows.sort((a,b)=>dist(a,dest)-dist(b,dest)||a.id-b.id);
}
function groundApproach(g:Game,u:Unit,p:{x:number;z:number}){
 for(const r of [0,.8,1.4])for(let i=0;i<(r?12:1);i++){const a=i*Math.PI/6,x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r;if(g.walkable(x,z)&&g.workBoard.connected(g,u.x,u.z,x,z))return{x,z};}
 return null;
}
function approach(g:Game,u:Unit,p:Spare){
 const holder=p.tool?.holder;
 if(holder?.kind==='cache'){
  const drop=supplyDrops(g,0).find(d=>sameCargoCache(holder,d));
  const point=drop&&supplyApproach(g,u,drop);return drop&&point?{drop,point}:null;
 }
 const point=groundApproach(g,u,p);return point?{point,drop:undefined as SupplyDrop|undefined}:null;
}
function actualAsset(g:Game,r:TownEquipmentRun,source:Building):Spare|undefined{
 if(r.kind==='farmTool'){const t=g.state.farmToolCargo?.tools.find(t=>t.id===r.assetId);
  if(t&&t.team===0&&t.condition>0&&t.holder.kind!=='carrier'&&dist(t.holder,source)<=SCOPE_RADIUS)return{kind:r.kind,id:t.id,x:t.holder.x,z:t.holder.z,source,tool:t};
 }else{const c=g.state.looseDraftCarts?.find(c=>c.cart.id===r.assetId);
  if(c&&looseDraftCartOwner(g.state,c)===0&&dist(c,source)<=SCOPE_RADIUS)return{kind:r.kind,id:r.assetId,x:c.x,z:c.z,source,cart:c};
 }
}
/** Explicit command: choose a physically present resident and an unclaimed,
 * known, spare asset. No equipped item is ever stripped from a donor. */
export function requestTownEquipment(g:Game,hallId:number,k:TownEquipmentKind,stop=false){
 const halls=exchangeHalls(g),dest=halls.find(h=>h.id===hallId);
 if(g.state.ended||!dest||!directHall(g,dest))return no('Choose a finished town that still accepts your orders.');
 const existing=g.state.units.find(u=>u.townEquipmentRun?.toHall===hallId&&u.townEquipmentRun.kind===k);
 if(stop){if(!existing)return no('No active equipment collection in this town.');cancelTownEquipment(g,existing,'Equipment collection cancelled');g.workBoard.reset();return{accepted:true,reason:'Collection stopped; any collected equipment remains with the resident or at their feet.'};}
 if(existing)return no('A resident is already collecting this equipment. Locate them or cancel the collection.');
 const people=g.state.units.filter(u=>eligible(g,u,dest,k)).sort((a,b)=>Number(a.order==='gather')-Number(b.order==='gather')||dist(a,dest)-dist(b,dest)||a.id-b.id);
 if(!people.length)return no(k==='farmTool'?'No available nearby farmer without a tool. Finish their work or wait for a free farmer.':'No available nearby hauler without transport. Finish their work or wait for a free hauler.');
 const assets=spares(g,halls,dest,k);if(!assets.length)return no('No known, unclaimed spare equipment in a connected owned town within range.');
 for(const p of assets)for(const u of people){
  const a=approach(g,u,p);
  if(!a||!g.workBoard.connected(g,u.x,u.z,a.point.x,a.point.z)||!supplyApproach(g,u,dest))continue;
  g.interruptMission(u);
  if(hasTaskCommitment(u))return no('The resident retains an existing commitment.');
  u.townEquipmentRun={version:1,kind:k,assetId:p.id,fromHall:p.source.id,toHall:dest.id,phase:'collect'};
  u.order='hold';u.node=null;u.target=null;u.workReason='Walking to collect the same spare equipment';g.invalidateRoute(u);g.workBoard.reset();
  return{accepted:true,reason:'A local resident will collect the actual spare equipment and return to this hall.'};
 }
 return no('No dry walking approach to the known spare equipment. Restore a route or recover it locally.');
}
/** New orders/alarms cancel intent, not the item. If already collected, the
 * goods remain physically with the resident (or are dropped at their feet). */
export function cancelTownEquipment(g:Game,u:Unit,reason?:string){
 const r=u.townEquipmentRun;if(!r)return false;delete u.townEquipmentRun;
 if(r.kind==='farmTool'&&u.farmToolCargoId===r.assetId){
  if(!equipCarriedFarmTool(g,u.id,u.id).accepted)dropCarriedFarmTool(g,u.id);
 }
 if(u.order==='hold')u.order='idle';
 if(reason)u.workReason=reason;return true;
}
function running(g:Game,u:Unit,r:TownEquipmentRun){
 const dest=g.state.buildings.find(b=>b.id===r.toHall&&b.type==='townhall'),source=g.state.buildings.find(b=>b.id===r.fromHall&&b.type==='townhall');
 if(!dest||!adult(g,u)||u.homeHall!==dest.id||!directHall(g,dest)||u.recalled||u.emergency||u.boat||u.order!=='hold')return;
 if(r.phase==='collect'&&(!source||!directHall(g,source)||!actualAsset(g,r,source)))return;
 if(r.phase==='return'&&(r.kind==='farmTool'?u.farmToolCargoId!==r.assetId:u.cartIdentity?.id!==r.assetId||u.haulage!=='cart'))return;
 return{dest,source};
}
export function townEquipmentAI(g:Game,u:Unit,dt:number){
 const r=u.townEquipmentRun;if(!r)return false;
 const run=running(g,u,r);if(!run){cancelTownEquipment(g,u,'Equipment collection stopped — resident, ownership or actual equipment changed');return false;}
 if(r.phase==='collect'){
  const p=actualAsset(g,r,run.source!)!,a=approach(g,u,p);
  if(!a){u.workReason='Equipment collection waits for a dry route';return true;}
  const reached=a.drop?supplyReached(g,u,a.drop,a.point):clearCargoApproach(g,u,p);
  if(reached){
   const picked=r.kind==='farmTool'?pickupFarmTool(g,u.id,r.assetId).accepted:takeLooseCartAtContact(g,u,r.assetId);
   if(!picked){cancelTownEquipment(g,u,'The spare equipment is no longer available');return true;}
   r.phase='return';g.invalidateRoute(u);
   return true;
  }
  u.tx=a.point.x;u.tz=a.point.z;u.workReason='Walking to the actual spare equipment';g.steer(u,dt);return true;
 }
 const point=supplyApproach(g,u,run.dest);
 if(!point){u.workReason='Equipment return waits for a reachable home hall';return true;}
 if(supplyReached(g,u,run.dest,point)){
  if(r.kind==='farmTool'&&!equipCarriedFarmTool(g,u.id,u.id).accepted){cancelTownEquipment(g,u,'Tool remains in physical custody');return true;}
  delete u.townEquipmentRun;u.order='idle';u.node=null;u.workReason='Returned with the same equipment';g.workBoard.reset();return true;
 }
 const a=uncrowdedApproach(g,u,run.dest,point);u.tx=a.x;u.tz=a.z;u.workReason='Returning to the home hall with the same equipment';g.steer(u,dt);return true;
}
export function reconcileTownEquipment(g:Game){for(const u of g.state.units)if(u.townEquipmentRun&&!running(g,u,u.townEquipmentRun))cancelTownEquipment(g,u,'Equipment collection stopped — original assignment or custody changed');}
export function validTownEquipmentRuns(s:GameState){
 const assets=new Set<number>(),destinations=new Set<string>(),id=(n:unknown)=>Number.isSafeInteger(n)&&Number(n)>0&&Number(n)<s.nextId;
 for(const u of s.units){const r=u.townEquipmentRun;if(r===undefined)continue;
  if(!r||Object.keys(r).some(k=>!['version','kind','assetId','fromHall','toHall','phase'].includes(k))||r.version!==1||!townEquipmentKind(r.kind)||!id(r.assetId)||!id(r.fromHall)||!id(r.toHall)||!['collect','return'].includes(r.phase)||u.team!==0||assets.has(r.assetId)||destinations.has(r.toHall+':'+r.kind)||u.homeHall!==r.toHall)return false;
  if(r.phase==='collect'?(r.kind==='farmTool'?!s.farmToolCargo?.tools.some(t=>t.id===r.assetId&&t.team===0&&t.holder.kind!=='carrier'):!s.looseDraftCarts?.some(c=>c.cart.id===r.assetId&&looseDraftCartOwner(s,c)===0)):(r.kind==='farmTool'?u.farmToolCargoId!==r.assetId:u.cartIdentity?.id!==r.assetId||u.haulage!=='cart'))return false;
  assets.add(r.assetId);destinations.add(r.toHall+':'+r.kind);
 }
 return true;
}
