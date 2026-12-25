/** Attackers of any people whose mark stands behind a closed wall go for the wall: the weak place nearest to hand, the same one their comrades are at, and back to the
 * mark once there is a way through. (They used to stand before it for ever.) Hand-given tactical orders are left to the player. Nothing here is saved. */
import type {Game} from './sim';
import type {Building,Unit} from './types';
import {waysTo,wallBite,wallMatter,WALL_TYPES,type Way} from './approach';
import {igniteBuilding} from './forces/fire';
export const BREAK_IN={lookSeconds:1.5,reachMetres:80,/** hit points worth one metre of walking */hpPerMetre:25,/** a place already under attack by comrades is worth this many metres */together:18,/** how long one look at every way in serves */chartSeconds:4,/** seconds of work for one person to heap brush enough to fire stakes */brushSeconds:150,/** weapons that need longer than this are no use against it */hopelessSeconds:240} as const;
const WALLS=['gate','palisade','stonewall'];
const isWall=(b:unknown):b is Building=>!!b&&(b as Building).kind==='building'&&WALLS.includes((b as Building).type);
type Ways=(from:{x:number;z:number})=>Way|null;
const charts=new WeakMap<object,{at:number;team:number;ways:Ways}>();
/** Every way to this mark for these people, kept for a few seconds: a company thinks once, not man by man. */
function chart(g:Game,u:Unit,mark:Unit|Building):Ways{
 const old=charts.get(mark);if(old&&old.team===u.team&&g.state.time>=old.at&&g.state.time-old.at<BREAK_IN.chartSeconds)return old.ways;
 const party=g.state.units.filter(v=>v.team===u.team&&v.hp>0&&!v.prisoner&&!v.rout&&v.type!=='leader'&&(v.militia||v.type!=='worker'||v.order==='attack')&&Math.hypot(v.x-u.x,v.z-u.z)<34);
 const ways=waysTo(g,mark,u.team,party.length?party:[u],Math.min(200,Math.max(60,Math.hypot(u.x-mark.x,u.z-mark.z)+45)));charts.set(mark,{at:g.state.time,team:u.team,ways});return ways;
}
/** Brush heaped against stakes by people who cannot cut them. Dry wood takes it in the end; stone and earth never do. */
const brush=new WeakMap<Building,{at:number;work:number}>();
export function heapBrush(g:Game,u:Unit,wall:Building){
 if(!WALL_TYPES.has(wall.type)||wallMatter(wall)==='stone'||!g.state.fires||u.range>=8||wallBite(u,wall)>=.25||(g.state.forces?.wet??0)>.25)return;
 const b=brush.get(wall),now=g.state.time,work=(b&&now>=b.at&&now-b.at<30?b.work:0)+u.rof;brush.set(wall,{at:now,work});
 if(work>=BREAK_IN.brushSeconds&&igniteBuilding(g,wall,'raid'))brush.delete(wall);
}
type Plan={at:number;wall?:Building;mark:Unit|Building};
const plans=new WeakMap<Unit,Plan>();
/** Can this person walk up to the mark? */
function canReach(g:Game,u:Unit,t:Unit|Building):boolean{
 const half=t.kind==='building'?Math.max(t.w,t.d)/2+1.6:0;
 if(!half)return g.workBoard.connected(g,u.x,u.z,t.x,t.z);
 for(let i=0;i<12;i++){const a=i*Math.PI/6,x=t.x+Math.cos(a)*half,z=t.z+Math.sin(a)*half;if(g.walkable(x,z)&&g.workBoard.connected(g,u.x,u.z,x,z))return true;}
 return false;
}
/** The first thing to break on the best way in: the gap, the wooden gate or the thin stretch, whichever costs least with what these people carry. */
function weakPlace(g:Game,u:Unit,t:Unit|Building):Building|undefined{
 const way=chart(g,u,t)(u);if(way?.wall&&g.interactionSpot(u,way.wall))return way.wall;if(way?.gate)return undefined;
 const near=g.state.buildings.filter(b=>WALLS.includes(b.type)&&b.hp>0&&!b.plannedCost&&!b.gateOpen&&g.isFoe(u.team,b.team)&&Math.hypot(b.x-u.x,b.z-u.z)<=BREAK_IN.reachMetres);if(!near.length)return undefined;
 const busy=new Set<Building>();for(const v of g.state.units)if(v!==u&&v.team===u.team&&v.hp>0&&v.order==='attack'&&isWall(v.target))busy.add(v.target);
 const cost=(b:Building)=>Math.hypot(b.x-u.x,b.z-u.z)+Math.hypot(b.x-t.x,b.z-t.z)*.3+b.hp*(wallMatter(b)==='stone'?8:1)/BREAK_IN.hpPerMetre-(busy.has(b)?BREAK_IN.together:0);
 return near.map(b=>({b,c:cost(b)})).sort((a,b)=>a.c-b.c||a.b.id-b.b.id).slice(0,12).find(p=>!!g.interactionSpot(u,p.b))?.b;
}
/** Can people with these weapons get in at all, in any time worth spending? */
export function noWayIn(g:Game,u:Unit,mark:Unit|Building):boolean{const way=chart(g,u,mark)(u);return !way||!!way.wall&&way.seconds>BREAK_IN.hopelessSeconds;}
/** Standing before a wall these weapons will never break. */
export const barred=(g:Game,u:Unit)=>{const p=plans.get(u);return !!p?.wall&&u.target===p.wall&&p.mark.hp>0&&noWayIn(g,u,p.mark);};
/** Of a host that stands before a town and makes ready. */
const waitsBefore=(g:Game,u:Unit)=>u.host!==undefined&&!!g.state.rivalInvasion?.campaigns.some(c=>c.id===u.host&&c.phase==='siege'&&c.stage==='halt');
/** Called while attacking: may turn the attacker to the wall in the way, or back from it to the mark. True when he stands down instead. */
export function breakIn(g:Game,u:Unit):boolean{
 const p=plans.get(u),t=u.target;if(!t)return false;
 if(p?.wall&&t===p.wall){
  if(waitsBefore(g,u)){u.target=null;u.order='hold';plans.delete(u);return true;}
  if(p.wall.hp>0&&g.state.time<p.at)return false;
  const gone=p.mark.hp<=0,open=!gone&&canReach(g,u,p.mark);
  if(open||p.wall.hp<=0){plans.delete(u);if(!gone){u.target=p.mark;g.invalidateRoute(u);}if(open||gone)return false;}
  else{p.at=g.state.time+BREAK_IN.lookSeconds;return false;}
 }
 const mark=u.target!;if(isWall(mark)||p&&p.mark===mark&&g.state.time<p.at)return false;
 const d=g.attackDistance(u,mark);if(d<=u.range+1)return false; // close enough to strike, over the wall or not
 if(waitsBefore(g,u)&&!canReach(g,u,mark)){u.target=null;u.order='hold';plans.delete(u);return true;} // the general has not given the word yet: nobody runs at the wall by himself
 const next:Plan={at:g.state.time+BREAK_IN.lookSeconds,mark};plans.set(u,next);
 if(canReach(g,u,mark))return false;
 const wall=weakPlace(g,u,mark);if(!wall)return false;
 next.wall=wall;u.target=wall;u.workReason=wall.type==='gate'?'Breaking down the gate':wallMatter(wall)==='stone'&&wallBite(u,wall)<.1?'These weapons barely mark stone':'Breaking through the wall';g.invalidateRoute(u);
 return false;
}
/** For a party on its way to hold a place rather than to wreck it: the wall it must break to get there, or undefined when the way is open (or nothing bars it). */
export function wallTowards(g:Game,u:Unit,mark:Building):Building|undefined{
 const p=plans.get(u);if(p&&p.mark===mark&&g.state.time<p.at&&(!p.wall||p.wall.hp>0))return p.wall;
 const next:Plan={at:g.state.time+BREAK_IN.lookSeconds,mark};plans.set(u,next);
 if(!canReach(g,u,mark))next.wall=p?.mark===mark&&p.wall&&p.wall.hp>0&&!p.wall.gateOpen?p.wall:weakPlace(g,u,mark);
 return next.wall;
}
