import {isClothingShelter} from './workplaceTypes';
import type {Game} from './sim';
import {clothedPeople,clothingBare,readyGarments} from './clothingDemand';
import {animalProcessingEnabled,GARMENT_WARMTH,PRODUCTION_RECIPES} from './production';
import {availableToPlanner} from './workCommitments';
import {isDependent} from './settlement';
import {CARCASS_HIDES,huntTargetBlocked,huntingRange} from './hunting';
import {seenNow} from './autoKnown';
import {releaseTreeWorker} from './workAllocation';
import {applyHuntAnimal,huntOffer} from './huntOrder';
import {availableInput,ownsLiveBufferSite} from './buildingStores';

export const hideRecipes=['sewHideClothes','sewSkinClothes'] as const;
export function wardrobe(g:Game,team=0){
 const people=clothedPeople(g,team),need=people.filter(clothingBare).length;
 const t=g.tribe(team),i=t.items??{},ready=readyGarments(g,team);
 const stock=(key:'rawHide'|'driedSkin')=>Math.max(i[key]??0,...g.state.buildings.filter(b=>b.team===team&&b.hp>0&&isClothingShelter(b.type)&&g.finished(b)).map(b=>availableInput(g,b,key)));
 const raw=stock('rawHide'),dry=stock('driedSkin');
 const sewing=(g.state.production?.projects??[]).filter(p=>p.team===team&&!['complete','lost'].includes(p.phase)&&PRODUCTION_RECIPES[p.recipe].outputs.skinClothes).length;
 const packed=g.state.buildingStores?.stores.reduce((n,b)=>ownsLiveBufferSite(g,b.id,team)?n+(b.outputs.skinClothes??0):n,0)??0;
 return {need,ready,raw,dry,sewing,packed,warmth:GARMENT_WARMTH.skinClothes,covered:people.length-need,total:people.length,
  canSew:Math.floor(raw/2)+Math.floor(dry/2)};
}

/** No herd animal, invisible quarry or predator is ever chosen by this order.
 * A single free hunter follows normal hunting, skinning and hauling rules. */
export function hideHunt(g:Game,idleOnly=false,team=0){
 if(!animalProcessingEnabled(g,team))return {accepted:false,reason:'Finish a hearth to collect hides.'};
 const origin=g.campOf(team);
 // the player's people see by the fog of war; others by their own eyes, on ground near home (hunting.ts)
 const seen=(a:{x:number;z:number})=>team===0?g.visibleAt(a.x,a.z):Math.hypot(a.x-origin.x,a.z-origin.z)<=huntingRange(g,team)&&seenNow(g,team,a.x,a.z);
 const hunters=g.state.units.filter(u=>u.team===team&&u.type==='worker'&&u.hp>0&&!u.militia&&!u.selected&&!u.prisoner&&!u.boat&&
  !u.foodRole&&(!idleOnly||u.order==='idle'||u.order==='hold')&&!isDependent(g,u)&&availableToPlanner(u));
 if(!hunters.length)return {accepted:false,reason:'Waiting for a hunter.'};
 const candidates=g.state.wildlife.filter(a=>(a.hp<=0?(a.carcass?.hides??0)>0:a.species==='deer'||a.species==='goat')&&
  CARCASS_HIDES[a.species]>0&&seen(a)&&!huntTargetBlocked(g,a.id)&&
  !g.state.units.some(u=>u.hp>0&&(u.node===a||u.tamingWork?.animal===a.id)));
 const distance=(a:{x:number;z:number})=>Math.hypot(origin.x-a.x,origin.z-a.z);
 candidates.sort((a,b)=>Number(a.hp>0)-Number(b.hp>0)||distance(a)-distance(b));
 for(const animal of candidates.slice(0,12)){
  const hand=hunters.sort((a,b)=>Math.hypot(a.x-animal.x,a.z-animal.z)-Math.hypot(b.x-animal.x,b.z-animal.z))
   .find(u=>g.workBoard.connected(g,u.x,u.z,animal.x,animal.z));
  if(hand&&team!==0){releaseTreeWorker(g,hand);g.interruptMission(hand);hand.order='gather';hand.node=animal;hand.job='food';hand.target=null;hand.workReason=animal.hp>0?`Hunting ${animal.species} for hides`:`Skinning a ${animal.species}`;g.invalidateRoute(hand);return {accepted:true,reason:hand.workReason};}
  if(!hand||!huntOffer(g,animal,[hand.id]).ok)continue;
  const selected=hand.selected;
  try{
   const r=applyHuntAnimal(g,animal.id,[hand.id]);
   if(r.accepted){
    hand.jobLock=false;hand.huntOnly=false;
    return {accepted:true,reason:(animal.hp>0?'Hunting ':'Collecting hides from ')+animal.species};
   }
  }finally{hand.selected=selected;}
 }
 return {accepted:false,reason:'No visible deer, wild goats or carcasses in reach.'};
}
