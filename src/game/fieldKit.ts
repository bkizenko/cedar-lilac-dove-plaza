/** Whoever sows grain will need somewhere to thresh it, a stone to grind it and an oven to bake it. On Auto the village sets these up, one at a time and in that order,
 *  while the crop is still growing, in every town that has sown. Rivals already do the same from their harvest (rivalFoodProcessing.ts). */
import type {Game} from './sim';
import type {BldType,Building} from './types';
import {rawCerealField} from './cerealRules';
import {buildingCost} from './construction';
import {buildingEraIssue} from './methodGates';
import {autoMayStartBuilding} from './autoScope';
import {reserveSeconds} from './settlement';
export const FIELD_KIT:readonly (readonly BldType[])[]=[['threshingFloor'],['grindingStone','watermill','windmill'],['oven']];
const next=new WeakMap<object,number>();
export function planFieldKit(g:Game):boolean{
 const s=g.state;if(s.autoWorkEnabled===false||s.founding||s.ended||!s.fullAutonomy&&!autoMayStartBuilding(g,0)||(next.get(s)??0)>s.time)return false;next.set(s,s.time+15);
 const own=s.buildings.filter(b=>b.team===0&&b.hp>0),halls=own.filter(b=>b.type==='townhall'&&g.finished(b)),town=(b:{x:number;z:number})=>halls.reduce<Building|null>((a,h)=>!a||Math.hypot(h.x-b.x,h.z-b.z)<Math.hypot(a.x-b.x,a.z-b.z)?h:a,null);
 for(const h of halls){
  if(!own.some(b=>b.type==='farm'&&(b.crop?.planted??0)>.25&&rawCerealField(b)&&town(b)===h))continue;
  for(const kit of FIELD_KIT){
   const have=own.filter(b=>kit.includes(b.type)&&town(b)===h);if(have.some(b=>g.finished(b)))continue;
   if(have.length)break; // on its way
   const type=kit[0];if(buildingEraIssue(g,type,0)||!g.canAfford(0,buildingCost(type,g,0))||reserveSeconds(g,0)<20)break;
   const p=g.findOpenSpot(h.x,h.z,type,0);if(p&&g.placeBuilding(type,p.x,p.z,0))return true;break;
  }
 }
 return false;
}
