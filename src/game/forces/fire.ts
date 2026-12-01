/**
 * F6 fire (claude/DESIGN-forces-layer.md 5.3). The one new event system of the forces layer, in the style of seaStorms.ts:
 * an optional saved record (state.forces.fires), checked on a coarse interval, hard caps, seeded hashing.
 * Runs only when state.forces exists (the forces:fire tick returns at once without it); default games never touch this file's state.
 *
 * Ignition always has a named cause: an untended fire workplace (hearth, kiln), lightning in a storm on dry ground, a ripe field
 * (stubble burn) or a raid torch (raidArson). Chance is zero unless the ground is dry and the wind is up. Stone and tile do not catch.
 * Spread runs on a coarse grid from each burning cell to its eight neighbours, much likelier downwind. Water, bare rock, stone, roads,
 * trenches and ploughed fields are breaks. Rain ends a fire. A burning building loses hit points over about 80 s unless a bucket line
 * (fireFighting.ts) is working; at zero it becomes a ruin through F3's collapseStructure. Burnt trees become stumps; burnt crops are lost.
 * Fire only starts on and burns buildings of the player's own team (team 0): rival settlements are gated off until the rules are tuned.
 */
import type {Game} from '../sim';
import type {Building,ResourceNode,GameState} from '../types';
import {FORCES} from './rules';
import {weatherFactors} from './weather';
import {windHere} from './wind';
import {wallMaterial,collapseStructure} from './buildings';
import {routeSurfaceAt} from '../routeWear';
import {bucketLine,fightFire} from '../fireFighting';

export type FireCause='hearth'|'kiln'|'lightning'|'raid'|'field';
export const FIRE_CAUSES:readonly FireCause[]=Object.freeze(['hearth','kiln','lightning','raid','field']);
export type Fire={id:number;/** burning cells (cell = iz*n+ix on the coarse grid) */cells:number[];/** sim time each cell caught, parallel to cells */at:number[];/** spent cells, never burnt twice */done:number[];startedAt:number;cause:FireCause;/** building id -> seconds of bucket-line work */fought?:Record<string,number>;ended?:boolean};
export type FireState={version:1;fires:Fire[]};
const CAUSE_TEXT:Record<FireCause,string>={hearth:'an untended hearth',kiln:'an untended kiln or forge',lightning:'lightning',raid:'a raider torch',field:'a burning field'};
const WORKPLACE:Record<string,'hearth'|'kiln'>={kiln:'kiln',forge:'kiln',potter:'kiln',hearth:'hearth',oven:'hearth',smokehouse:'hearth'};

function unit(seed:number,a:number,b:number){let h=(seed^Math.imul(a+1,0x9e3779b1)^Math.imul(b+7,0x85ebca6b))>>>0;h=Math.imul(h^(h>>>15),0x2c1b3c6d)>>>0;h=Math.imul(h^(h>>>12),0x297a2d39)>>>0;return((h^(h>>>15))>>>0)/4294967296;}

/* ---------------- grid ---------------- */

type Geo=Pick<Game,'world'>;
export const gridSize=(g:Geo)=>Math.ceil(g.world.size/FORCES.fire.cell);
export function cellOf(g:Geo,x:number,z:number):number{const n=gridSize(g),c=FORCES.fire.cell,ix=Math.floor((x+g.world.size/2)/c),iz=Math.floor((z+g.world.size/2)/c);return ix<0||iz<0||ix>=n||iz>=n?-1:iz*n+ix;}
export function cellCentre(g:Geo,cell:number):{x:number;z:number}{const n=gridSize(g),c=FORCES.fire.cell;return{x:-g.world.size/2+((cell%n)+.5)*c,z:-g.world.size/2+(Math.floor(cell/n)+.5)*c};}
function footprintCells(g:Geo,x:number,z:number,w:number,d:number):number[]{
 const n=gridSize(g),c=FORCES.fire.cell,h=g.world.size/2,out:number[]=[];
 const x0=Math.max(0,Math.floor((x-w/2+h)/c)),x1=Math.min(n-1,Math.floor((x+w/2+h)/c)),z0=Math.max(0,Math.floor((z-d/2+h)/c)),z1=Math.min(n-1,Math.floor((z+d/2+h)/c));
 for(let iz=z0;iz<=z1;iz++)for(let ix=x0;ix<=x1;ix++)out.push(iz*n+ix);return out;
}
/** Eight neighbours in the facing convention (atan2(dx,dz)): index k points at angle k*PI/4 from +z. */
const DIRS:ReadonlyArray<readonly [number,number]>=[[0,1],[1,1],[1,0],[1,-1],[0,-1],[-1,-1],[-1,0],[-1,1]];

