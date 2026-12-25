/** Storage caps for the four raw stockpiles (logs, stone, copper, iron). Goods are never destroyed: a full
 * village simply stops starting new hauls (the material stays at its source) and loads already in hand are
 * delivered, so the pile can overshoot by at most what the carriers hold. Food keeps its own rules (stockCap). */
import type {Game} from './sim';
import {storeArea,hallRoom} from './storeRoom';
import {stepBuildingFamily} from './buildingQueries';
export type CappedResource='wood'|'stone'|'copper'|'iron';
export const CAPPED_RESOURCES:readonly CappedResource[]=['wood','stone','copper','iron'];
export const RESOURCE_CAP_RULES={
 base:{wood:400,stone:300,copper:120,iron:120},
 warehouse:{wood:800,stone:600,copper:300,iron:300},
 townhall:{wood:150,stone:100,copper:40,iron:40},
 home:{wood:20,stone:6,copper:0,iron:0},
 forge:{wood:0,stone:0,copper:60,iron:60},
 /** Seconds a worker waits before re-trying a source it left because the stores were full. */
 retrySeconds:45,
} as const;
export function isCappedResource(k:unknown):k is CappedResource{return k==='wood'||k==='stone'||k==='copper'||k==='iron';}
/** Capacity for one raw resource across all finished storage of the team. */
export function resourceCap(g:Game,team:number,kind:CappedResource):number{
 const R=RESOURCE_CAP_RULES;let cap:number=R.base[kind];
 for(const b of stepBuildingFamily(g,'storage')){
  if(b.team!==team||b.hp<=0||!g.finished(b))continue;
  if(b.type==='warehouse')cap+=Math.floor(R.warehouse[kind]*storeArea(b));
  else if(b.type==='dock'&&g.state.naval?.ports.some(p=>p.dockId===b.id&&p.works.warehouse))cap+=Math.floor(R.warehouse[kind]*.6);
  else if(b.type==='townhall')cap+=Math.floor(R.townhall[kind]*hallRoom(b));
  else if(b.type==='hut'||b.type==='house')cap+=R.home[kind];
  else if(b.type==='forge')cap+=R.forge[kind];
 }
 return cap;
}
export function resourceCaps(g:Game,team=0):Record<CappedResource,number>{
 return{wood:resourceCap(g,team,'wood'),stone:resourceCap(g,team,'stone'),copper:resourceCap(g,team,'copper'),iron:resourceCap(g,team,'iron')};
}
/** Enough is enough. People gather against what they can see coming: roofs, fuel and tools for everyone and the works in hand, with a good margin for a bad year,
 * not until the last shed is full (one village once held 37,000 logs). Orders given by the player are never stopped by this. */
export function plentyOf(g:Game,team:number,kind:'wood'|'stone'):boolean{
 const have=Number(g.tribe(team)[kind])||0;if(have<300)return false;let open=0;for(const b of g.state.buildings)if(b.team===team&&b.hp>0&&b.plannedCost)open+=b.plannedCost[kind]||0;
 const age=g.tribe(team).age||0,each=(kind==='wood'?40:25)*(1+.35*age);/* a hamlet stocks up a head at a time; a city of a thousand does not need a thousand hamlets' woodpiles */const n=g.popNow(team);return have>=300+each*Math.min(n,60)+each*.15*Math.max(0,n-60)+open*2;
}
/** True when the stockpile has no room for another haul of this kind. */
export function resourceFull(g:Game,team:number,kind:CappedResource):boolean{
 const amount=Math.floor(Number(g.tribe(team)[kind])||0);
 // All physical storage adds non-negative capacity. Most gatherers in a
 // resource-poor village can answer without touching a single building.
 return amount>=RESOURCE_CAP_RULES.base[kind]&&amount>=resourceCap(g,team,kind);
}
