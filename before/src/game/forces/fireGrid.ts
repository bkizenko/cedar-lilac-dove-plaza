/**
 * F6 grid wildfire (claude/DESIGN-forces-layer.md 5.3), layered on D1's building fire (forces/fire.ts, state.fires, fireVersion 1).
 * D1 owns buildings: ignition by hearth and lightning, burn progress, hit points, ruin and salvage. This file owns what D1 lacks:
 * fire on the ground. An optional saved record (state.forces.fires), checked on a coarse interval, hard caps, seeded hashing.
 * Runs only when BOTH state.forces and state.fires exist (the forces:fireGrid tick returns at once otherwise): default games are untouched.
 *
 * Ground ignition: lightning on a tree in a dry storm, a ripe field (stubble burn), a raid torch (raidArson, raidTorch), and any D1
 * building that has burned past spreadFrom (it lights the cell it stands on). Chance is zero unless the ground is dry and the wind is up.
 * Spread runs on a coarse grid from each burning cell to its eight neighbours, much likelier downwind, over fuel classes (thatch, timber,
 * crop, forest, grass). Water, bare rock, stone, roads, trenches and ploughed fields are breaks. Rain ends it. A burning cell that reaches
 * a standing building hands it to D1's igniteBuilding: the grid never damages a building itself. Burnt trees become stumps; crops are lost.
 * The bucket line (fireFighting.ts) sends idle workers to a burning building; with water in reach it douses the D1 burn.
 * PAR1: every society's buildings and fields are fuel, and its workers fight its fires (bucket line); only the banners are the player's.
 */
import type {Game} from '../sim';
import type {Building,ResourceNode,GameState} from '../types';
import {FORCES} from './rules';
import {weatherFactors} from './weather';
import {windHere} from './wind';
import {wallMaterial} from './buildings';
import {routeSurfaceAt} from '../routeWear';
import {bucketLine,fightFire,callCrew} from '../fireFighting';
import {igniteBuilding,isBurning,burningBuildings,douseBurn,FIRE_RULES} from './fire';

export type GridFireCause='hearth'|'lightning'|'raid'|'field';
export const GRID_FIRE_CAUSES:readonly GridFireCause[]=Object.freeze(['hearth','lightning','raid','field']);
export type GridFire={id:number;/** burning cells (cell = iz*n+ix on the coarse grid) */cells:number[];/** sim time each cell caught, parallel to cells */at:number[];/** spent cells, never burnt twice */done:number[];startedAt:number;cause:GridFireCause;ended?:boolean};
/** bucket: building id -> seconds of bucket-line work done on its burn */
export type GridFireState={version:1;fires:GridFire[];bucket?:Record<string,number>};
const CAUSE_TEXT:Record<GridFireCause,string>={hearth:'a spark from a hearth',lightning:'lightning',raid:'a raider torch',field:'a burning field'};

function unit(seed:number,a:number,b:number){let h=(seed^Math.imul(a+1,0x9e3779b1)^Math.imul(b+7,0x85ebca6b))>>>0;h=Math.imul(h^(h>>>15),0x2c1b3c6d)>>>0;h=Math.imul(h^(h>>>12),0x297a2d39)>>>0;return((h^(h>>>15))>>>0)/4294967296;}

/* ---------------- grid ---------------- */

type Geo=Pick<Game,'world'>;
export const gridSize=(g:Geo)=>Math.ceil(g.world.size/FORCES.fireGrid.cell);
export function cellOf(g:Geo,x:number,z:number):number{const n=gridSize(g),c=FORCES.fireGrid.cell,ix=Math.floor((x+g.world.size/2)/c),iz=Math.floor((z+g.world.size/2)/c);return ix<0||iz<0||ix>=n||iz>=n?-1:iz*n+ix;}
export function cellCentre(g:Geo,cell:number):{x:number;z:number}{const n=gridSize(g),c=FORCES.fireGrid.cell;return{x:-g.world.size/2+((cell%n)+.5)*c,z:-g.world.size/2+(Math.floor(cell/n)+.5)*c};}
function footprintCells(g:Geo,x:number,z:number,w:number,d:number):number[]{
 const n=gridSize(g),c=FORCES.fireGrid.cell,h=g.world.size/2,out:number[]=[];
 const x0=Math.max(0,Math.floor((x-w/2+h)/c)),x1=Math.min(n-1,Math.floor((x+w/2+h)/c)),z0=Math.max(0,Math.floor((z-d/2+h)/c)),z1=Math.min(n-1,Math.floor((z+d/2+h)/c));
 for(let iz=z0;iz<=z1;iz++)for(let ix=x0;ix<=x1;ix++)out.push(iz*n+ix);return out;
}
/** Eight neighbours in the facing convention (atan2(dx,dz)): index k points at angle k*PI/4 from +z. */
const DIRS:ReadonlyArray<readonly [number,number]>=[[0,1],[1,1],[1,0],[1,-1],[0,-1],[-1,-1],[-1,0],[-1,1]];

