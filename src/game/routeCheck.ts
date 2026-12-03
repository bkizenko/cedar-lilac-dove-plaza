// PLAY1 (BT10-1): "connected" only says two points share a walkable component; it says nothing about how far round the walk is. BT10 seed 178642132: the Auto quarry stood 70 m from
// camp as the crow flies, 7 miners spent 400+ s walking a 300-400 m loop to it (and back), stone stayed at 3-25 and the hut/barracks sites waited 1300 s. This reads the real walking
// length once (cached per outcrop for a few minutes) so stone work is only offered at an outcrop that can be reached without a big detour. Read-only, shared-routes worlds, player team.
import type {Game} from './sim';
import {findPath} from './navigation';
import {walkSlopeGrid} from './walkSlope';

export const ROUTE_RULES={/** a route longer than this many times the straight line is a detour... */ratio:2,/** ...unless it is within this many metres of it */slackMetres:50,cacheSeconds:600,budget:96000} as const;
const cache=new WeakMap<Game['state'],Map<string,{at:number;metres:number|null}>>();
/** Walking metres from (ax,az) to (bx,bz) over the sim's own grid and slope costs; null when no route is found within the runtime search budget. */
export function walkMetres(g:Game,ax:number,az:number,bx:number,bz:number):number|null{
 const W=g.walkW,cell=g.world.size/W,half=g.world.size/2;
 const idx=(x:number,z:number)=>Math.max(0,Math.min(W-1,Math.floor((z+half)/cell)))*W+Math.max(0,Math.min(W-1,Math.floor((x+half)/cell)));
 const path=findPath(g.walk,W,idx(ax,az),idx(bx,bz),ROUTE_RULES.budget,walkSlopeGrid(g,W));
 if(!path)return null;
 let m=0,px=ax,pz=az;for(const c of path){const x=-half+((c%W)+.5)*cell,z=-half+(Math.floor(c/W)+.5)*cell;m+=Math.hypot(x-px,z-pz);px=x;pz=z;}
 return m+Math.hypot(bx-px,bz-pz);
}
/** Is the walk from the camp to this point direct enough for routine labour? True on non-shared-routes worlds (no change there) and when no route is known (the other checks decide). */
export function directEnough(g:Game,node:{id:number;x:number;z:number},team=0):boolean{
 if(team!==0||g.state.worldOptions?.flowFieldVersion!==1||g.state.autoWorkEnabled!==true)return true;
 const camp=g.campOf(team),key=`${node.id}|${Math.round(camp.x/8)}|${Math.round(camp.z/8)}`;
 let m=cache.get(g.state);if(!m){m=new Map();cache.set(g.state,m);}
 let hit=m.get(key);
 if(!hit||g.state.time-hit.at>ROUTE_RULES.cacheSeconds||hit.at>g.state.time)hit={at:g.state.time,metres:walkMetres(g,camp.x,camp.z,node.x,node.z)};
 m.set(key,hit);
 if(hit.metres===null)return true;
 const d=Math.hypot(node.x-camp.x,node.z-camp.z);
 return hit.metres<=Math.max(d*ROUTE_RULES.ratio,d+ROUTE_RULES.slackMetres);
}
