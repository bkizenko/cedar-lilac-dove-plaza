/**
 * F6 bucket line (claude/DESIGN-forces-layer.md 5.3): putting out a burning building needs people and water in reach.
 * A pure read plus one consume step; the fire check in forces/fire.ts calls fightFire for each burning building.
 * People are counted where they stand (nobody is marched about); water is a finished well, a cistern with water in it,
 * or open water within reach. Only the layer's fire check calls this, so it runs only when state.forces exists.
 */
import type {Game} from './sim';
import type {Building,Unit} from './types';
import {FORCES} from './forces/rules';

export type WaterSource={kind:'well'|'cistern'|'water';x:number;z:number;distance:number;buildingId?:number};
export type BucketLine={active:boolean;crew:number;need:number;water:WaterSource|null;/** why not, when inactive */reason:string};
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);

/** Workers of the building's team within crew reach, nearest first, capped. */
export function bucketCrew(g:Game,b:Building):Unit[]{
 const F=FORCES.fire.fight,out:{u:Unit;d:number}[]=[];
 for(const u of g.state.units){if(u.hp<=0||u.team!==b.team||u.type!=='worker'||u.militia)continue;const d=dist(u,b);if(d<=F.crewReach)out.push({u,d});}
 out.sort((p,q)=>p.d-q.d||p.u.id-q.u.id);return out.slice(0,F.crewMax).map(o=>o.u);
}
/** Nearest water in reach: a finished well, a cistern holding enough, or open water seen along eight rays. Null when none. */
export function waterSource(g:Game,b:Building):WaterSource|null{
 const F=FORCES.fire.fight;let best:WaterSource|null=null;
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
 const F=FORCES.fire.fight,crew=bucketCrew(g,b).length,water=waterSource(g,b);
 if(crew<F.crewMin)return{active:false,crew,need:F.crewMin,water,reason:`Needs ${F.crewMin} people within ${F.crewReach} m (${crew} there)`};
 if(!water)return{active:false,crew,need:F.crewMin,water:null,reason:`Needs a well, cistern or water within ${F.waterReach} m`};
 return{active:true,crew,need:F.crewMin,water,reason:''};
}
/** Work a bucket line for `seconds`: draws a cistern down. Returns the line used (active false = nothing done). */
export function fightFire(g:Game,b:Building):BucketLine{
 const line=bucketLine(g,b);if(!line.active||!line.water)return line;
 if(line.water.kind==='cistern'&&line.water.buildingId!==undefined){const c=g.state.buildings.find(x=>x.id===line.water!.buildingId);if(c)c.cisternLiters=Math.max(0,(c.cisternLiters||0)-FORCES.fire.fight.cisternLitres);}
 return line;
}
