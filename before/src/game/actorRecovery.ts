import type {Game} from './sim';
import type {Unit} from './types';
import {nearbyStepBuildings} from './buildingQueries';
import {activeWorkplace} from './workPose';

/** Repair impossible stale positions, leaving legitimate indoor work,
 * bridges, boats and guard posts alone. No fresh bodies or goods are made. */
export function recoverGroundedActor(g:Game,u:Unit){
 if(u.boat||u.haulage==='canoe'||u.hullRecovery||u.prisoner)return;
 const ground=g.travelHeight(u.x,u.z);
 if(ground<g.waterAt(u.x,u.z)+.12)return;
 const elevated=u.y>ground+.65||u.y<ground-1;
 if(!elevated&&u.stuckT<5)return;
 const solid=(x:number,z:number)=>nearbyStepBuildings(g,x,z,u.r,g.navigationRevision()).find(b=>g.solidBuilding(b)&&Math.abs(x-b.x)<b.w*.4+u.r&&Math.abs(z-b.z)<b.d*.4+u.r);
 const b=solid(u.x,u.z);
 if(!b){
  if(elevated){u.y=ground;g.invalidateRoute(u);}
  // Standing on ground nobody can walk, though no wall holds them (the lip of a footprint, a cut bank): one step to the nearest good ground. People used to stand there for half a year with their load.
  else if(!g.walkable(u.x,u.z)){let best:{x:number;z:number;d:number}|undefined;for(const r of [.6,1.2,2,3,4.5]){for(let i=0;i<16;i++){const a=i*Math.PI/8,x=u.x+Math.cos(a)*r,z=u.z+Math.sin(a)*r;if(!g.walkable(x,z)||solid(x,z))continue;const d=Math.hypot(u.tx-x,u.tz-z);if(!best||d<best.d)best={x,z,d};}if(best)break;}
   if(best){u.x=best.x;u.z=best.z;u.y=g.travelHeight(best.x,best.z);u.vx=u.vz=0;u.stuckT=0;g.invalidateRoute(u);}}
  return;}
 if(!elevated&&activeWorkplace(g,u)===b)return;
 // Find the nearest physically dry, unoccupied doorway. This is a correction
 // of an invalid position, not general pathfinding through occupied walls.
 const points:{x:number;z:number;d:number}[]=[];
 for(const m of [.8,2,4,7])for(let i=0;i<16;i++){
  const a=i*Math.PI/8,x=b.x+Math.cos(a)*(b.w*.4+u.r+m),z=b.z+Math.sin(a)*(b.d*.4+u.r+m);
  if(g.walkable(x,z)&&!solid(x,z))points.push({x,z,d:Math.hypot(x-u.x,z-u.z)});
 }
 points.sort((a,b)=>a.d-b.d);
 if(!points.length){u.y=ground;return;}
 const p=points[0];u.x=p.x;u.z=p.z;u.y=g.travelHeight(p.x,p.z);u.vx=u.vz=0;u.stuckT=0;g.invalidateRoute(u);
}