/* ---------------- pure spread ---------------- */

export type SpreadCtx={n:number;/** wind heading (toward), radians, facing convention */toward:number;strength:number;/** 0..1, see gridDryness */dryness:number;seed:number;/** hash key for this check */key:number;/** fuel 0..1 of a cell (0 = break or empty) */fuel:(cell:number)=>number;/** cell already burning or spent */blocked:(cell:number)=>boolean};
/** Chance one burning cell lights one neighbour in this check. alignment = cos(angle between the neighbour direction and the wind heading). */
export function gridSpreadChance(fuel:number,alignment:number,strength:number,dryness:number):number{
 const R=FORCES.fireGrid,wind=alignment>=0?R.windCrossFloor+(1-R.windCrossFloor)*alignment:R.upwind*(1+alignment),gust=Math.min(R.windCap,R.windBase+Math.max(0,strength));
 return Math.max(0,Math.min(1,R.spreadBase*fuel*(R.dryBase+R.dryGain*Math.max(0,Math.min(1,dryness)))*wind*gust));
}
/**
 * One spread step from `cells` (in order). Returns the newly lit cells, at most `room`. The random draw for a (source, neighbour) pair is keyed
 * by the source's position in `cells` and the neighbour's direction RELATIVE to the wind, so turning the wind 180 degrees on a mirror-symmetric
 * world gives the mirror image of the result.
 */
export function gridSpreadStep(ctx:SpreadCtx,cells:readonly number[],room:number):number[]{
 const out:number[]=[],seen=new Set<number>(),kw=Math.round(ctx.toward/(Math.PI/4));
 for(let i=0;i<cells.length&&out.length<room;i++){
  const c=cells[i],ix=c%ctx.n,iz=Math.floor(c/ctx.n);
  for(let r=0;r<8&&out.length<room;r++){
   const k=(((r+kw)%8)+8)%8,[dx,dz]=DIRS[k],jx=ix+dx,jz=iz+dz;if(jx<0||jz<0||jx>=ctx.n||jz>=ctx.n)continue;
   const nb=jz*ctx.n+jx;if(seen.has(nb)||ctx.blocked(nb))continue;const f=ctx.fuel(nb);if(f<=0)continue;
   let al=Math.cos(k*Math.PI/4-ctx.toward);if(Math.abs(al)<1e-9)al=0;// crosswind must not flip sign on rounding
   const p=gridSpreadChance(f,al,ctx.strength,ctx.dryness);
   if(unit(ctx.seed,ctx.key,i*8+r)<p){seen.add(nb);out.push(nb);}
  }
 }
 return out;
}

/* ---------------- dryness, state ---------------- */

/** 0..1: how ready the ground and fuel are to burn. (1 - ground wet level) scaled by the weather's drying factor. 0 without the layer. */
export function gridDryness(g:Pick<Game,'state'>):number{
 const f=g.state.forces;if(!f)return 0;const dry=weatherFactors(g.state.weather).dry,wet=Number.isFinite(f.wet)?f.wet:0;
 return Math.max(0,Math.min(1,(1-wet)*(.5+.5*dry)));
}
export const activeGridFires=(g:Pick<Game,'state'>):GridFire[]=>(g.state.forces?.fires?.fires||[]).filter(f=>!f.ended);
export const burningGridCells=(g:Pick<Game,'state'>):number=>activeGridFires(g).reduce((n,f)=>n+f.cells.length,0);
/** True when a point lies in a burning cell. */
export function isGridBurning(g:Game,x:number,z:number):boolean{const c=cellOf(g,x,z);return c>=0&&activeGridFires(g).some(f=>f.cells.includes(c));}
function root(g:Game):GridFireState{const f=g.state.forces!;return f.fires??={version:1,fires:[]};}

