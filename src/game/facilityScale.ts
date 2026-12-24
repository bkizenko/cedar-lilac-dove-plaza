import type {Game} from './sim';
import type {BldType} from './types';
import {BUILDINGS} from './constants';
import {planExpansion,grainExpansionPracticeIssue} from './plotExpansion';
import {storeRoomWanted,enlargeStore} from './storePlanning';
import {plotArea,expansionCost,maximumPlotAxisMultiple} from './plots';
/** Shared walls, furnaces and stores: expand existing busy facilities rather
 * than scatter identical tiny buildings around a settlement. */
export function planFacilityScale(g:Game,team:number){
 const t=g.tribe(team),n=g.popNow(team),lots=t.foodLots??{},stock=t.items??{};
 if(storeRoomWanted(g,team)&&enlargeStore(g,team))return true; // any size of village: a bigger store before a second one
 if(n<20||g.state.buildings.some(b=>b.team===team&&b.hp>0&&b.expansion))return false;
 const own=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&g.finished(b));
 const requests: BldType[]=[];
 if((stock.flour??0)>Math.max(40,n*.75))requests.push('oven');
 if((lots.grain??0)>Math.max(120,n*3))requests.push('grindingStone');
 if((stock.grainSheaves??0)>Math.max(120,n*3))requests.push('threshingFloor');
 for(const type of requests)for(const b of own.filter(b=>b.type===type&&!grainExpansionPracticeIssue(g,b)).sort((a,c)=>plotArea(a)-plotArea(c))){
  for(const axis of (b.w/BUILDINGS[type].w<=b.d/BUILDINGS[type].d?['w','d']:['d','w']) as ('w'|'d')[]){
   const size={w:b.w,d:b.d};size[axis]+=BUILDINGS[type][axis];
   if(size[axis]>BUILDINGS[type][axis]*maximumPlotAxisMultiple(type))continue;
   const cost=expansionCost(b,size);
   if(!g.canAfford(team,cost)||g.placementIssue(type,b.x,b.z,team,size,b.id))continue;
   if(planExpansion(g,b,axis,team))return true;
  }
 }
 return false;
}
