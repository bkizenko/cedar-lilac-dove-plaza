/** ELEC1 power as a flow. Pure functions of the state (no saved grid state: the grid is recomputed from buildings and held goods, cached by that key).
 * Supply: each finished power station that has a dynamo held (one dynamo per station) yields the better of a river wheel (the kW a watermill would read
 * at that spot, capped) and a steam engine (steamKw while a steam engine is held and coal is burning, 1 coal per steamCoalSeconds while the grid draws).
 * Demand: machine shops, telegraph offices and arc lamp posts within gridMetres of a station, each one line strung from wire held in store (kept).
 * share = supply / demand (at most 1): a brownout slows machines in step, dims lamps and the telegraph below a half share. Same rules for every society. */
import type {Game} from '../sim';
import type {Building} from '../types';
import {ELECTRIC_RULES as R} from './electric';
import {efficientDynamos} from './ladderF';
import {millPowerKw,MILL_RULES} from '../millPower';
import {watermillSite} from '../waterWorks';

export type StationMode='water'|'steam'|'none';
export type Grid={stations:{id:number;kw:number;mode:StationMode;fitted:boolean}[];supply:number;demand:number;share:number;
 wired:Set<number>;lamps:{x:number;z:number}[];offices:number;lit:{x:number;z:number}[];lines:number;linesNeeded:number};