/* ---------------- what is in a cell ---------------- */

type Cell={fuel:number;hard:boolean;bld:Building[];trees:ResourceNode[]};
export type GridIndex={cells:Map<number,Cell>;fuel:(cell:number)=>number;buildings:(cell:number)=>Building[];trees:(cell:number)=>ResourceNode[]};
const FUEL=FORCES.fireGrid.fuel;
function buildingFuel(b:Building):{fuel:number;hard:boolean}{
 if(b.hp<=0)return{fuel:0,hard:false};
 if(b.type==='trench'||b.type==='moat'||b.type==='canal'||b.type==='aqueduct')return{fuel:0,hard:true};
 if(b.type==='farm')return b.crop&&b.crop.remaining>0?{fuel:FUEL.crop,hard:false}:{fuel:0,hard:true};// ploughed strip is a break
 const m=wallMaterial(b);if(m==='rubbleStone'||m==='dressedStone')return{fuel:0,hard:true};
 return{fuel:m==='wattle'?FUEL.thatch:FUEL.timber,hard:false};
}
/** Index what stands on the grid: buildings, standing trees, stone outcrops. Roads and water are read at lookup. */
export function buildGridIndex(g:Game):GridIndex{
 const cells=new Map<number,Cell>(),at=(c:number)=>{let v=cells.get(c);if(!v){v={fuel:0,hard:false,bld:[],trees:[]};cells.set(c,v);}return v;};
 for(const b of g.state.buildings){
  if(b.type==='bridge'||b.hp<=0)continue;
  const bf=buildingFuel(b),fp=b.type==='farm'&&b.shape?footprintCells(g,b.x,b.z,b.w,b.d):footprintCells(g,b.x,b.z,b.w,b.d);
  for(const c of fp){const v=at(c);v.bld.push(b);if(bf.fuel>v.fuel)v.fuel=bf.fuel;if(bf.hard&&bf.fuel===0)v.hard=true;}
 }
 for(const t of g.state.trees){if(!(t.amount>0))continue;const c=cellOf(g,t.x,t.z);if(c<0)continue;at(c).trees.push(t);}
 for(const s of g.state.stones){if(!(s.amount>0))continue;const c=cellOf(g,s.x,s.z);if(c<0)continue;at(c).hard=true;}
 const cache=new Map<number,number>();
 const fuel=(cell:number):number=>{
  const hit=cache.get(cell);if(hit!==undefined)return hit;
  const p=cellCentre(g,cell);let v=0;
  if(g.height(p.x,p.z)<g.waterAt(p.x,p.z))v=0;
  else{const e=cells.get(cell);let f=e?.fuel||0;
   const nt=e?.trees.length||0;if(nt)f=Math.max(f,FUEL.forest*Math.min(1,nt/FORCES.fireGrid.forestFullTrees));
   let hard=!!e?.hard;
   if(!hard){const r=routeSurfaceAt(g,p.x,p.z);hard=r.paved||r.wear>=FORCES.surface.beatenWear;}
   v=f>0?f:hard?0:FUEL.grass;
   // a stone building does not catch, but a thatched neighbour in the same cell does (fuel already max'ed); a hard break only beats grass
  }
  cache.set(cell,v);return v;
 };
 return{cells,fuel,buildings:c=>cells.get(c)?.bld||[],trees:c=>cells.get(c)?.trees||[]};
}

/* ---------------- ignition ---------------- */

