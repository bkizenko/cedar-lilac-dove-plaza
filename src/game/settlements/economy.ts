import {townMaterialMovement} from '../townResourceDelivery';
// Settlement accounting measures real resident demand and physical work. The
// current pantry is shared by a society; it must never be shown as a village's
// private stock. Local goods are only what's carried/staged, and recent flow.
import type {Game} from '../sim';
import type {Building,FoodKind,ResKind,Unit} from '../types';
import type {ItemStock} from '../production';
import {closestHall} from '../realm/hallGeometry';
import {calendar,foodDemandForResidents,farmHarvestEstimate} from '../settlement';
import {yearSecondsOf} from '../calendarPacing';

const WINDOW=360,BUCKET=60;
export type HallFoodFlow={team:number;observedAt:number;buckets:{minute:number;nourishment:number}[]};
export const settlementHalls=(g:Game,team:number,finished=true)=>g.state.buildings.filter(b=>b.type==='townhall'&&b.team===team&&b.hp>0&&(!finished||g.finished(b)));
/** Stable home IDs are not inferred from present position unless the home was lost or never assigned. */
export function residentHall(g:Game,u:Pick<Unit,'team'|'x'|'z'|'homeHall'>):number|undefined{
 const halls=settlementHalls(g,u.team,false);
 if(halls.some(h=>h.id===u.homeHall))return u.homeHall;
 return closestHall(halls.filter(h=>g.finished(h)),u)?.id;
}
export function reconcileResidence(g:Game){
 const byTeam=new Map<number,Building[]>(),byId=new Map<number,Building>();
 for(const b of g.state.buildings)if(b.type==='townhall'&&b.hp>0&&b.team!==3){const halls=byTeam.get(b.team)??[];halls.push(b);byTeam.set(b.team,halls);byId.set(b.id,b);if(g.finished(b)&&b.localFoodFlow?.team!==b.team)b.localFoodFlow={team:b.team,observedAt:g.state.time,buckets:[]};}
 for(const u of g.state.units){
  if(u.hp<=0||u.team===3||u.prisoner)continue;
  const current=u.homeHall===undefined?undefined:byId.get(u.homeHall);
  if(current?.team===u.team)continue;
  u.homeHall=closestHall((byTeam.get(u.team)??[]).filter(b=>g.finished(b)),u)?.id;
 }
}
/** Credit real edible receipts to the location they arrived at, not to an arbitrary share of communal stock. */
export function recordLocalFood(g:Game,team:number,point:{x:number;z:number},amount:number,kind:FoodKind,multiplier:number){
 if(!Number.isFinite(amount)||amount<=0||team===3||team===0&&(kind==='grain'||kind==='fish'))return;
 const hall=closestHall(settlementHalls(g,team),point);
 if(!hall)return;
 const now=g.state.time,minute=Math.floor(now/BUCKET);
 let flow=hall.localFoodFlow;
 if(!flow||flow.team!==team||flow.observedAt>now)flow=hall.localFoodFlow={team,observedAt:now,buckets:[]};
 flow.buckets=flow.buckets.filter(b=>b.minute>minute-Math.ceil(WINDOW/BUCKET)&&b.minute<=minute);
 let bucket=flow.buckets.find(b=>b.minute===minute);
 if(!bucket){bucket={minute,nourishment:0};flow.buckets.push(bucket);}
 bucket.nourishment+=amount*multiplier;
}
/** Optional saved history. Drop damaged/foreign records; never reject an old village for telemetry. */
export function cleanHallFoodFlow(raw:unknown,team:number,now:number):HallFoodFlow|undefined{
 if(!raw||typeof raw!=='object')return;
 const f=raw as HallFoodFlow;
 if(f.team!==team||!Number.isFinite(f.observedAt)||f.observedAt<0||f.observedAt>now||!Array.isArray(f.buckets))return;
 const minute=Math.floor(now/BUCKET),seen=new Set<number>();
 const buckets=f.buckets.filter(b=>b&&Number.isSafeInteger(b.minute)&&b.minute>=0&&b.minute>minute-Math.ceil(WINDOW/BUCKET)&&b.minute<=minute&&Number.isFinite(b.nourishment)&&b.nourishment>=0&&!seen.has(b.minute)&&!!seen.add(b.minute)).slice(-6);
 return {team,observedAt:f.observedAt,buckets};
}
/** Demand and deliveries for a town's residents. Used by the workforce policy only after sufficient observation. */
export function localFoodBalance(g:Game,hall:Building,people?:readonly Unit[]){
 const members=people??g.state.units.filter(u=>u.team===hall.team&&u.hp>0&&u.homeHall===hall.id&&!u.prisoner);
 const demandPerMinute=foodDemandForResidents(g,members,hall.team,calendar(g).phase)*60;
 const now=g.state.time,minute=Math.floor(now/BUCKET),flow=hall.localFoodFlow;
 const observedSeconds=flow&&flow.team===hall.team?Math.max(0,Math.min(WINDOW-BUCKET+now%BUCKET,now-flow.observedAt)):0;
 const localFood=flow&&flow.team===hall.team?flow.buckets.filter(b=>b.minute>minute-Math.ceil(WINDOW/BUCKET)&&b.minute<=minute).reduce((n,b)=>n+b.nourishment,0)*60/Math.max(60,observedSeconds):0;
 return {demandPerMinute,localFood,foodBalancePerMinute:localFood-demandPerMinute,hasFoodHistory:observedSeconds>=180,observedSeconds};
}
const emptyGoods=():Record<ResKind,number>=>({food:0,wood:0,stone:0,copper:0,iron:0});
export function settlementEconomy(g:Game,hallId:number,team=0){
 const halls=settlementHalls(g,team),hall=halls.find(b=>b.id===hallId),localCarried=emptyGoods(),localMaterials:ItemStock={};
 const t=g.tribe(team),communal={food:t.food,wood:t.wood,stone:t.stone,copper:t.copper,iron:t.iron};
 const people=g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner&&(u.homeHall===hallId||u.homeHall===undefined&&closestHall(halls,u)?.id===hallId));
 const addItems=(items?:ItemStock)=>{for(const [k,n] of Object.entries(items??{})){const kind=k as keyof ItemStock;localMaterials[kind]=(localMaterials[kind]??0)+(n??0);}};
 const localIds=new Set<number>();let annualCropPotential=0;
 for(const b of g.state.buildings)if(b.team===team&&b.hp>0&&closestHall(halls,b)?.id===hallId){localIds.add(b.id);if(b.type==='farm'&&g.finished(b))annualCropPotential+=farmHarvestEstimate(g,b,1,1,1);}
 for(const u of people){if(u.carryType&&u.carry>0)localCarried[u.carryType]+=u.carry;addItems(u.itemCargo);}
 for(const st of g.state.buildingStores?.stores??[])if(localIds.has(st.id)){addItems(st.inputs);addItems(st.outputs);}
 const balance=hall?localFoodBalance(g,hall,people):{demandPerMinute:0,localFood:0,foodBalancePerMinute:0,hasFoodHistory:false,observedSeconds:0};
 return {materialMovement:hall?townMaterialMovement(g,hall):null,residents:people.length,foodWorkers:people.filter(u=>u.job==='food'||u.foodRole).length,annualCropPotential,annualFoodDemand:foodDemandForResidents(g,people,team,0)*yearSecondsOf(g.state),localCarried,localMaterials,communal,localStock:false as const,...balance};
}
