import type {Game} from './sim';
import type {BldType,Building} from './types';
import {BUILDINGS} from './constants';
import {grainExpansionPracticeIssue} from './plotExpansion';
import {storeRoomWanted,enlargeStore} from './storePlanning';
import {LODGING_BEDS,lodgings} from './tallBuildings';
import {useFloor} from './townDensity';
import {plotArea} from './plots';
import {growKinds,growOption,orderGrowth,type GrowKind} from './biggerTaller';
import {productionSlots} from './production';
import {floorSafe} from './forces/buildings';
import {reserveSeconds} from './settlement';
import {closestHall} from './realm/hallGeometry';
import {workerAuto} from './settlements/localPolicy';
/** A workplace whose places are always taken is worth making bigger. How full each has been lately, 0..1, over about two minutes. */
const full=new WeakMap<Building,{at:number;load:number}>();
export const GROW_WHEN=Object.freeze({load:.8,sampleSeconds:5,memory:120,keepWood:60,keepStone:20,food:600,/** metres to the hall past which a floor beats a wing */longWalk:70,wallPieces:12});
const looked=new WeakMap<Game['state'],number>();
export function watchWorkplaces(g:Game){
 const last=looked.get(g.state);if(last!==undefined&&g.state.time-last<GROW_WHEN.sampleSeconds&&g.state.time>=last)return;looked.set(g.state,g.state.time);
 const busy=new Map<number,number>();for(const p of g.state.production?.projects??[])if(p.phase!=='complete'&&p.phase!=='lost')busy.set(p.workplace,(busy.get(p.workplace)??0)+1);
 for(const b of g.state.buildings){if(b.hp<=0||!g.finished(b))continue;const slots=productionSlots(b);if(slots<=0)continue;
  const w=full.get(b)??{at:g.state.time,load:0},dt=g.state.time-w.at;if(dt<GROW_WHEN.sampleSeconds&&dt>=0&&full.has(b))continue;
  const now=Math.min(1,(busy.get(b.id)??0)/slots),k=1-Math.exp(-Math.max(0,dt)/GROW_WHEN.memory);full.set(b,{at:g.state.time,load:w.load+(now-w.load)*k});}
}
export const workplaceLoad=(b:Building)=>full.get(b)?.load??0;
/** Out or up? Up where ground is short: behind a wall, or far from the hall. Otherwise out, and up when no side is free. */
export function growBusyWorkplace(g:Game,team:number):boolean{
 const t=g.tribe(team);if(!t?.alive||reserveSeconds(g,team)<GROW_WHEN.food)return false;
 const own=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&g.finished(b));
 // every town looks after its own workshops: its own hall, its own wall, one such work at a time in each
 const halls=own.filter(b=>b.type==='townhall'),townOf=(b:Building)=>closestHall(halls,b)?.id??-1,atWork=new Set<number>(),pieces=new Map<number,number>();
 for(const b of own){if(b.growWish||b.expansion||b.renovation||b.frameJob)atWork.add(townOf(b));if(b.type==='palisade'||b.type==='stonewall')pieces.set(townOf(b),(pieces.get(townOf(b))??0)+1);}
 for(const b of own.filter(b=>workplaceLoad(b)>=GROW_WHEN.load&&growKinds(g,b).length>0).sort((a,c)=>workplaceLoad(c)-workplaceLoad(a)||a.id-c.id)){
  const town=townOf(b),home=halls.find(h=>h.id===town)??g.campOf(team),walled=(pieces.get(town)??0)>=GROW_WHEN.wallPieces;
  if(atWork.has(town)||team===0&&!workerAuto(g,town<0?undefined:town))continue;
  // beds to spare: the family upstairs finds another home and the room is a workroom again, before anything is built
  if(lodgings(b)&&g.popCap(team)-g.popNow(team)>=LODGING_BEDS+2&&useFloor(g,b.id,false,team).accepted)return true;
  const up:GrowKind[]=['taller','wider','deeper'],out:GrowKind[]=['wider','deeper','taller'];
  for(const kind of walled||Math.hypot(b.x-home.x,b.z-home.z)>GROW_WHEN.longWalk?up:out){
   const o=growOption(g,b,kind,team);if(o.why!==null||kind==='taller'&&!floorSafe(g,b)||t.wood<o.cost.wood+GROW_WHEN.keepWood||t.stone<o.cost.stone+GROW_WHEN.keepStone)continue;
   if(orderGrowth(g,b.id,kind,team).accepted){if(team===0)g.banner(`Auto work makes the busy ${BUILDINGS[b.type].name.toLowerCase()} ${kind}`,4);return true;}
  }
 }
 return false;
}
/** Shared walls, furnaces and stores: expand existing busy facilities rather
 * than scatter identical tiny buildings around a settlement. */
export function planFacilityScale(g:Game,team:number){
 const t=g.tribe(team),n=g.popNow(team),lots=t.foodLots??{},stock=t.items??{};
 if(storeRoomWanted(g,team)&&enlargeStore(g,team))return true; // any size of village: a bigger store before a second one
 if(growBusyWorkplace(g,team))return true;
 if(n<20||g.state.buildings.some(b=>b.team===team&&b.hp>0&&b.expansion))return false;
 const own=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&g.finished(b));
 const requests: BldType[]=[];
 if((stock.flour??0)>Math.max(40,n*.75))requests.push('oven');
 if((lots.grain??0)>Math.max(120,n*3))requests.push('grindingStone');
 if((stock.grainSheaves??0)>Math.max(120,n*3))requests.push('threshingFloor');
 for(const type of requests)for(const b of own.filter(b=>b.type===type&&!grainExpansionPracticeIssue(g,b)).sort((a,c)=>plotArea(a)-plotArea(c))){
  for(const axis of (b.w/BUILDINGS[type].w<=b.d/BUILDINGS[type].d?['w','d']:['d','w']) as ('w'|'d')[]){
   const kind=axis==='w'?'wider':'deeper',o=growOption(g,b,kind,team);
   if(o.why===null&&g.canAfford(team,o.cost)&&orderGrowth(g,b.id,kind,team).accepted)return true;
  }
 }
 return false;
}
