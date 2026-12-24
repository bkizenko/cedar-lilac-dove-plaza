/** Attackers of any people whose mark stands behind a closed wall go for the wall: the weak place nearest to hand, the same one their comrades are at, and back to the
 * mark once there is a way through. (They used to stand before it for ever.) Hand-given tactical orders are left to the player. Nothing here is saved. */
import type {Game} from './sim';
import type {Building,Unit} from './types';
export const BREAK_IN={lookSeconds:1.5,reachMetres:80,/** hit points worth one metre of walking */hpPerMetre:25,/** a place already under attack by comrades is worth this many metres */together:18} as const;
const WALLS=['gate','palisade','stonewall'];
const isWall=(b:unknown):b is Building=>!!b&&(b as Building).kind==='building'&&WALLS.includes((b as Building).type);
/** Share of a blow by hand weapon or arrow that tells on a finished wall: spears are poor tools against rooted logs and poorer against stone. Rams and engines do their own damage. */
export const handBlow=(t:Unit|Building)=>t.kind!=='building'?1:t.type==='stonewall'?.15:t.type==='palisade'||t.type==='gate'?.35:1;
type Plan={at:number;wall?:Building;mark:Unit|Building};
const plans=new WeakMap<Unit,Plan>();
/** Can this person walk up to the mark? */
function canReach(g:Game,u:Unit,t:Unit|Building):boolean{
 const half=t.kind==='building'?Math.max(t.w,t.d)/2+1.6:0;
 if(!half)return g.workBoard.connected(g,u.x,u.z,t.x,t.z);
 for(let i=0;i<12;i++){const a=i*Math.PI/6,x=t.x+Math.cos(a)*half,z=t.z+Math.sin(a)*half;if(g.walkable(x,z)&&g.workBoard.connected(g,u.x,u.z,x,z))return true;}
 return false;
}
function weakPlace(g:Game,u:Unit,t:Unit|Building):Building|undefined{
 const near=g.state.buildings.filter(b=>WALLS.includes(b.type)&&b.hp>0&&!b.plannedCost&&!b.gateOpen&&g.isFoe(u.team,b.team)&&Math.hypot(b.x-u.x,b.z-u.z)<=BREAK_IN.reachMetres);if(!near.length)return undefined;
 const busy=new Set<Building>();for(const v of g.state.units)if(v!==u&&v.team===u.team&&v.hp>0&&v.order==='attack'&&isWall(v.target))busy.add(v.target);
 const cost=(b:Building)=>Math.hypot(b.x-u.x,b.z-u.z)+Math.hypot(b.x-t.x,b.z-t.z)*.3+b.hp/BREAK_IN.hpPerMetre-(busy.has(b)?BREAK_IN.together:0);
 return near.map(b=>({b,c:cost(b)})).sort((a,b)=>a.c-b.c||a.b.id-b.b.id).slice(0,12).find(p=>!!g.interactionSpot(u,p.b))?.b;
}
/** Called while attacking: may turn the attacker to the wall in the way, or back from it to the mark. */
export function breakIn(g:Game,u:Unit){
 const p=plans.get(u),t=u.target;if(!t)return;
 if(p?.wall&&t===p.wall){
  if(p.wall.hp>0&&g.state.time<p.at)return;
  const gone=p.mark.hp<=0,open=!gone&&canReach(g,u,p.mark);
  if(open||p.wall.hp<=0){plans.delete(u);if(!gone){u.target=p.mark;g.invalidateRoute(u);}if(open||gone)return;}
  else{p.at=g.state.time+BREAK_IN.lookSeconds;return;}
 }
 const mark=u.target!;if(isWall(mark)||p&&p.mark===mark&&g.state.time<p.at)return;
 const d=g.attackDistance(u,mark);if(d<=u.range+1)return; // close enough to strike, over the wall or not
 const next:Plan={at:g.state.time+BREAK_IN.lookSeconds,mark};plans.set(u,next);
 if(canReach(g,u,mark))return;
 const wall=weakPlace(g,u,mark);if(!wall)return;
 next.wall=wall;u.target=wall;u.workReason=wall.type==='gate'?'Breaking down the gate':'Breaking through the wall';g.invalidateRoute(u);
}
/** For a party on its way to hold a place rather than to wreck it: the wall it must break to get there, or undefined when the way is open (or nothing bars it). */
export function wallTowards(g:Game,u:Unit,mark:Building):Building|undefined{
 const p=plans.get(u);if(p&&p.mark===mark&&g.state.time<p.at&&(!p.wall||p.wall.hp>0))return p.wall;
 const next:Plan={at:g.state.time+BREAK_IN.lookSeconds,mark};plans.set(u,next);
 if(!canReach(g,u,mark))next.wall=p?.mark===mark&&p.wall&&p.wall.hp>0&&!p.wall.gateOpen?p.wall:weakPlace(g,u,mark);
 return next.wall;
}