/** Ground fires beyond this distance from every player building are not announced. */
const PLAYER_NEWS_METRES=60;
function trim(fs:GridFireState){while(fs.fires.length>FORCES.fireGrid.maxRecords){const k=fs.fires.findIndex(f=>f.ended);if(k<0)break;fs.fires.splice(k,1);}}
/** Light the cell at (x,z). Needs fuel there, room under the caps, and no fire already on it. Returns the fire or null. No weather test: callers apply their own. */
export function igniteGridAt(g:Game,x:number,z:number,cause:GridFireCause,idx:GridIndex=buildGridIndex(g),quiet=false):GridFire|null{
 if(!gridFireOn(g.state))return null;const R=FORCES.fireGrid,c=cellOf(g,x,z);if(c<0)return null;
 if(burningGridCells(g)>=R.maxCells||idx.fuel(c)<=0)return null;
 const fs=root(g);if(fs.fires.some(f=>f.cells.includes(c)||f.done.includes(c)))return null;
 trim(fs);if(fs.fires.length>=R.maxRecords)return null;
 const fire:GridFire={id:g.id(),cells:[c],at:[g.state.time],done:[],startedAt:g.state.time,cause};fs.fires.push(fire);
 const near=idx.buildings(c).find(b=>b.team===0)??idx.buildings(c)[0],mine=near?near.team===0:g.state.buildings.some(b=>b.team===0&&b.hp>0&&Math.hypot(b.x-x,b.z-z)<=PLAYER_NEWS_METRES);
 if(!quiet&&mine)g.banner(`Fire! ${CAUSE_TEXT[cause][0].toUpperCase()+CAUSE_TEXT[cause].slice(1)} has set ${near?`a ${near.type}`:'the ground'} alight. Smoke is rising.`,5);
 return fire;
}
/** Raid arson hook: a raider torch at a point. Fails on sodden ground. A flammable player building there is lit through D1's igniteBuilding
 *  (the one place buildings burn); otherwise the ground itself is lit. Returns the Burn, the grid fire, or null. */
export function raidArson(g:Game,x:number,z:number){
 const f=g.state.forces;if(!f||!g.state.fires||f.wet>=FORCES.fireGrid.torchWetFrom)return null;
 const c=cellOf(g,x,z),idx=buildGridIndex(g),b=c>=0?idx.buildings(c).find(b=>b.type!=='farm'&&b.hp>0&&g.finished(b)):undefined;
 if(b){const burn=igniteBuilding(g,b,'raid');if(burn)return burn;}
 return igniteGridAt(g,x,z,'raid',idx);
}
/** Hook for war code (sim.lootBuilding): a raiding party sometimes torches what it plunders. Hashed on seed and building; returns at once without fire. */
export function raidTorch(g:Game,b:Building){
 if(!g.state.fires||!g.state.forces)return null;
 return unit(g.state.seed,b.id,77)<FORCES.fireGrid.torchChance?raidArson(g,b.x,b.z):null;
}
function ignitionChecks(g:Game,step:number,idx:GridIndex){
 const R=FORCES.fireGrid,s=g.state,seed=s.seed,dry=gridDryness(g);
 if(burningGridCells(g)>=R.maxCells)return;
 if(dry>=R.ignitionDryFrom){// stubble burn: a ripe field (building ignition from workplaces is D1's)
  for(const b of s.buildings){
   if(b.hp<=0||b.type!=='farm'||!g.finished(b)||!b.crop?.ripened||!(b.crop.remaining>0))continue;
   if(windHere(g,b.x,b.z).strength<R.ignitionWind||unit(seed,step,b.id*3+2)>=R.fieldChance)continue;
   igniteGridAt(g,b.x,b.z,'field',idx);
  }
 }
 const f=s.forces!;
 if(s.weather==='storm'&&1-f.wet>=R.lightningDryFrom&&unit(seed,step,9)<R.lightningChance){
  const trees=s.trees.filter(t=>t.amount>0);
  if(trees.length){const t=trees[Math.floor(unit(seed,step,10)*trees.length)];if(windHere(g,t.x,t.z).strength>=R.lightningWind)igniteGridAt(g,t.x,t.z,'lightning',idx);}
 }
}

/* ---------------- advance ---------------- */