/* ---------------- pure spread ---------------- */

export type SpreadCtx={n:number;/** wind heading (toward), radians, facing convention */toward:number;strength:number;/** 0..1, see fireDryness */dryness:number;seed:number;/** hash key for this check */key:number;/** fuel 0..1 of a cell (0 = break or empty) */fuel:(cell:number)=>number;/** cell already burning or spent */blocked:(cell:number)=>boolean};
/** Chance one burning cell lights one neighbour in this check. alignment = cos(angle between the neighbour direction and the wind heading). */
export function spreadChance(fuel:number,alignment:number,strength:number,dryness:number):number{
 const R=FORCES.fire,wind=alignment>=0?R.windCrossFloor+(1-R.windCrossFloor)*alignment:R.upwind*(1+alignment),gust=Math.min(R.windCap,R.windBase+Math.max(0,strength));
 return Math.max(0,Math.min(1,R.spreadBase*fuel*(R.dryBase+R.dryGain*Math.max(0,Math.min(1,dryness)))*wind*gust));
}
/**
 * One spread step from `cells` (in order). Returns the newly lit cells, at most `room`. The random draw for a (source, neighbour) pair is keyed
 * by the source's position in `cells` and the neighbour's direction RELATIVE to the wind, so turning the wind 180 degrees on a mirror-symmetric
 * world gives the mirror image of the result.
 */
export function spreadStep(ctx:SpreadCtx,cells:readonly number[],room:number):number[]{
 const out:number[]=[],seen=new Set<number>(),kw=Math.round(ctx.toward/(Math.PI/4));
 for(let i=0;i<cells.length&&out.length<room;i++){
  const c=cells[i],ix=c%ctx.n,iz=Math.floor(c/ctx.n);
  for(let r=0;r<8&&out.length<room;r++){
   const k=(((r+kw)%8)+8)%8,[dx,dz]=DIRS[k],jx=ix+dx,jz=iz+dz;if(jx<0||jz<0||jx>=ctx.n||jz>=ctx.n)continue;
   const nb=jz*ctx.n+jx;if(seen.has(nb)||ctx.blocked(nb))continue;const f=ctx.fuel(nb);if(f<=0)continue;
   let al=Math.cos(k*Math.PI/4-ctx.toward);if(Math.abs(al)<1e-9)al=0;// crosswind must not flip sign on rounding
   const p=spreadChance(f,al,ctx.strength,ctx.dryness);
   if(unit(ctx.seed,ctx.key,i*8+r)<p){seen.add(nb);out.push(nb);}
  }
 }
 return out;
}

/* ---------------- dryness, state ---------------- */

/** 0..1: how ready the ground and fuel are to burn. (1 - ground wet level) scaled by the weather's drying factor. 0 without the layer. */
export function fireDryness(g:Pick<Game,'state'>):number{
 const f=g.state.forces;if(!f)return 0;const dry=weatherFactors(g.state.weather).dry,wet=Number.isFinite(f.wet)?f.wet:0;
 return Math.max(0,Math.min(1,(1-wet)*(.5+.5*dry)));
}
export const activeFires=(g:Pick<Game,'state'>):Fire[]=>(g.state.forces?.fires?.fires||[]).filter(f=>!f.ended);
export const burningCells=(g:Pick<Game,'state'>):number=>activeFires(g).reduce((n,f)=>n+f.cells.length,0);
/** True when a point lies in a burning cell. */
export function isBurning(g:Game,x:number,z:number):boolean{const c=cellOf(g,x,z);return c>=0&&activeFires(g).some(f=>f.cells.includes(c));}
function root(g:Game):FireState{const f=g.state.forces!;return f.fires??={version:1,fires:[]};}

