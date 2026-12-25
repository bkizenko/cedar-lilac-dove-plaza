/** What a people's own Auto may look at. The player: the explored map and the fog of war. Others: ground they have walked and scouted, and what their people see now, which the player's map also keeps. */
import type {Game} from './sim';
import {unitSightRadius,buildingSightRadius} from './sightRadii';
import {rivalKnowsFn} from './rivalDevelopment';
const landfall=new WeakSet<Game>();
/** People coming from abroad follow the shore and walk the ground before they choose it: while they look for a place to settle nothing there is unknown to them. */
export function makingLandfall<T>(g:Game,look:()=>T):T{const inner=landfall.has(g);landfall.add(g);try{return look();}finally{if(!inner)landfall.delete(g);}}
export const knownTo=(g:Game,team:number):(x:number,z:number)=>boolean=>{if(landfall.has(g))return ()=>true;if(team===0)return (x,z)=>g.exploredAt(x,z);const walked=rivalKnowsFn(g,team);return (x,z)=>walked(x,z)||seenNow(g,team,x,z);};
type Eyes={at:number;cells:Set<number>};
const eyes=new WeakMap<object,Map<number,Eyes>>();
const CELL=5,key=(x:number,z:number)=>Math.round(x/CELL)*8192+Math.round(z/CELL);
/** Is this spot in sight of somebody of this people now? The same sight radii as the player's fog of war (sightRadii.ts), looked up once a second for each people. */
export function seenNow(g:Game,team:number,x:number,z:number):boolean{
 if(team===0)return g.visibleAt(x,z);
 let m=eyes.get(g.state);if(!m)eyes.set(g.state,m=new Map());let e=m.get(team);
 if(!e||g.state.time<e.at||g.state.time-e.at>=1){
  e={at:g.state.time,cells:new Set()};m.set(team,e);const {cells}=e,done=new Set<number>();
  const look=(x:number,z:number,radius:number)=>{const k=key(x,z),r=Math.ceil(radius/CELL);if(done.has(k*32+r))return;done.add(k*32+r);
   for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)if(Math.hypot(i,j)*CELL<=radius+CELL/2)cells.add(k+i*8192+j);};
  for(const u of g.state.units)if(u.team===team&&u.hp>0&&!u.prisoner)look(u.x,u.z,unitSightRadius(u));
  const late=g.tribe(team).age>=2;for(const b of g.state.buildings)if(b.team===team&&b.hp>0)look(b.x,b.z,buildingSightRadius(b,g.finished(b),late));
 }
 return e.cells.has(key(x,z));
}
