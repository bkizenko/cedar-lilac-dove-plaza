/** Is drinking water a short walk away? People who live by a river or lake have no use for a well: they neither ask for one nor are any happier for it. */
import type {Game} from './sim';
import {nearestFreshWater} from './waterWorks';
import {settlementWaterBank} from './survivalNeeds';
import {rivalKnowsFn} from './rivalDevelopment';
export const SHORT_WALK_METRES=60;
const cache=new WeakMap<Game['state'],Map<string,{until:number;near:boolean}>>();
/** True when a bank these people know and can reach on foot lies within a short walk of the place. */
export function freshWaterNearby(g:Game,at:{x:number;z:number},team=0):boolean{
 if(g.world.waterBodies?.length&&!nearestFreshWater(g,at.x,at.z,SHORT_WALK_METRES+20))return false;
 let c=cache.get(g.state);if(!c||c.size>256)cache.set(g.state,c=new Map());const key=`${team}:${Math.round(at.x)},${Math.round(at.z)}`,hit=c.get(key);if(hit&&hit.until>g.state.time)return hit.near;
 const bank=settlementWaterBank(g,at,team,SHORT_WALK_METRES,team===0?(x,z)=>g.exploredAt(x,z):rivalKnowsFn(g,team)),near=!!bank;
 c.set(key,{until:g.state.time+90,near});return near;
}
