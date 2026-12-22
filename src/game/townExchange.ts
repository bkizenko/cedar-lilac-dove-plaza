import type {Building,FoodKind} from './types';
import type {Game} from './sim';
import type {ItemKind,ItemStock} from './production';
import {closestHall,SCOPE_RADIUS} from './realm/hallGeometry';
import {siteConnected} from './settlements/siteReach';

export const materialExports=['flour','pottery','skinClothes','woolCoat','leather','cloth','cordage','charcoal','flint','bronze','driedSkin','yarn','lightClothes','basket'] as const satisfies readonly ItemKind[];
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
