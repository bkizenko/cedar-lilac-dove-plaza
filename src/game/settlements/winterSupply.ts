import type {Game} from '../sim';
import type {Unit,Building} from '../types';
import type {ProductionProject,ItemStock} from '../production';
import type {AutomaticTownDelivery} from '../townExchange';
import {roadJoins} from '../routeWear';
import {closestHall,SCOPE_RADIUS} from '../realm/hallGeometry';
import {supplyApproach} from '../campAnchor';
import {reserveSeconds} from '../settlement';
import {ambientTemperature,localAirTemperature} from '../survivalNeeds';
import {clothingSeasonAt} from '../clothingNeed';
import {usableSet} from '../wardrobeTarget';
import {availableToPlanner} from '../workCommitments';
import {workerAuto} from './localPolicy';
import {settlementHalls} from './economy';

export const warmExports=['skinClothes','leatherClothes','hideCoat','woolCoat'] as const;
type WarmGood=typeof warmExports[number];
export const isWarmExport=(v:unknown):v is WarmGood=>warmExports.some(k=>k===v);
const distance=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const automatic=(g:Game,h:Building)=>h.team!==0||workerAuto(g,h.id);
const cold=(g:Game,u:Unit,ambient:number)=>clothingSeasonAt(localAirTemperature(g,u.x,u.z,ambient))==='cold';
const needsCoat=(u:Unit)=>u.type==='worker'&&u.hp>0&&!u.prisoner&&!u.expedition&&!u.boat&&!u.visit&&
 !u.garmentRepair&&!usableSet(u.garment,false)&&!usableSet(u.spareGarment,false);

/** Make one decision at the tailoring bench. The paid project owns the garment for the
 * whole walk. Resuming a paused project never shops around for a new destination. */
export function winterDelivery(g:Game,site:Building,u:Unit,p:ProductionProject,outputs:ItemStock,maxRange:number,reserve:number){
 if(!g.state.settlements||g.state.survivalVersion!==1||p.team===3||p.team!==site.team||u.team!==p.team||p.autoTownDelivery===null)return;
 const good=warmExports.find(k=>outputs[k]===1);
 if(!good)return;
 const s=g.state;
 if(p.autoTownDelivery===undefined){
  p.autoTownDelivery=null;
  if(u.selected||u.militia||u.emergency||u.homeHall===undefined)return;
  const halls=settlementHalls(g,p.team),owner=closestHall(halls,site);
  if(halls.length<2||!owner||u.homeHall!==owner.id||distance(site,owner)>SCOPE_RADIUS||!automatic(g,owner)||owner.townTrade||reserveSeconds(g,p.team)<reserve)return;
  const promised=new Set<number>();
  for(const batch of s.production?.projects??[]){
   const load=batch.autoTownDelivery;
   if(batch===p||batch.team!==p.team||!load||batch.phase==='complete'||batch.phase==='lost'||load.delivered>0)continue;
   if(load.from===owner.id)return;
   if(isWarmExport(load.good))promised.add(load.to);
  }
  const temp=ambientTemperature(g),need=new Map<number,{count:number;exposure:number}>();
  for(const person of s.units){
   if(person.team!==p.team||person.homeHall===undefined||!needsCoat(person)||!cold(g,person,temp))continue;
   // A cold household at home keeps this coat. A spare or a coat in repair
   // already belongs to its wearer and cannot be promised to a second one.
   if(person.homeHall===owner.id)return;
   const row=need.get(person.homeHall)??{count:0,exposure:0};
   row.count++;row.exposure=Math.max(row.exposure,person.coldSeconds??0);need.set(person.homeHall,row);
  }
  const candidates=halls.flatMap(h=>{
   const row=need.get(h.id);
   if(!row||promised.has(h.id)||(!automatic(g,h)&&h.id!==s.settlements?.capital))return [];
   const metres=distance(owner,h);
   return metres<=maxRange*(roadJoins(g,owner,h)?1.5:1)?[{h,metres,...row}]:[];
  }).sort((a,b)=>b.exposure-a.exposure||b.count-a.count||a.metres-b.metres||a.h.id-b.h.id);
  // Unclaimed clothing in the shared supply already covers this need.
  // A recipient who has stepped away must not trigger repeated journeys.
  const ready=warmExports.reduce((sum,k)=>sum+Math.floor(g.tribe(p.team).items?.[k]??0),0);
  if(candidates.reduce((sum,c)=>sum+c.count,0)<=ready)return;
  // The same physical entrance test used in transport checks the actual
  // worker's connected region. Bound retries even with many cold towns.
  const dest=candidates.slice(0,3).find(x=>supplyApproach(g,u,x.h))?.h;
  if(!dest)return;
  p.autoTownDelivery={from:owner.id,to:dest.id,good,delivered:0};
 }
 const route=p.autoTownDelivery;
 if(!route||route.good!==good||route.delivered!==0)return;
 const dest=s.buildings.find(h=>h.id===route.to&&h.team===p.team&&h.type==='townhall'&&h.hp>0&&g.finished(h));
 if(!dest){p.autoTownDelivery=null;return;}
 return {route,dest,quantity:1,food:false};
}

/** Delivery credits inventory exactly once. Equip through the ordinary cache
 * command only if a cold, available resident is actually here. If spring came,
 * or a player is directing them, the garment stays in the shared stores. */
export function receiveWinterDelivery(g:Game,dest:Building,carrier:Unit,route:AutomaticTownDelivery,
 equip:(g:Game,id:number,item:WarmGood,team:number)=>boolean){
 if(!isWarmExport(route.good)||route.delivered!==1||route.to!==dest.id||dest.team!==carrier.team)return;
 const temp=ambientTemperature(g);
 const wearer=g.state.units.filter(u=>u.team===dest.team&&u.homeHall===dest.id&&needsCoat(u)&&
  !u.selected&&!u.militia&&!u.standingGuard&&!u.manualDressWeather&&availableToPlanner(u)&&
  !((u.garment?.condition??0)>0&&(u.spareGarment?.condition??0)>0)&&
  g.buildingWorkReached(u,dest)&&cold(g,u,temp)).sort((a,b)=>(b.coldSeconds??0)-(a.coldSeconds??0)||a.id-b.id)[0];
 if(wearer&&equip(g,wearer.id,route.good,dest.team))route.wornBy=wearer.id;
 // Do not leave the town's maker idle at a distant hall or take over a new order.
 if(carrier.homeHall!==route.from||carrier.selected||!availableToPlanner(carrier))return;
 const source=g.state.buildings.find(h=>h.id===route.from&&h.team===carrier.team&&h.type==='townhall'&&h.hp>0&&g.finished(h));
 const home=source&&supplyApproach(g,carrier,source);
 if(!home)return;
 carrier.order='move';carrier.stationOnArrival=false;carrier.tx=home.x;carrier.tz=home.z;
 carrier.workReason='Returning home after delivering winter clothing';g.invalidateRoute(carrier);
}