function burnCell(g:Game,idx:GridIndex,cell:number){
 for(const t of idx.trees(cell)){if(t.amount<=0)continue;t.amount=0;t.planted=false;t.regenT=Math.max(t.regenT,FORCES.fireGrid.forestRegrowSeconds);delete t.felledAt;delete t.fellStrokes;}
 for(const b of idx.buildings(cell))if(b.type==='farm'&&b.crop){b.crop.remaining=0;b.crop.ripened=false;}
}
function retire(f:GridFire,i:number){f.done.push(f.cells[i]);f.cells.splice(i,1);f.at.splice(i,1);if(f.done.length>FORCES.fireGrid.maxDone)f.done.splice(0,f.done.length-FORCES.fireGrid.maxDone);}
function end(f:GridFire){while(f.cells.length)retire(f,f.cells.length-1);f.ended=true;}

/** One fire check: rain, the bucket line, damage, burn-out, spread. Public so tests can drive it with an injected step. */
export function advanceGridFires(g:Game,step:number,elapsed:number,idx:GridIndex=buildGridIndex(g)){
 const R=FORCES.fireGrid,s=g.state,fs=s.forces?.fires;if(!fs)return;
 const live=fs.fires.filter(f=>!f.ended);if(!live.length)return;
 // rain ends it
 if(weatherFactors(s.weather).wet>=R.rainEndsWet&&s.forces!.wet>=R.rainEndsGround){
  for(const f of live){end(f);}if(live.length)if(g.state.buildings.some(b=>b.team===0&&b.hp>0))g.banner('Rain puts the fire out.',4);return;
 }
 // a burning cell reaches a standing building: D1 takes it from here (damage and ruin are D1's alone)
 for(const f of live)for(const c of f.cells)for(const b of idx.buildings(c))
  if(b.type!=='farm'&&b.hp>0&&!isBurning(g,b.id))igniteBuilding(g,b,f.cause==='field'?'hearth':f.cause);
 // burn-out
 for(const f of live)for(let i=f.cells.length-1;i>=0;i--)if(s.time-f.at[i]>=R.burnSeconds){burnCell(g,idx,f.cells[i]);retire(f,i);}
 // spread
 const blocked=new Set<number>();for(const f of fs.fires){for(const c of f.cells)blocked.add(c);for(const c of f.done)blocked.add(c);}
 const dry=gridDryness(g),n=gridSize(g);
 for(const f of live){
  if(!f.cells.length){f.ended=true;continue;}
  const room=R.maxCells-burningGridCells(g);if(room<=0)break;
  const p=cellCentre(g,f.cells[0]),w=windHere(g,p.x,p.z);
  const fresh=gridSpreadStep({n,toward:w.toward,strength:w.strength,dryness:dry,seed:s.seed,key:step*131+f.id,fuel:idx.fuel,blocked:c=>blocked.has(c)},f.cells,room);
  for(const c of fresh){f.cells.push(c);f.at.push(s.time);blocked.add(c);}
 }
 for(const f of live)if(!f.cells.length)f.ended=true;
 trim(fs);
}

