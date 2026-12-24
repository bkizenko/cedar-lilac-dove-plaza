import {roadJoins} from './routeWear';
import type {Building,FoodKind,Unit} from './types';
import type {Game} from './sim';
import type {ItemKind,ItemStock,ProductionProject} from './production';
import {closestHall,SCOPE_RADIUS} from './realm/hallGeometry';
import {siteConnected} from './settlements/siteReach';
import {localFoodBalance} from './settlements/economy';
import {workerAuto} from './settlements/localPolicy';
import {reserveSeconds} from './settlement';
import {isWarmExport} from './settlements/winterSupply';

export const materialExports=['flour','pottery','skinClothes','leatherClothes','hideCoat','woolCoat','leather','cloth','cordage','charcoal','flint','bronze','driedSkin','yarn','lightClothes','basket'] as const satisfies readonly ItemKind[];
// Only food with a real finished production parcel is listed here; fresh
// foraged/fished goods still use the ordinary shared stock path.
export const foodExports=['bread','driedFish','smokedFish','driedMeat','smokedMeat','beer','smallBeer'] as const satisfies readonly FoodKind[];
export const exportsForTown=[...foodExports,...materialExports] as const;
export type TownGood=typeof exportsForTown[number];
export const townFoodGood=(kind:TownGood):kind is typeof foodExports[number]=>foodExports.some(k=>k===kind);
export type TownTrade={to:number;good:TownGood;delivered:number};
export const townGood=(v:unknown):v is TownGood=>exportsForTown.some(k=>k===v);
export function validTownTrade(v:unknown){
 if(v===undefined)return true;
 const r=v as TownTrade;
 return !!r&&Number.isSafeInteger(r.to)&&r.to>0&&townGood(r.good)&&Number.isFinite(r.delivered)&&r.delivered>=0;
}
export const exchangeHalls=(g:Game)=>g.state.buildings.filter(b=>b.team===0&&b.hp>0&&b.type==='townhall'&&g.finished(b));
export function exchangeOrder(g:Game,from:number,to:number|null,good:TownGood){
 const halls=exchangeHalls(g),a=halls.find(h=>h.id===from),b=halls.find(h=>h.id===to);
 if(!a||!townGood(good)||g.state.ended)return {accepted:false,reason:'Choose an active hall and an export.'};
 if(to===null){delete a.townTrade;return {accepted:true,reason:'Deliver locally again.'};}
 if(!g.state.settlements)return {accepted:false,reason:'Town exchange is unavailable in this world.'};
 if(!b||a===b||!siteConnected(g,a,b))return {accepted:false,reason:'Choose a different hall with a walking route.'};
 if(a.townTrade?.to!==to||a.townTrade.good!==good)a.townTrade={to,good,delivered:0};
 return {accepted:true,reason:'The next finished batch will travel to this hall.'};
}

/** Route only real, paid batches in the ordinary delivery phase. A destroyed or
 * unreachable town falls back to an ordinary supply drop with the same cargo. */
export function townDestination(g:Game,site:Building|undefined,outputs:ItemStock,inputs:ItemStock={},foodOutputs:Partial<Record<FoodKind,number>>={},foodInputs:Partial<Record<FoodKind,number>>={}){
 if(!site||site.team!==0||!g.state.settlements||!g.state.buildings.some(b=>b.townTrade))return;
 const halls=exchangeHalls(g),owner=closestHall(halls,site),route=owner?.townTrade;
 if(!owner||!route||Math.hypot(owner.x-site.x,owner.z-site.z)>SCOPE_RADIUS)return;
 // A vessel used and returned after fermenting, or a cloth used to drain
 // curds, is still the same equipment. Count only net new goods.
 const good=route.good;
 const food=townFoodGood(good);
 const quantity=food?(foodOutputs[good]??0)-(foodInputs[good]??0):(outputs[good]??0)-(inputs[good]??0);
 if(!(quantity>0))return;
 const dest=halls.find(h=>h.id===route.to&&h!==owner);
 return dest?{dest,route,quantity,food}:undefined;
}

/** A newly made parcel is assigned at most once; it is not withdrawn again
 * from the shared pantry. The physical production carrier and existing
 * delivery executor own the goods until arrival. Manual export orders win.
 * This is a small domestic distribution policy, NOT private food inventories. */
