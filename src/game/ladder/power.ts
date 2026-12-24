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
import {FUTURE_KW} from '../eras/ages';
import {BUILDINGS} from '../constants';

export type StationMode='water'|'steam'|'oil'|'atom'|'sun'|'wind'|'none';
export type Grid={stations:{id:number;kw:number;mode:StationMode;fitted:boolean}[];supply:number;demand:number;share:number;
 wired:Set<number>;lamps:{x:number;z:number}[];offices:number;lit:{x:number;z:number}[];lines:number;linesNeeded:number;/** buildings running on an engine set of their own */own:Set<number>;/** kW drawn from batteries now */stored:number};
const POSTS=['watchtower','gate','keep','barracks','townhall','market','temple'] as const;
/** What the ages after steam add to a people's current (eras/grid.ts): more sources, wires that reach farther, more to feed, engines of one's own. */
export type MoreGrid={/** every place a wire can start from, stations included */hubs:{x:number;z:number}[];/** wire strung between hubs */hubLines:number;sources:{id:number;kw:number;mode:StationMode}[];
 draw:(type:string)=>number;/** surplus kept from earlier, given back when the draw is higher */store:(short:number)=>number;/** which of the buildings left dark run on an engine set of their own */own:(dark:Building[])=>Set<number>;/** a station with an engine but no coal may burn motor fuel */oil:boolean;key:string};