/** Bucket line (fireFighting.ts) on every building D1 has burning: crew walks to the fire, and after bucketSeconds of work with water in reach the burn is put out. */
function fightBurns(g:Game,idx:GridIndex,elapsed:number){
 if(g.state.fires?.strategy===1)return; // FIRE2: the water chain (fireStrategy.ts) owns fighting building fires
 const fs=g.state.forces!.fires,burns=burningBuildings(g);if(!burns.length){if(fs?.bucket&&Object.keys(fs.bucket).length)fs.bucket={};return;}
 const R=FORCES.fireGrid,state=fs??(g.state.forces!.fires={version:1,fires:[]}),bucket=state.bucket??={};
 const live=new Set<string>();
 for(const burn of burns.sort((a,b)=>a.bid-b.bid)){
  const b=g.state.buildings.find(x=>x.id===burn.bid);if(!b)continue;live.add(String(b.id));
  callCrew(g,b,burn.bid);
  const line=bucketLine(g,b);if(!line.active)continue;
  fightFire(g,b);bucket[b.id]=(bucket[b.id]||0)+elapsed;
  if(bucket[b.id]>=R.fight.bucketSeconds){
   douseBurn(g,burn.id,'saved');delete bucket[b.id];
   const fp=new Set(footprintCells(g,b.x,b.z,b.w,b.d));
   for(const o of activeGridFires(g))for(let i=o.cells.length-1;i>=0;i--)if(fp.has(o.cells[i]))retire(o,i);
   if(b.team===0)g.banner(`The bucket line saved the ${b.type}.`,4);
  }
 }
 for(const k of Object.keys(bucket))if(!live.has(k))delete bucket[k];
 void idx;
}
/** True when grid fire runs: the forces layer and D1's village fire (state.fires) are both on. */
export const gridFireOn=(s:Pick<GameState,'forces'|'fires'>)=>s.forces!==undefined&&s.fires!==undefined;
/** The coarse check: carry D1's burning buildings onto the grid, advance grid fires, fight burning buildings, then look for ignitions. Public for tests. */
export function gridFireCheck(g:Game,step:number,elapsed:number){
 if(!gridFireOn(g.state))return;
 const burns=burningBuildings(g),active=activeGridFires(g).length>0,dry=gridDryness(g)>=FORCES.fireGrid.ignitionDryFrom,storm=g.state.weather==='storm';
 if(!active&&!burns.length&&!dry&&!storm)return;// nothing can start and nothing is burning
 const idx=buildGridIndex(g);
 for(const burn of burns)if(burn.progress>=FIRE_RULES.spreadFrom)igniteGridAt(g,burn.x,burn.z,burn.cause,idx,true);// a burning building lights the ground it stands on
 advanceGridFires(g,step,elapsed,idx);
 fightBurns(g,idx,elapsed);
 ignitionChecks(g,step,idx);
}
const lastStep=new WeakMap<object,number>();
/** forces:fireGrid tick hook: one check every FORCES.fireGrid.checkSeconds of sim time; returns at once without state.forces and state.fires. */
export function forcesFireGridTick(g:Game,dt:number){
 if(!gridFireOn(g.state)||!(dt>0))return;
 const R=FORCES.fireGrid,step=Math.floor(g.state.time/R.checkSeconds),last=lastStep.get(g.state);
 if(last===undefined||step<last){lastStep.set(g.state,step);return;}
 if(step===last)return;
 lastStep.set(g.state,step);gridFireCheck(g,step,Math.min(60,(step-last)*R.checkSeconds));
}

/* ---------------- save ---------------- */

/** Repairs a saved GridFireState: drops malformed records, clamps caps. Returns undefined when nothing valid remains. Never throws. */
export function sanitizeGridFireState(raw:unknown):GridFireState|undefined{
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||!Array.isArray((raw as GridFireState).fires))return undefined;
 const R=FORCES.fireGrid,int=(v:unknown)=>typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<1e8,out:GridFire[]=[];let active=0;
 for(const r of (raw as GridFireState).fires.slice(0,R.maxRecords)){
  if(!r||typeof r!=='object'||!int(r.id)||!Array.isArray(r.cells)||typeof r.startedAt!=='number'||!Number.isFinite(r.startedAt))continue;
  const cells:number[]=[],at:number[]=[];
  for(let i=0;i<r.cells.length&&active<R.maxCells;i++){if(!int(r.cells[i]))continue;const t=Array.isArray(r.at)&&typeof r.at[i]==='number'&&Number.isFinite(r.at[i])?r.at[i]:r.startedAt;cells.push(r.cells[i]);at.push(t);active++;}
  const done=(Array.isArray(r.done)?r.done:[]).filter(int).slice(-R.maxDone) as number[];
  const cause=(GRID_FIRE_CAUSES as readonly string[]).includes(r.cause)?r.cause:'field';
  out.push({id:r.id,cells,at,done,startedAt:r.startedAt,cause,...(r.ended||!cells.length?{ended:true}:{})});
 }
 const bucket:Record<string,number>={},rb=(raw as GridFireState).bucket;if(rb&&typeof rb==='object')for(const [k,v] of Object.entries(rb).slice(0,64))if(typeof v==='number'&&Number.isFinite(v)&&v>=0)bucket[k]=v;
 return{version:1,fires:out,...(Object.keys(bucket).length?{bucket}:{})};
}
