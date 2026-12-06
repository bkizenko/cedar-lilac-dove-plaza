/**
 * F6 bucket line (claude/DESIGN-forces-layer.md 5.3): putting out a burning building needs people and water in reach.
 * A pure read plus one consume step; the fire check in forces/fire.ts calls fightFire for each burning building.
 * People are counted where they stand; callCrew walks idle workers to the fire (a plain move order, refreshed each fire check); water is a finished well, a cistern with water in it,
 * or open water within reach. Only the layer's fire check calls this, so it runs only when state.forces exists.
 */
import type {Game} from './sim';
import type {Building,Unit} from './types';
import {FORCES} from './forces/rules';
import {crewUnsafe} from './raidWar';

export type WaterSource={kind:'well'|'cistern'|'water';x:number;z:number;distance:number;buildingId?:number};
export type BucketLine={active:boolean;crew:number;need:number;water:WaterSource|null;/** why not, when inactive */reason:string};
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);

/** Workers of the building's team within crew reach, nearest first, capped. */
export function bucketCrew(g:Game,b:Building):Unit[]{
 const F=FORCES.fireGrid.fight,out:{u:Unit;d:number}[]=[];
 for(const u of g.state.units){if(u.hp<=0||u.team!==b.team||u.type!=='worker'||u.militia)continue;const d=dist(u,b);if(d<=F.crewReach)out.push({u,d});}
 out.sort((p,q)=>p.d-q.d||p.u.id-q.u.id);return out.slice(0,F.crewMax).map(o=>o.u);
}
/** Nearest water in reach: a finished well, a cistern holding enough, or open water seen along eight rays. Null when none. */
export function waterSource(g:Game,b:Building):WaterSource|null{
 const F=FORCES.fireGrid.fight;let best:WaterSource|null=null;
 for(const w of g.state.buildings){
  if(w.team!==b.team||w.hp<=0||!g.finished(w))continue;
  const isWell=w.type==='well',isCistern=w.type==='cistern'||w.type==='greatCistern';
  if(!isWell&&!isCistern)continue;if(isCistern&&(w.cisternLiters||0)<F.cisternLitres)continue;
  const d=dist(w,b);if(d<=F.waterReach&&(!best||d<best.distance))best={kind:isWell?'well':'cistern',x:w.x,z:w.z,distance:d,buildingId:w.id};
 }
 if(best)return best;
 for(let k=0;k<8;k++){const a=k*Math.PI/4;for(let d=8;d<=F.waterReach;d+=8){const x=b.x+Math.sin(a)*d,z=b.z+Math.cos(a)*d;
  if(g.height(x,z)<g.waterAt(x,z)){if(!best||d<best.distance)best={kind:'water',x,z,distance:d};break;}}}
 return best;
}
/** Whether a bucket line can work on this building now. No mutation. */
export function bucketLine(g:Game,b:Building):BucketLine{
 const F=FORCES.fireGrid.fight,crew=bucketCrew(g,b).length,water=waterSource(g,b);
 if(crewUnsafe(g,b))return{active:false,crew,need:F.crewMin,water,reason:'Armed foes are at the fire'};
 if(crew<F.crewMin)return{active:false,crew,need:F.crewMin,water,reason:`Needs ${F.crewMin} people within ${F.crewReach} m (${crew} there)`};
 if(!water)return{active:false,crew,need:F.crewMin,water:null,reason:`Needs a well, cistern or water within ${F.waterReach} m`};
 return{active:true,crew,need:F.crewMin,water,reason:''};
}
/** Work a bucket line for `seconds`: draws a cistern down. Returns the line used (active false = nothing done). */
export function fightFire(g:Game,b:Building):BucketLine{
 const line=bucketLine(g,b);if(!line.active||!line.water)return line;
 if(line.water.kind==='cistern'&&line.water.buildingId!==undefined){const c=g.state.buildings.find(x=>x.id===line.water!.buildingId);if(c)c.cisternLiters=Math.max(0,(c.cisternLiters||0)-FORCES.fireGrid.fight.cisternLitres);}
 return line;
}

/** Send idle workers to the fire: nearest first, up to crewMax in all, within callReach. A plain move order to a spot near the building, refreshed on each
 *  fire check so auto-work does not pull them away; they count toward the line once within crewReach. Returns the ids ordered. */
export function callCrew(g:Game,b:Building,_burnId?:number):number[]{

 if(crewUnsafe(g,b))return[]; // RAIDWAR: nobody carries a bucket into a melee
 const F=FORCES.fireGrid.fight,have=bucketCrew(g,b),out:number[]=[],pool:{u:Unit;d:number}[]=[];
 for(const u of g.state.units){
  if(u.hp<=0||u.team!==b.team||u.type!=='worker'||u.militia||u.boat)continue;
  if(u.order!=='idle'&&u.order!=='gather'&&u.order!=='return'&&!(u.order==='move'&&u.workReason==='Fighting the fire'))continue;
  const d=dist(u,b);if(d<=F.callReach)pool.push({u,d});
 }
 pool.sort((p,q)=>p.d-q.d||p.u.id-q.u.id);
 const crew=new Set(have.map(u=>u.id));
 for(const {u} of pool){
  if(crew.size>=F.crewMax&&!crew.has(u.id))continue;
  const a=Math.atan2(u.x-b.x,u.z-b.z),r=Math.max(3,F.standMetres*.7);
  u.order='move';u.target=null;u.node=null;u.tx=b.x+Math.sin(a)*r;u.tz=b.z+Math.cos(a)*r;u.workReason='Fighting the fire';g.invalidateRoute(u);
  crew.add(u.id);out.push(u.id);
 }
 return out;
}