/* ---------------- what is in a cell ---------------- */

type Cell={fuel:number;hard:boolean;bld:Building[];trees:ResourceNode[]};
export type FireIndex={cells:Map<number,Cell>;fuel:(cell:number)=>number;buildings:(cell:number)=>Building[];trees:(cell:number)=>ResourceNode[]};
const FUEL=FORCES.fire.fuel;
function buildingFuel(b:Building):{fuel:number;hard:boolean}{
 if(b.hp<=0)return{fuel:0,hard:false};
 if(b.team!==0)return{fuel:0,hard:true};// rivals are gated off
 if(b.type==='trench'||b.type==='moat'||b.type==='canal'||b.type==='aqueduct')return{fuel:0,hard:true};
 if(b.type==='farm')return b.crop&&b.crop.remaining>0?{fuel:FUEL.crop,hard:false}:{fuel:0,hard:true};// ploughed strip is a break
 const m=wallMaterial(b);if(m==='rubbleStone'||m==='dressedStone')return{fuel:0,hard:true};
 return{fuel:m==='wattle'?FUEL.thatch:FUEL.timber,hard:false};
}
/** Index what stands on the grid: buildings, standing trees, stone outcrops. Roads and water are read at lookup. */
export function buildIndex(g:Game):FireIndex{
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
   const nt=e?.trees.length||0;if(nt)f=Math.max(f,FUEL.forest*Math.min(1,nt/FORCES.fire.forestFullTrees));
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

function trim(fs:FireState){while(fs.fires.length>FORCES.fire.maxRecords){const k=fs.fires.findIndex(f=>f.ended);if(k<0)break;fs.fires.splice(k,1);}}
/** Light the cell at (x,z). Needs fuel there, room under the caps, and no fire already on it. Returns the fire or null. No weather test: callers apply their own. */
export function igniteAt(g:Game,x:number,z:number,cause:FireCause,idx:FireIndex=buildIndex(g)):Fire|null{
 if(!g.state.forces)return null;const R=FORCES.fire,c=cellOf(g,x,z);if(c<0)return null;
 if(burningCells(g)>=R.maxCells||idx.fuel(c)<=0)return null;
 const fs=root(g);if(fs.fires.some(f=>f.cells.includes(c)||f.done.includes(c)))return null;
 trim(fs);if(fs.fires.length>=R.maxRecords)return null;
 const fire:Fire={id:g.id(),cells:[c],at:[g.state.time],done:[],startedAt:g.state.time,cause};fs.fires.push(fire);
 const near=idx.buildings(c).find(b=>b.team===0);
 g.banner(`Fire! ${CAUSE_TEXT[cause][0].toUpperCase()+CAUSE_TEXT[cause].slice(1)} has set ${near?`a ${near.type}`:'the ground'} alight. Smoke is rising.`,5);
 return fire;
}
/** Raid arson hook: a raider torch at a point. Fails on sodden ground. Raiders only fire the player's side (rival buildings are never fuel). */
export function raidArson(g:Game,x:number,z:number):Fire|null{
 const f=g.state.forces;if(!f||f.wet>=FORCES.fire.torchWetFrom)return null;
 return igniteAt(g,x,z,'raid');
}
function ignitionChecks(g:Game,step:number,idx:FireIndex){
 const R=FORCES.fire,s=g.state,seed=s.seed,dry=fireDryness(g);
 if(burningCells(g)>=R.maxCells)return;
 const wind=(x:number,z:number)=>windHere(g,x,z).strength;
 const dryOk=dry>=R.ignitionDryFrom;
 if(dryOk){
  for(const b of s.buildings){
   if(b.team!==0||b.hp<=0||!g.finished(b))continue;
   const kind=WORKPLACE[b.type];
   if(kind){
    if(wind(b.x,b.z)<R.ignitionWind||buildingFuel(b).fuel<=0)continue;
    if(unit(seed,step,b.id*3+1)>=R.workplaceChance)continue;
    if(s.units.some(u=>u.hp>0&&u.team===b.team&&u.type==='worker'&&Math.hypot(u.x-b.x,u.z-b.z)<=R.tendMeters))continue;// tended
    igniteAt(g,b.x,b.z,kind,idx);
   }else if(b.type==='farm'&&b.crop?.ripened&&b.crop.remaining>0){
    if(wind(b.x,b.z)<R.ignitionWind||unit(seed,step,b.id*3+2)>=R.fieldChance)continue;
    igniteAt(g,b.x,b.z,'field',idx);
   }
  }
 }
 const f=s.forces!;
 if(s.weather==='storm'&&1-f.wet>=R.lightningDryFrom&&unit(seed,step,9)<R.lightningChance){
  const trees=s.trees.filter(t=>t.amount>0);
  if(trees.length){const t=trees[Math.floor(unit(seed,step,10)*trees.length)];if(windHere(g,t.x,t.z).strength>=R.lightningWind)igniteAt(g,t.x,t.z,'lightning',idx);}
 }
}

/* ---------------- advance ---------------- */

function burnCell(g:Game,idx:FireIndex,cell:number){
 for(const t of idx.trees(cell)){if(t.amount<=0)continue;t.amount=0;t.planted=false;t.regenT=Math.max(t.regenT,FORCES.fire.forestRegrowSeconds);delete t.felledAt;delete t.fellStrokes;}
 for(const b of idx.buildings(cell))if(b.type==='farm'&&b.crop){b.crop.remaining=0;b.crop.ripened=false;}
}
function retire(f:Fire,i:number){f.done.push(f.cells[i]);f.cells.splice(i,1);f.at.splice(i,1);if(f.done.length>FORCES.fire.maxDone)f.done.splice(0,f.done.length-FORCES.fire.maxDone);}
function end(f:Fire){while(f.cells.length)retire(f,f.cells.length-1);f.ended=true;}

/** One fire check: rain, the bucket line, damage, burn-out, spread. Public so tests can drive it with an injected step. */
export function advanceFires(g:Game,step:number,elapsed:number,idx:FireIndex=buildIndex(g)){
 const R=FORCES.fire,s=g.state,fs=s.forces?.fires;if(!fs)return;
 const live=fs.fires.filter(f=>!f.ended);if(!live.length)return;
 // rain ends it
 if(weatherFactors(s.weather).wet>=R.rainEndsWet&&s.forces!.wet>=R.rainEndsGround){
  for(const f of live){end(f);}if(live.length)g.banner('Rain puts the fire out.',4);return;
 }
 // buildings in burning cells: bucket line or damage
 for(const f of live){
  const hit=new Map<number,Building>();for(const c of f.cells)for(const b of idx.buildings(c))if(b.hp>0&&b.team===0&&buildingFuel(b).fuel>0)hit.set(b.id,b);
  for(const b of [...hit.values()].sort((a,c)=>a.id-c.id)){
   if(b.type==='farm')continue;// a field burns as crop, not hit points
   const line=bucketLine(g,b);
   if(line.active){
    fightFire(g,b);f.fought??={};f.fought[b.id]=(f.fought[b.id]||0)+elapsed;
    if(f.fought[b.id]>=R.fight.bucketSeconds){
     const fp=new Set(footprintCells(g,b.x,b.z,b.w,b.d));
     for(const o of live)for(let i=o.cells.length-1;i>=0;i--)if(fp.has(o.cells[i]))retire(o,i);
     delete f.fought[b.id];g.banner(`The bucket line saved the ${b.type}.`,4);
    }
   }else{
    b.hp-=b.maxHp*R.buildingBurnPerSecond*elapsed;
    if(b.hp<=0){b.hp=0;collapseStructure(g,b,'burned in a fire');}
    else if(f.fought?.[b.id])f.fought[b.id]=0;
   }
  }
 }
 // burn-out
 for(const f of live)for(let i=f.cells.length-1;i>=0;i--)if(s.time-f.at[i]>=R.burnSeconds){burnCell(g,idx,f.cells[i]);retire(f,i);}
 // spread
 const blocked=new Set<number>();for(const f of fs.fires){for(const c of f.cells)blocked.add(c);for(const c of f.done)blocked.add(c);}
 const dry=fireDryness(g),n=gridSize(g);
 for(const f of live){
  if(!f.cells.length){f.ended=true;continue;}
  const room=R.maxCells-burningCells(g);if(room<=0)break;
  const p=cellCentre(g,f.cells[0]),w=windHere(g,p.x,p.z);
  const fresh=spreadStep({n,toward:w.toward,strength:w.strength,dryness:dry,seed:s.seed,key:step*131+f.id,fuel:idx.fuel,blocked:c=>blocked.has(c)},f.cells,room);
  for(const c of fresh){f.cells.push(c);f.at.push(s.time);blocked.add(c);}
 }
 for(const f of live)if(!f.cells.length)f.ended=true;
 trim(fs);
}

/** The coarse check: advance existing fires, then look for ignitions. Public for tests. */
export function fireCheck(g:Game,step:number,elapsed:number){
 if(!g.state.forces)return;
 const active=activeFires(g).length>0,dry=fireDryness(g)>=FORCES.fire.ignitionDryFrom,storm=g.state.weather==='storm';
 if(!active&&!dry&&!storm)return;// nothing can start and nothing is burning
 const idx=buildIndex(g);
 advanceFires(g,step,elapsed,idx);
 ignitionChecks(g,step,idx);
}
const lastStep=new WeakMap<object,number>();
/** forces:fire tick hook: one check every FORCES.fire.checkSeconds of sim time; returns at once without state.forces. */
export function forcesFireTick(g:Game,dt:number){
 if(!g.state.forces||!(dt>0))return;
 const R=FORCES.fire,step=Math.floor(g.state.time/R.checkSeconds),last=lastStep.get(g.state);
 if(last===undefined||step<last){lastStep.set(g.state,step);return;}
 if(step===last)return;
 lastStep.set(g.state,step);fireCheck(g,step,Math.min(60,(step-last)*R.checkSeconds));
}

/* ---------------- save ---------------- */

/** Repairs a saved FireState: drops malformed records, clamps caps. Returns undefined when nothing valid remains. Never throws. */
export function sanitizeFireState(raw:unknown):FireState|undefined{
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||!Array.isArray((raw as FireState).fires))return undefined;
 const R=FORCES.fire,int=(v:unknown)=>typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<1e8,out:Fire[]=[];let active=0;
 for(const r of (raw as FireState).fires.slice(0,R.maxRecords)){
  if(!r||typeof r!=='object'||!int(r.id)||!Array.isArray(r.cells)||typeof r.startedAt!=='number'||!Number.isFinite(r.startedAt))continue;
  const cells:number[]=[],at:number[]=[];
  for(let i=0;i<r.cells.length&&active<R.maxCells;i++){if(!int(r.cells[i]))continue;const t=Array.isArray(r.at)&&typeof r.at[i]==='number'&&Number.isFinite(r.at[i])?r.at[i]:r.startedAt;cells.push(r.cells[i]);at.push(t);active++;}
  const done=(Array.isArray(r.done)?r.done:[]).filter(int).slice(-R.maxDone) as number[];
  const fought:Record<string,number>={};if(r.fought&&typeof r.fought==='object')for(const [k,v] of Object.entries(r.fought))if(typeof v==='number'&&Number.isFinite(v)&&v>=0)fought[k]=v;
  const cause=(FIRE_CAUSES as readonly string[]).includes(r.cause)?r.cause:'field';
  out.push({id:r.id,cells,at,done,startedAt:r.startedAt,cause,...(Object.keys(fought).length?{fought}:{}),...(r.ended||!cells.length?{ended:true}:{})});
 }
 return out.length||(raw as FireState).fires.length===0?{version:1,fires:out}:undefined;
}