export type AutomaticTownDelivery=TownTrade&{from:number;wornBy?:number};
export const AUTOMATIC_TOWN_FOOD={minReserve:180,sourceCoverage:1.3,destinationCoverage:.7,maxRange:650,/** a finished road between two towns: goods go further, sooner, and to a town that is only a little short */roadRange:1100,roadSourceCoverage:1.1,roadDestinationCoverage:.9,minDemand:1,minParcel:2} as const;
export function validAutomaticTownDelivery(v:unknown,p?:ProductionProject,outputs?:ItemStock){
 if(v===undefined||v===null)return true;
 const r=v as AutomaticTownDelivery;
 if(!validTownTrade(r)||!Number.isSafeInteger(r.from)||r.from<=0||r.from===r.to)return false;
 if(townFoodGood(r.good))return r.wornBy===undefined;
 return isWarmExport(r.good)&&(!outputs||outputs[r.good]===1)&&
  (r.delivered===0?r.wornBy===undefined:r.delivered===1&&(!p||p.phase==='complete')&&
   (r.wornBy===undefined||Number.isSafeInteger(r.wornBy)&&r.wornBy>0));
}
export function automaticTownDestination(g:Game,site:Building,u:Unit,p:ProductionProject,foodOutputs:Partial<Record<FoodKind,number>>,foodInputs:Partial<Record<FoodKind,number>>={}){
 if(!g.state.settlements||p.team!==0||site.team!==0||p.autoTownDelivery===null)return;
 const good=foodExports.find(k=>k!=='beer'&&k!=='smallBeer'&&(foodOutputs[k]??0)-(foodInputs[k]??0)>=AUTOMATIC_TOWN_FOOD.minParcel);
 if(!good)return;
 const halls=exchangeHalls(g),owner=closestHall(halls,site);
 if(!owner||Math.hypot(owner.x-site.x,owner.z-site.z)>SCOPE_RADIUS||owner.townTrade)return;
 if(p.autoTownDelivery===undefined){
  p.autoTownDelivery=null; // Persist even the no-op decision so no frame-rate route churn.
  if(u.selected||!workerAuto(g,owner.id)||reserveSeconds(g,0)<AUTOMATIC_TOWN_FOOD.minReserve)return;
  const supply=localFoodBalance(g,owner);
  if(!supply.hasFoodHistory||supply.demandPerMinute<AUTOMATIC_TOWN_FOOD.minDemand||supply.localFood<supply.demandPerMinute*AUTOMATIC_TOWN_FOOD.roadSourceCoverage)return;
  const plenty=supply.localFood>=supply.demandPerMinute*AUTOMATIC_TOWN_FOOD.sourceCoverage,byRoad=new Set(halls.filter(h=>h!==owner&&roadJoins(g,owner,h)).map(h=>h.id));
  const active=g.state.production?.projects.filter(x=>x!==p&&x.phase!=='complete'&&x.phase!=='lost'&&x.autoTownDelivery&&x.autoTownDelivery.delivered===0)??[];
  if(active.some(x=>x.autoTownDelivery?.from===owner.id))return;
  const candidates=halls.filter(h=>h!==owner&&(h.id===g.state.settlements?.capital||workerAuto(g,h.id))&&(byRoad.has(h.id)||plenty)&&Math.hypot(h.x-owner.x,h.z-owner.z)<=(byRoad.has(h.id)?AUTOMATIC_TOWN_FOOD.roadRange:AUTOMATIC_TOWN_FOOD.maxRange)&&!active.some(x=>x.autoTownDelivery?.to===h.id))
   .map(h=>({h,flow:localFoodBalance(g,h)})).filter(({h,flow})=>flow.hasFoodHistory&&flow.demandPerMinute>=AUTOMATIC_TOWN_FOOD.minDemand&&flow.localFood<flow.demandPerMinute*(byRoad.has(h.id)?AUTOMATIC_TOWN_FOOD.roadDestinationCoverage:AUTOMATIC_TOWN_FOOD.destinationCoverage))
   .sort((a,b)=>(b.flow.demandPerMinute-b.flow.localFood)-(a.flow.demandPerMinute-a.flow.localFood)||Math.hypot(a.h.x-owner.x,a.h.z-owner.z)-Math.hypot(b.h.x-owner.x,b.h.z-owner.z)||a.h.id-b.h.id);
  const target=candidates.find(({h})=>siteConnected(g,owner,h));
  if(!target)return;
  p.autoTownDelivery={from:owner.id,to:target.h.id,good,delivered:0};
 }
 const route=p.autoTownDelivery;if(!route||route.from!==owner.id||route.good!==good||route.delivered>0)return;
 const dest=halls.find(h=>h.id===route.to&&h!==owner);
 if(!dest)return;
 const quantity=(foodOutputs[good]??0)-(foodInputs[good]??0);
 return {dest,route,quantity,food:true};
}
