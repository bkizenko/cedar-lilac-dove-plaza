/** One rule for every society (the player's Auto, rivals, rulers' orders, new towns): when is more storage worth building, and how.
 *  1. The aim is a full year's food plus a bad-harvest reserve (rivalStorageTarget), not room for everything that could ever be gathered. Past that aim a full
 *     larder is a reason to stop gathering, trade or feast.
 *  2. A standing store is enlarged before another is laid out; where the ground around it is taken, it gets a loft instead.
 *  3. Homes outnumber stores: one shared store to five homes, and at least one for each town.
 *  Pure reads except growStore and enlargeStore. Buildings that already stand in older saves are left alone. */
import type {Game} from './sim';
import type {Building} from './types';
import {BUILDINGS} from './constants';
import {foodDemand} from './settlement';
import {ageCostFor} from './ladder/ladderE';
import {yearScaleOf,seasonSecondsOf} from './calendarPacing';
import {plotArea,expansionCost,maximumPlotAxisMultiple} from './plots';
import {planExpansion} from './plotExpansion';
import {resourceCap} from './storageCaps';
import {FOOD_ROOM,homeKeepsFood,storeArea,storeFoodRoom} from './storeRoom';
import {LOFT_SHARE} from './homeFloors';
import {floorSafe,queueRaise,raiseBlocked,raiseIssue} from './forces/buildings';
export const STORE_PLAN_RULES={homesPerStore:5,/** a year's food, with this share more for losses and a poor harvest */reserveYears:1.3,/** Auto acts when the larder is this full */fullAt:.75,/** logs and stone: room for the camp's base plus this much per person is plenty */rawPerPerson:30,rawBase:600,rawFullAt:.9} as const;
const R=STORE_PLAN_RULES;
/** Keep a full harvest cycle plus losses; half-year storage silently capped growth. */
export function storageTarget(g:Game,team:number){
 const year=Math.ceil([0,1,2,3].reduce((sum,phase)=>sum+foodDemand(g,team,phase)*seasonSecondsOf(g.state),0)*R.reserveYears+100);
 // the food a people sets by before it changes its way of life (the next age) must fit too
 return Math.max(year,Math.ceil((ageCostFor(g,(g.tribe(team)?.age??0)+1)?.food||0)*1.1)+100);
}
const aims=new WeakMap<Game,Map<number,{at:number;people:number;aim:number}>>();
/** Food past which nobody is sent out for more: the year's aim and a quarter again. Plenty beyond that is for trade, feasts and other work, not for another store. */
export function foodPlenty(g:Game,team:number){
 let m=aims.get(g);if(!m)aims.set(g,m=new Map());const hit=m.get(team),people=g.state.units.length;
 if(hit&&hit.at===g.state.time&&hit.people===people)return hit.aim;
 const aim=storageTarget(g,team)*1.25;m.set(team,{at:g.state.time,people,aim});return aim;
}
const mine=(g:Game,team:number)=>g.state.buildings.filter(b=>b.team===team&&b.hp>0);
/** Food room including stores and extensions already under way. */
export function plannedFoodRoom(g:Game,team:number){
 let extra=0;for(const b of g.state.buildings){if(b.team!==team||b.hp<=0||b.type!=='warehouse')continue;
  if(!g.finished(b))extra+=storeFoodRoom(b);else if(b.expansion)extra+=storeFoodRoom({type:b.type,w:b.expansion.w,d:b.expansion.d,storeys:b.storeys})-storeFoodRoom(b);
  else if(b.frameJob==='raise')extra+=Math.floor(FOOD_ROOM.warehouse*LOFT_SHARE*plotArea(b));}
 return g.stockCap(team)+extra*yearScaleOf(g.state);
}
/** Shared stores a society may lay out: one for each town, or one to five homes, whichever is more. */
export function storesAllowed(g:Game,team:number){
 const own=mine(g,team),homes=own.filter(b=>homeKeepsFood(b.type)).length,towns=own.filter(b=>b.type==='townhall').length;
 return Math.max(1,towns,Math.floor(homes/R.homesPerStore));
}
/** Is more shared storage worth having now? `ahead`: plan for the year's aim before the larder fills (rivals and long-minded rulers); otherwise only as it fills. */
export function storeRoomWanted(g:Game,team:number,ahead=false){
 const t=g.tribe(team);if(!t?.alive)return false;
 if(g.state.buildings.some(b=>b.team===team&&b.hp>0&&b.type==='warehouse'&&(!g.finished(b)||b.expansion||b.frameJob==='raise')))return false; // one at a time
 const room=plannedFoodRoom(g,team);
 if(room<storageTarget(g,team)&&(ahead||(t.food||0)>=room*R.fullAt))return true;
 const plenty=R.rawBase+R.rawPerPerson*g.popNow(team);
 return (['wood','stone'] as const).some(k=>{const cap=resourceCap(g,team,k);return cap<plenty&&(t[k]||0)>=cap*R.rawFullAt;});
}
export type StoreStep={kind:'enlarge';b:Building;axis:'w'|'d'}|{kind:'raise';b:Building}|{kind:'new'}|{kind:'save'};
/** Next step for more room: enlarge a store, raise it a floor where it cannot spread, lay out a new one, or save up for the enlargement (`save`: a store can grow here once the logs are in). Null when neither is right. */
export function storeStep(g:Game,team:number):StoreStep|null{
 const base=BUILDINGS.warehouse,stores=mine(g,team).filter(b=>b.type==='warehouse');
 let saving=false;const ready=stores.filter(b=>g.finished(b)&&!b.expansion&&!b.repair&&!b.renovation).sort((a,c)=>storeArea(a)-storeArea(c)||a.id-c.id);
 for(const b of ready)
  for(const axis of (b.w/base.w<=b.d/base.d?['w','d']:['d','w']) as ('w'|'d')[]){
   const size={w:b.w,d:b.d};size[axis]+=base[axis];
   if(size[axis]>base[axis]*maximumPlotAxisMultiple('warehouse')+1e-6||g.placementIssue('warehouse',b.x,b.z,team,size,b.id))continue;
   if(!g.canAfford(team,expansionCost(b,size))){saving=true;continue;}
   return{kind:'enlarge',b,axis};
  }
 if(!saving)for(const b of ready){
  if(raiseBlocked(g,b.id,team)||!floorSafe(g,b))continue;
  if(raiseIssue(g,b.id,team)){saving=true;continue;}
  return{kind:'raise',b};
 }
 if(saving)return{kind:'save'};
 return stores.length<storesAllowed(g,team)?{kind:'new'}:null;
}
/** Start the work on a standing store that a step asks for. True when it was planned. */
export function growStore(g:Game,team:number,s:StoreStep|null):boolean{
 return s?.kind==='enlarge'?planExpansion(g,s.b,s.axis,team):s?.kind==='raise'&&queueRaise(g,s.b.id,undefined,team).accepted;
}
/** Give a standing store more room, outward or upward, if that is the right step. True when work was planned. */
export const enlargeStore=(g:Game,team:number):boolean=>growStore(g,team,storeStep(g,team));