const POSTS=['watchtower','gate','keep','barracks','townhall','market','temple'] as const;
const EMPTY=():Grid=>({stations:[],supply:0,demand:0,share:1,wired:new Set(),lamps:[],offices:0,lit:[],lines:0,linesNeeded:0});
const held=(g:Game,team:number,k:string)=>((g.tribe(team)?.items??{}) as Record<string,number|undefined>)[k]||0;
const hydro=new WeakMap<Game,Map<number,{key:string;kw:number}>>();
/** kW a river wheel at this power station would give (0 when no river reaches it). Cached per building by weather and water level. */
function hydroKw(g:Game,b:Pick<Building,'id'|'x'|'z'>):number{
 let m=hydro.get(g);if(!m){m=new Map();hydro.set(g,m);}
 const key=`${g.state.weather}:${g.world.waterY}:${b.x}:${b.z}`,hit=m.get(b.id);if(hit&&hit.key===key)return hit.kw;
 let kw=0;if(watermillSite(g,b.x,b.z).wheel)kw=Math.min(R.waterKwCap,millPowerKw(g,{type:'watermill',x:b.x,z:b.z}));
 if(kw<MILL_RULES.minKw)kw=0;kw=+kw.toFixed(3);m.set(b.id,{key,kw});return kw;
}
const cache=new WeakMap<Game,Map<number,{key:string;grid:Grid}>>();
export function gridOf(g:Game,team:number):Grid{
 if(g.state.ladderF!==1)return EMPTY();
 const mine=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&g.finished(b)&&(b.type==='powerStation'||b.type==='machineShop'||b.type==='telegraphOffice'||(POSTS as readonly string[]).includes(b.type)));
 const stationsAll=mine.filter(b=>b.type==='powerStation').sort((a,b)=>a.id-b.id);
 if(!stationsAll.length)return EMPTY();
 const dyn=Math.floor(held(g,team,'dynamo')),eng=held(g,team,'steamEngine'),coal=held(g,team,'coal'),wire=Math.floor(held(g,team,'copperWire')/R.wirePerLine),lampsHeld=Math.floor(held(g,team,'arcLamp')),tele=held(g,team,'telegraphSet');
 const key=`${g.state.time}|${g.state.buildings.length}|${dyn},${eng>=1?1:0},${coal>=1?1:0},${wire},${lampsHeld},${tele>=1?1:0}|${g.state.weather}|${efficientDynamos(g,team)?1:0}`;
 let m=cache.get(g);if(!m){m=new Map();cache.set(g,m);}const hit=m.get(team);if(hit&&hit.key===key)return hit.grid;
 const econ=efficientDynamos(g,team)?R.dynamoEcon:1,steamOk=eng>=1&&coal>=1;
 const stations=stationsAll.map((b,i)=>{const fitted=i<dyn,w=fitted?hydroKw(g,b):0,s=fitted&&steamOk?R.steamKw:0;
  return{id:b.id,kw:+(Math.max(w,s)*econ).toFixed(3),mode:(w>=s&&w>0?'water':s>0?'steam':'none') as StationMode,fitted};});
 const supply=stations.reduce((n,s)=>n+s.kw,0);
 const near=(b:{x:number;z:number})=>stationsAll.some(s=>Math.hypot(s.x-b.x,s.z-b.z)<=R.gridMetres);
 const consumers=mine.filter(b=>(b.type==='machineShop'||b.type==='telegraphOffice')&&near(b)).sort((a,b)=>(a.type===b.type?0:a.type==='machineShop'?-1:1)||a.id-b.id);
 const posts=mine.filter(b=>(POSTS as readonly string[]).includes(b.type)&&near(b)).sort((a,b)=>POSTS.indexOf(a.type as typeof POSTS[number])-POSTS.indexOf(b.type as typeof POSTS[number])||a.id-b.id);
 let lines=wire,demand=0,offices=0;const wired=new Set<number>(),lamps:{x:number;z:number}[]=[];
 for(const b of consumers){if(lines<1)break;lines--;wired.add(b.id);demand+=b.type==='machineShop'?R.draw.machineShop:R.draw.telegraphOffice;if(b.type==='telegraphOffice'&&tele>=1)offices++;}
 for(const b of posts){if(lines<1||lamps.length>=lampsHeld)break;lines--;lamps.push({x:b.x,z:b.z});demand+=R.draw.lamp;}
 const share=demand<=0?1:Math.min(1,supply/demand);
 const lit=share>=R.lampShare?[...lamps,...stationsAll.filter(s=>s.type==='powerStation').map(s=>({x:s.x,z:s.z})),...consumers.filter(c=>wired.has(c.id)).map(c=>({x:c.x,z:c.z}))]:[];
 const grid:Grid={stations,supply:+supply.toFixed(3),demand:+demand.toFixed(3),share,wired,lamps,offices,lit,lines:wire,linesNeeded:consumers.length+Math.min(posts.length,lampsHeld)};
 m.set(team,{key,grid});return grid;
}
/** Multiplier on work at this building from the grid: 1 for everything but a machine shop; 0 with no line or too little current. */
export function gridWorkRate(g:Game,b?:Pick<Building,'id'|'type'|'team'>|null):number{
 if(!b||b.type!=='machineShop'||g.state.ladderF!==1)return 1;
 const grid=gridOf(g,b.team);if(!grid.wired.has(b.id)||grid.share<R.machineMinShare)return 0;return grid.share;
}
export function gridIssue(g:Game,b:Pick<Building,'id'|'type'|'team'|'x'|'z'>):string|null{
 if(b.type!=='machineShop'||g.state.ladderF!==1)return null;
 const grid=gridOf(g,b.team);
 if(!grid.stations.length)return 'The machine shop needs a power station';
 if(!grid.wired.has(b.id))return grid.lines<1?`No wire in store to string a line (hold ${R.wirePerLine} copper wire per line)`:'No wire reaches this machine shop from a power station';
 if(grid.share<R.machineMinShare)return 'The grid has too little current: fit a dynamo and feed the engine or a river wheel';
 return null;
}
/** True when this spot is within the glow of a lit arc lamp, powered shop or station right now (the lamp share of the draw must be met). */
export function electricLit(g:Game,x:number,z:number,team:number):boolean{
 const grid=gridOf(g,team);if(!grid.lit.length)return false;
 const r=R.lampRadius;for(const s of grid.lit)if(Math.hypot(s.x-x,s.z-z)<=r)return true;return false;
}
/** Extra trade capacity from powered telegraph offices (each needs a telegraph set held and at least half the draw met). */
export function telegraphCapacityBonus(g:Game,team:number):number{
 if(g.state.ladderF!==1)return 0;const grid=gridOf(g,team);
 return grid.share>=R.lampShare?Math.min(R.telegraphCap,grid.offices)*R.telegraphCapacity:0;
}
/** Steam stations burn coal while the grid draws (stateless period check on the step's time). Every society with a station pays the same. */
export function tickPower(g:Game,dt:number){
 if(g.state.ladderF!==1||!(dt>0))return;
 const P=R.steamCoalSeconds,t=g.state.time;if(Math.floor(t/P)===Math.floor((t-dt)/P))return;
 const teams=new Set<number>();for(const b of g.state.buildings)if(b.type==='powerStation'&&b.hp>0)teams.add(b.team);
 for(const team of [...teams].sort((a,b)=>a-b)){
  const grid=gridOf(g,team);if(grid.demand<=0)continue;
  const burners=grid.stations.filter(s=>s.mode==='steam').length;if(!burners)continue;
  const items=g.tribe(team).items as Record<string,number>;items.coal=Math.max(0,(items.coal||0)-burners);
 }
}
const KW=(n:number)=>n.toFixed(1)+' kW';
/** One line for a building's info panel (empty unless it is part of the grid). */
export function gridSummary(g:Game,b:Pick<Building,'id'|'type'|'team'>):string{
 if(b.type!=='powerStation'&&b.type!=='machineShop'&&b.type!=='telegraphOffice')return '';
 const grid=gridOf(g,b.team),pct=Math.round(grid.share*100);
 if(b.type==='powerStation'){const s=grid.stations.find(x=>x.id===b.id);
  if(!s)return ' · no power';
  if(!s.fitted)return ' · needs a dynamo in store';
  return s.mode==='none'?' · no current: no river wheel here and no steam engine and coal held':` · ${KW(s.kw)} from ${s.mode==='water'?'the river wheel':'steam'} · grid ${KW(grid.supply)} for ${KW(grid.demand)} drawn (${pct}%)`;}
 if(!grid.wired.has(b.id))return grid.stations.length?' · not wired (no wire in store, or out of reach of a station)':' · no power station';
 return ` · wired · grid at ${pct}%${grid.share<R.lampShare?' (brownout)':''}`;
}