let more:((g:Game,team:number,stations:Building[])=>MoreGrid)|null=null;
export const registerMoreGrid=(fn:typeof more)=>{more=fn;};
const EMPTY=():Grid=>({stations:[],supply:0,demand:0,share:1,wired:new Set(),lamps:[],offices:0,lit:[],lines:0,linesNeeded:0,own:new Set(),stored:0});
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
const RANK=(t:string)=>t==='machineShop'?0:t==='telegraphOffice'?1:2;
export function gridOf(g:Game,team:number):Grid{
 if(g.state.ladderF!==1)return EMPTY();
 const dyn=Math.floor(held(g,team,'dynamo')),eng=held(g,team,'steamEngine'),coal=held(g,team,'coal'),wire=Math.floor(held(g,team,'copperWire')/R.wirePerLine),lampsHeld=Math.floor(held(g,team,'arcLamp')),tele=held(g,team,'telegraphSet'),wide=g.state.ladderG===1&&more;
 // asked many times a tick: answered from the last count while the clock, the buildings and the stores that matter stand still
 const key=`${g.state.time}|${g.state.buildings.length}|${dyn},${eng>=1?1:0},${coal>=1?1:0},${wire},${lampsHeld},${tele>=1?1:0}|${g.state.weather}|${efficientDynamos(g,team)?1:0}${wide?`|${held(g,team,'motorFuel')>=1?1:0},${Math.floor(held(g,team,'engineSet'))},${Math.floor(held(g,team,'solarPanel'))},${Math.floor(held(g,team,'battery'))}`:''}`;
 let m=cache.get(g);if(!m){m=new Map();cache.set(g,m);}const hit=m.get(team);if(hit&&hit.key===key)return hit.grid;
 const keep=(grid:Grid)=>{m!.set(team,{key,grid});return grid;};
 const own=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&g.finished(b)),stationsAll=own.filter(b=>b.type==='powerStation').sort((a,b)=>a.id-b.id),plus=wide?wide(g,team,stationsAll):null;
 if(!stationsAll.length&&!plus?.sources.length&&!plus?.own)return keep(EMPTY());
 const econ=efficientDynamos(g,team)?R.dynamoEcon:1,steamOk=eng>=1&&coal>=1,oilOk=!!plus?.oil&&eng>=1&&!steamOk;
 const stations:Grid['stations']=stationsAll.map((b,i)=>{const fitted=i<dyn,w=fitted?hydroKw(g,b):0,s=fitted&&(steamOk||oilOk)?R.steamKw:0;
  return{id:b.id,kw:+(Math.max(w,s)*econ).toFixed(3),mode:(w>=s&&w>0?'water':s>0?(steamOk?'steam':'oil'):'none') as StationMode,fitted};});
 for(const s of plus?.sources??[])stations.push({...s,fitted:true});
 const supply=stations.reduce((n,s)=>n+s.kw,0),hubs=plus?.hubs??stationsAll,draw=(t:string)=>t==='machineShop'?R.draw.machineShop:t==='telegraphOffice'?R.draw.telegraphOffice:plus?.draw(t)??0;
 const near=(b:{x:number;z:number})=>hubs.some(s=>Math.hypot(s.x-b.x,s.z-b.z)<=R.gridMetres);
 const eaters=own.filter(b=>draw(b.type)>0),consumers=eaters.filter(near).sort((a,b)=>RANK(a.type)-RANK(b.type)||a.id-b.id);
 const posts=own.filter(b=>(POSTS as readonly string[]).includes(b.type)&&near(b)).sort((a,b)=>POSTS.indexOf(a.type as typeof POSTS[number])-POSTS.indexOf(b.type as typeof POSTS[number])||a.id-b.id);
 let lines=Math.max(0,wire-(plus?.hubLines??0)),demand=0,offices=0;const wired=new Set<number>(),lamps:{x:number;z:number}[]=[];
 for(const b of consumers){if(lines<1)break;lines--;wired.add(b.id);demand+=draw(b.type);if(b.type==='telegraphOffice'&&tele>=1)offices++;}
 for(const b of posts){if(lines<1||lamps.length>=lampsHeld)break;lines--;lamps.push({x:b.x,z:b.z});demand+=R.draw.lamp;}
 const stored=plus&&demand>supply?plus.store(demand-supply):0,share=demand<=0?1:Math.min(1,(supply+stored)/demand);
 const lit=share>=R.lampShare&&(supply>0||!plus)?[...lamps,...stationsAll.map(s=>({x:s.x,z:s.z})),...consumers.filter(c=>wired.has(c.id)).map(c=>({x:c.x,z:c.z}))]:[];
 const alone=plus?.own(eaters.filter(b=>!wired.has(b.id)||share<OWN_BELOW))??new Set<number>();
 return keep({stations,supply:+supply.toFixed(3),demand:+demand.toFixed(3),share,wired,lamps,offices,lit,lines:wire,linesNeeded:consumers.length+Math.min(posts.length,lampsHeld)+(plus?.hubLines??0),own:alone,stored:+stored.toFixed(3)});
}
/** A people starts its own engines where the grid gives less than this share. */
export const OWN_BELOW=.6;
/** Whether a building runs on current at all. */
export const onCurrent=(g:Game,type:string)=>g.state.ladderF===1&&(type==='machineShop'||g.state.ladderG===1&&(FUTURE_KW[type]??0)>0);
/** Current reaching this building, as a share of what it needs (1 for whatever needs none). */
export function powerAt(g:Game,b:Pick<Building,'id'|'type'|'team'>):number{
 if(!onCurrent(g,b.type))return 1;const grid=gridOf(g,b.team);if(grid.own.has(b.id))return 1;return grid.wired.has(b.id)&&grid.share>=R.machineMinShare?grid.share:0;
}
/** Multiplier on work at this building from the grid: 1 for whatever needs no current; 0 with no line or too little current. */
export function gridWorkRate(g:Game,b?:Pick<Building,'id'|'type'|'team'>|null):number{return b?powerAt(g,b):1;}
export function gridIssue(g:Game,b:Pick<Building,'id'|'type'|'team'|'x'|'z'>):string|null{
 if(!onCurrent(g,b.type)||powerAt(g,b)>0)return null;
 const grid=gridOf(g,b.team),name=BUILDINGS[b.type].name.toLowerCase();
 if(!grid.stations.length)return `The ${name} needs a power station`;
 if(!grid.wired.has(b.id))return grid.lines<=grid.linesNeeded-1?`No wire in store to string a line (hold ${R.wirePerLine} copper wire per line)`:`No wire reaches this ${name} from a power station`;
 return 'The grid has too little current: fit a dynamo and feed the engine or a river wheel';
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
  const burners=grid.stations.filter(s=>s.mode==='steam').length,oil=grid.stations.filter(s=>s.mode==='oil').length;if(!burners&&!oil)continue;
  const items=g.tribe(team).items as Record<string,number>;if(burners)items.coal=Math.max(0,(items.coal||0)-burners);if(oil)items.motorFuel=Math.max(0,(items.motorFuel||0)-oil*.5);
  if(g.state.future)g.state.future.burnt+=burners+oil;
 }
}
const KW=(n:number)=>n.toFixed(1)+' kW';
const FROM:Record<StationMode,string>={water:'the river wheel',steam:'steam',oil:'motor fuel',atom:'uranium',sun:'daylight',wind:'wind',none:'nothing'};
/** One line for a building's info panel (empty unless it is part of the grid). */
export function gridSummary(g:Game,b:Pick<Building,'id'|'type'|'team'>):string{
 const source=['powerStation','reactor','windFarm','solarField'].includes(b.type);if(!source&&!onCurrent(g,b.type)&&b.type!=='telegraphOffice')return '';
 const grid=gridOf(g,b.team),pct=Math.round(grid.share*100);
 if(source){const s=grid.stations.find(x=>x.id===b.id);
  if(!s)return b.type==='solarField'?' · no solar panels in store to stand here':b.type==='reactor'?' · cold: needs fuel rods and tending':b.type==='windFarm'?' · still air, no current':' · no power';
  if(!s.fitted)return ' · needs a dynamo in store';
  return s.mode==='none'?' · no current: no river wheel here and no steam engine and coal held':` · ${KW(s.kw)} from ${FROM[s.mode]} · grid ${KW(grid.supply)} for ${KW(grid.demand)} drawn (${pct}%)${grid.stored?` · ${KW(grid.stored)} from batteries`:''}`;}
 if(grid.own.has(b.id))return ' · running on its own engine set';
 if(!grid.wired.has(b.id))return grid.stations.length?' · not wired (no wire in store, or out of reach of a station)':' · no power station';
 return ` · wired · grid at ${pct}%${grid.share<R.lampShare?' (brownout)':''}`;
}
