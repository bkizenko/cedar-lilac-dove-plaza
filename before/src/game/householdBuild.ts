import type {Game} from './sim';
import {buildingEraIssue} from './methodGates';
import {buildingCost,planStatus} from './construction';
import {gatherForOrder} from './batchOrders';
import {surveyPenPasture} from './penPasture';
import {isClothingShelter} from './workplaceTypes';

export type HouseholdBuilding='tailor'|'pen';
export const householdSites=(g:Game,type:HouseholdBuilding)=>g.state.buildings.filter(b=>b.team===0&&b.hp>0&&
 (type==='tailor'?isClothingShelter(b.type):b.type==='pen'));

/** First site shortcut. The same placement checks, payment and builders as a hand-placed site. */
export function buildHousehold(g:Game,type:HouseholdBuilding){
 const fail=(reason:string)=>({accepted:false,reason});
 if(g.state.ended||g.state.founding)return fail('Finish founding your village first.');
 if(householdSites(g,type).length)return fail('A site is already available.');
 const gate=buildingEraIssue(g,type);
 if(gate)return fail(gate);
 const home=g.campOf(0),pen=type==='pen';
 const anchors=[home,...g.state.buildings.filter(b=>b.type==='townhall'&&b.team===0&&b.hp>0&&g.finished(b))];
 for(const anchor of anchors){
  for(const r of [14,20,28,36,46,56,68])for(let k=0;k<16;k++){
   const angle=k*Math.PI/8+r*.21,x=2*Math.round((anchor.x+r*Math.cos(angle))/2),z=2*Math.round((anchor.z+r*Math.sin(angle))/2);
   if(!g.exploredAt(x,z)||!g.walkable(x,z)||!g.workBoard.connected(g,anchor.x,anchor.z,x,z)||g.placementIssue(type,x,z,0))continue;
   if(pen&&surveyPenPasture(g,{id:-1,x,z,w:10,d:10}).eligibleCapacity<4)continue;
   const before=g.state.buildings.length;
   if(!g.placeBuilding(type,x,z,0))continue;
   const site=g.state.buildings[before];if(!site)return fail('No suitable site found. Choose a spot on the map.');
   if(pen)site.penPolicy='harvest';
   else g.state.keepWardrobe=true;
   if(site.plannedCost)gatherForOrder(g,site.plannedCost.wood??0,site.plannedCost.stone??0,false,true);
   return {accepted:true,reason:planStatus(g,site)};
  }
 }
 return fail('No clear ground near a hall. Choose a site on the map.');
}
export function householdCost(g:Game,type:HouseholdBuilding){
 const c=buildingCost(type,g);
 return [c.wood&&c.wood+' logs',c.stone&&c.stone+' stone'].filter(Boolean).join(' · ');
}
