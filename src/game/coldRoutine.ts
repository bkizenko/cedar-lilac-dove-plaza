// COLD2: a leaf module (types only) for the deep-winter work routine, so the work board (settlement), Auto growth and the survival tick can all read it without importing each other.
// COLD1 left most people cold in the fourth and fifth winters (seed 178642132: 34 of 48): at -7C a person outdoors gains 1.7-2 s of exposure per second and damage starts at 180 s, so any trip of more than
// about 90 s beyond a lit hearth ends in damage, and wood, stone and water sources lay 100-550 m from camp. Three levers, for every people whose Auto runs (autoScope.sharedAuto) in a shared-routes survival world:
//  1. in the coldest weeks routine work is kept within reach of a hearth (tasks farther away wait, unless food or fuel is in danger);
//  2. a satellite hearth is laid out beside the busiest far wood/stone site in autumn (the same 4 logs 4 stone hearth, and any lit hearth warms people within its reach);
//  3. people working outside a hearth's reach are called to warm up earlier, from farther away (survivalNeeds reads COLD_ROUTINE_RULES).
import type {Game} from './sim';
import type {Building} from './types';
import {sharedAuto} from './autoScope';
export const COLD_ROUTINE_RULES={
 /** the displayed air temperature at or below which the coldest-weeks policy applies (night in winter counts) */deepCelsius:2,
 /** a routine task this far from the nearest hearth waits while it is deep cold */reachMetres:90,
 /** autumn preparation: satellite hearths are wanted once the air is this cold or colder */prepCelsius:9,
 /** a work site farther than this from every hearth earns a satellite hearth; closer than this it needs none */satelliteMinMetres:75,/** the farthest a satellite is worth building from the camp */satelliteMaxMetres:330,
 /** food work outside the reach waits only while the ready larder holds this many seconds (a thin larder never sends the hungry home) */foodReserve:600,maxSatellites:2,/** at least this many hands must be working the site now */minCrew:2,/** a site cell (metres) for counting workers */cell:40,minReserve:240,
 /** warm-up trips: hearths farther than the old 240 m are reachable, and the call goes out this many exposure seconds before damage minus the walk */seekMetres:400,seekMarginSeconds:40} as const;
const R=COLD_ROUTINE_RULES;
export const coldRoutineOn=(g:Game,team=0)=>sharedAuto(g,team)&&g.state.survivalVersion===1;
/** The rounded air temperature the game displays (night included), 10 when none is shown. */
const ambientCache=new WeakMap<Game,{at:number;state:Game['state'];v:number}>();
export const ambientC=(g:Game)=>{const c=ambientCache.get(g);if(c&&c.state===g.state&&Math.abs(g.state.time-c.at)<1)return c.v;const m=g.clockState().weather.match(/(-?\d+)°C/),v=m?Number(m[1]):10;ambientCache.set(g,{at:g.state.time,state:g.state,v});return v;};
export const deepCold=(g:Game,team=0)=>coldRoutineOn(g,team)&&ambientC(g)<=R.deepCelsius;
/** Finished hearths of a society (lit whenever the village has fuel; the fire is shared). */
export const hearthsOf=(g:Game,team=0):Building[]=>g.state.buildings.filter(b=>b.team===team&&b.type==='hearth'&&b.hp>0&&g.finished(b));
export const hearthDistance=(hs:readonly Building[],x:number,z:number)=>{let d=Infinity;for(const b of hs){const e=Math.hypot(b.x-x,b.z-z);if(e<d)d=e;}return d;};
/** A routine task at (x,z) that waits during deep cold because it lies out of every hearth's reach. Food while the larder is thin and wood while firewood is short are exempt. */
export function coldTaskTooFar(hs:readonly Building[],x:number,z:number,kind:string,reserve:number,fuelLow:boolean):boolean{
 if(!hs.length)return false;
 if(kind==='food'&&reserve<R.foodReserve)return false;
 if(kind==='wood'&&fuelLow)return false;
 return hearthDistance(hs,x,z)>R.reachMetres;
}
/** The busiest work cell beyond reach of every hearth (planned ones included) where a satellite hearth would shelter a crew, or null. Pure read; autumn and winter only. */
export function satelliteAnchor(g:Game,team=0):{x:number;z:number}|null{
 if(!coldRoutineOn(g,team)||ambientC(g)>R.prepCelsius)return null;
 const all=g.state.buildings.filter(b=>b.team===team&&b.type==='hearth'&&b.hp>0);
 if(all.length>=1&&all.filter(b=>!g.finished(b)).length>0)return null;
 const campx=g.campOf(team);let satellites=0;for(const b of all)if(Math.hypot(b.x-campx.x,b.z-campx.z)>R.satelliteMinMetres)satellites++;
 if(satellites>=R.maxSatellites)return null;
 const cells=new Map<string,{n:number;x:number;z:number}>();
 for(const u of g.state.units){
  if(u.team!==team||u.hp<=0||u.type!=='worker'||u.militia||u.order!=='gather'||!u.node||!('kind' in u.node)||!['tree','stone'].includes(String((u.node as {kind:string}).kind)))continue;
  const n=u.node as {x:number;z:number};
  if(hearthDistance(all,n.x,n.z)<=R.satelliteMinMetres||Math.hypot(n.x-campx.x,n.z-campx.z)>R.satelliteMaxMetres)continue;
  const key=`${Math.round(n.x/R.cell)},${Math.round(n.z/R.cell)}`,c=cells.get(key)||{n:0,x:0,z:0};c.n++;c.x+=n.x;c.z+=n.z;cells.set(key,c);
 }
 let best:{n:number;x:number;z:number}|null=null;for(const c of cells.values())if(c.n>=R.minCrew&&(!best||c.n>best.n))best=c;
 return best?{x:best.x/best.n,z:best.z/best.n}:null;
}
