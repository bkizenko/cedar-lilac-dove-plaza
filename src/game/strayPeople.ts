/** Nobody stands for good where they cannot get on. Measured in natural games on 2026-12-24 (seeds 21, 345, 77 and two highland worlds): people stood still for 3.4 to 7.4 of every
 *  hundred seconds they meant to walk, and two thirds of that was not a crowd at all: one person in a pocket between houses or on a steep bank that the walking map counts as cut
 *  off, or one sent to a place no path leads to, asking for the way again every three seconds for up to 44 minutes.
 *  - A goal inside a house or on ground that counts as shut is read as the nearest ground that this walker can really reach.
 *  - Whoever stands in a small pocket climbs out of it, slowly, over ground a body can pass. Never through a wall, a house or water.
 *  - Whoever is sent where no path leads lets the errand go after a while, and the place is left alone for a time. The same for every people. */
import type {Game} from './sim';
import type {Unit} from './types';
import {leaveCamp} from './foragers/camps';
import {isHerding,stopHerding} from './commons';
export const STRAY={/** seconds without getting two and a half metres away */climbAfter:8,letGoAfter:25,/** a herd that keeps to the far side of a cliff, or pasture nobody gets nearer to */chaseAfter:40,metres:2.5,/** cells: smaller is a pocket, and ground worth climbing to is at least this large */pocket:160,open:500,climbMetres:34,climbPace:.45,climbSeconds:40,squeezeAfter:25,squeezeMetres:7,/** still there a minute later: hands and feet, a little further */scrambleAfter:60,scrambleMetres:14,/** looking for a way home this long, then back to work here for a while */homeSeconds:90,homeRest:240,rest:20,/** a place no path leads to is left alone this long */shunSeconds:240,shunCell:16,cliffSeconds:1500} as const;
const R=STRAY;
type Way={x:number;z:number;until:number;squeeze?:true};
type Stay={x:number;z:number;since:number;last:number;climb?:Way;nextClimb:number;dropped?:number};
const stays=new WeakMap<Unit,Stay>(),sizes=new WeakMap<Int32Array,Int32Array>(),shunned=new WeakMap<Game['state'],Map<string,number>>();
function regionSizes(g:Game):{labels:Int32Array;size:Int32Array}{
 const labels=g.workBoard.labelsFor(g);let size=sizes.get(labels);if(!size){let top=0;for(let i=0;i<labels.length;i++)if(labels[i]>top)top=labels[i];size=new Int32Array(top+1);for(let i=0;i<labels.length;i++)size[labels[i]]++;size[0]=0;sizes.set(labels,size);}
 return{labels,size};
}
const cellOf=(g:Game,n:number,x:number,z:number)=>{const half=g.world.size/2,c=(v:number)=>Math.max(0,Math.min(n-1,Math.floor((v+half)/g.world.size*n)));return c(z)*n+c(x);};
/** The walkable cell nearest a goal that this walker's own ground reaches, within `reach` cells; -1 when there is none. */
export function reachableCellNear(g:Game,u:{x:number;z:number},tx:number,tz:number,reach=7):number{
 const {labels}=regionSizes(g),n=Math.round(Math.sqrt(labels.length)),mine=g.workBoard.componentAt(g,u.x,u.z);if(!mine)return -1;const goal=cellOf(g,n,tx,tz),gx=goal%n,gz=Math.floor(goal/n);let best=-1,d=Infinity;
 for(let k=-reach;k<=reach;k++)for(let i=-reach;i<=reach;i++){const x=gx+i,z=gz+k,e=i*i+k*k;if(e>=d||x<0||z<0||x>=n||z>=n||labels[z*n+x]!==mine)continue;d=e;best=z*n+x;}
 return best;
}
/** Called for every step somebody took towards a goal without arriving. Seconds they have been on this one spot. */
export function noteStay(g:Game,u:Unit):number{
 const now=g.state.time,s=stays.get(u);if(!s){stays.set(u,{x:u.x,z:u.z,since:now,last:now,nextClimb:0});return 0;}
 if(now-s.last>3||Math.hypot(u.x-s.x,u.z-s.z)>R.metres){s.x=u.x;s.z=u.z;s.since=now;}s.last=now;return now-s.since;
}
/** How long this person has been on one spot while trying to walk; 0 when they are getting on. */
export const stayedFor=(g:Game,u:Unit)=>{const s=stays.get(u);return s&&g.state.time-s.last<=3?s.last-s.since:0;};
/** Way out of a pocket, or null when the walker is on open ground or nothing better can be reached. */
function wayOut(g:Game,u:Unit,stayed:number):Way|null{
 const {labels,size}=regionSizes(g),n=Math.round(Math.sqrt(labels.length)),cell=g.world.size/n,half=g.world.size/2,here=cellOf(g,n,u.x,u.z),mine=labels[here];
 // on a large piece of ground, but where they are going lies on another: only up or down to that one. Not for those who come to fight: a cliff is part of a town's wall.
 let aim=0;if(mine&&size[mine]>=R.pocket){if(u.team===3||u.order==='attack'||u.order==='attackmove'||u.type!=='worker'&&!u.militia)return null;aim=regionBeside(labels,n,cellOf(g,n,u.tx,u.tz));if(!aim||aim===mine||size[aim]<R.open)return null;}
 const r=Math.ceil(R.climbMetres/cell),cx=here%n,cz=Math.floor(here/n),list:{x:number;z:number;d:number}[]=[];
 for(let k=-r;k<=r;k++)for(let i=-r;i<=r;i++){const x=cx+i,z=cz+k;if(x<0||z<0||x>=n||z>=n)continue;const l=labels[z*n+x];if(!l||(aim?l!==aim:size[l]<R.open))continue;const px=-half+(x+.5)*cell,pz=-half+(z+.5)*cell,d=Math.hypot(px-u.x,pz-u.z);if(d<=R.climbMetres)list.push({x:px,z:pz,d});}
 list.sort((a,b)=>a.d-b.d);const tried=new Set<number>();
 for(const p of list){const turn=Math.round(Math.atan2(p.x-u.x,p.z-u.z)/(Math.PI/12));if(tried.has(turn))continue;tried.add(turn);
  let probe:Unit=u,ok=true;const steps=Math.max(1,Math.ceil(p.d/.4));for(let i=1;i<=steps&&ok;i++){const x=u.x+(p.x-u.x)*i/steps,z=u.z+(p.z-u.z)*i/steps;if(!g.canStep(probe,x,z)||wallAt(g,u,x,z))ok=false;else probe={...u,x,z,y:g.travelHeight(x,z)};}
  if(ok)return{x:p.x,z:p.z,until:g.state.time+R.climbSeconds+p.d};if(tried.size>=24)break;}
 // wedged between two of our own houses: they squeeze out by the shortest way, never through a wall, a gate or somebody else's house
 if(stayed>=R.squeezeAfter)for(const p of list.slice(0,60)){if(p.d>(stayed>=R.scrambleAfter?R.scrambleMetres:R.squeezeMetres))break;let ok=true;const steps=Math.ceil(p.d/.4);for(let i=1;i<=steps&&ok;i++)ok=loose(g,u,u.x+(p.x-u.x)*i/steps,u.z+(p.z-u.z)*i/steps);if(ok)return{x:p.x,z:p.z,until:g.state.time+15,squeeze:true};}
 return null;
}
/** The piece of ground a place stands on, or lies beside; 0 for none. */
function regionBeside(labels:Int32Array,n:number,cell:number):number{
 const cx=cell%n,cz=Math.floor(cell/n);for(let r=0;r<=3;r++)for(let k=-r;k<=r;k++)for(let i=-r;i<=r;i++){if(Math.max(Math.abs(i),Math.abs(k))!==r)continue;const x=cx+i,z=cz+k;if(x>=0&&z>=0&&x<n&&z<n&&labels[z*n+x])return labels[z*n+x];}return 0;
}
/** Sections of a wall stand shoulder to shoulder: nobody slips between them. */
const wallAt=(g:Game,u:Unit,x:number,z:number)=>g.state.buildings.some(b=>(b.type==='palisade'||b.type==='stonewall'||b.type==='gate')&&b.hp>0&&Math.abs(b.x-x)<b.w*.5+u.r&&Math.abs(b.z-z)<b.d*.5+u.r&&g.solidBuilding(b));
/** Nothing built stands on the straight way to a place, and no wall. */
export function openLine(g:Game,u:Unit,p:{x:number;z:number}):boolean{const d=Math.hypot(p.x-u.x,p.z-u.z),n=Math.max(1,Math.ceil(d/.5));for(let i=1;i<=n;i++){const x=u.x+(p.x-u.x)*i/n,z=u.z+(p.z-u.z)*i/n;if(wallAt(g,u,x,z)||g.state.buildings.some(b=>b.hp>0&&Math.abs(b.x-x)<b.w*.4+u.r&&Math.abs(b.z-z)<b.d*.4+u.r&&g.solidBuilding(b)))return false;}return true;}
const homing=new WeakMap<Unit,number>();
/** Cut off from every home of their people: they climb back if a way can be found, and otherwise get on with their work here and try again later. True while they look. */
export function seekWayHome(g:Game,u:Unit,dt:number,home:{x:number;z:number}):boolean{
 const now=g.state.time;let from=homing.get(u);if(from===undefined||now-from>R.homeSeconds+R.homeRest||now<from-R.homeRest)homing.set(u,from=now);if(now-from>R.homeSeconds)return false;
 u.tx=home.x;u.tz=home.z;u.workReason='Cut off here. Looking for a way home';climbOut(g,u,dt,noteStay(g,u));return true;
}
function loose(g:Game,u:Unit,x:number,z:number):boolean{
 if(!g.withinWorld(x,z,1)||g.travelHeight(x,z)<g.waterAt(x,z)+.12)return false;
 return !g.state.buildings.some(b=>b.hp>0&&(b.team!==u.team||b.type==='palisade'||b.type==='stonewall'||b.type==='gate')&&Math.abs(b.x-x)<b.w*.4+u.r&&Math.abs(b.z-z)<b.d*.4+u.r&&g.solidBuilding(b));
}
/** One step out of a pocket. True while the climb goes on, instead of the ordinary step. */
export function climbOut(g:Game,u:Unit,dt:number,stayed:number):boolean{
 const s=stays.get(u);if(!s||u.boat||u.haulage==='canoe'||u.hullRecovery)return false;const now=g.state.time;
 if(!s.climb&&stayed>=R.climbAfter&&now>=s.nextClimb){s.nextClimb=now+R.rest;s.climb=wayOut(g,u,stayed)??undefined;if(s.climb)g.paths.delete(u.id);}
 const w=s.climb;if(!w)return false;const dx=w.x-u.x,dz=w.z-u.z,d=Math.hypot(dx,dz);
 if(d<.5||now>w.until){delete s.climb;s.since=now;s.x=u.x;s.z=u.z;g.paths.delete(u.id);return false;}
 const step=Math.min(d,g.travelSpeed(u)*R.climbPace*dt),x=u.x+dx/d*step,z=u.z+dz/d*step;if(w.squeeze?!loose(g,u,x,z):!g.canStep(u,x,z)){delete s.climb;return false;}
 u.vx=(x-u.x)/dt;u.vz=(z-u.z)/dt;u.x=x;u.z=z;u.y=g.travelHeight(x,z);u.facing=Math.atan2(dx,dz);u.stride+=step*3.6;u.stuckT=0;return true;
}
const key=(team:number,x:number,z:number)=>`${team}:${Math.round(x/R.shunCell)},${Math.round(z/R.shunCell)}`;
/** Did somebody of this people lately find that no path leads there? */
export const noPathThere=(g:Game,team:number,p:{x:number;z:number})=>(shunned.get(g.state)?.get(key(team,p.x,p.z))??-1)>g.state.time;
/** One thing nobody could get at (a stone on a ledge, a workplace built in): the whole people leaves it alone for a while, not only the one who tried. */
const nodeKey=(team:number,id:number)=>`n${team}:${id}`;
/** The second person who fails, not the first: one alone may have come from a bad side. */
export function shunNode(g:Game,team:number,id:number,by:number,/** a tree or stone on ground that is shut on the map: it will not move, so once is enough and for long */fixed=false){let m=shunned.get(g.state);if(!m)shunned.set(g.state,m=new Map());const k=nodeKey(team,id);if(fixed){m.set(k,g.state.time+R.cliffSeconds);return;}const first=firstTry.get(g.state)??new Map<string,{by:number;at:number}>(),was=first.get(k);firstTry.set(g.state,first);if(!was||was.by===by||g.state.time-was.at>R.shunSeconds){first.set(k,{by,at:g.state.time});return;}first.delete(k);m.set(k,g.state.time+R.shunSeconds);}
const firstTry=new WeakMap<Game['state'],Map<string,{by:number;at:number}>>();
export const nodeShunned=(g:Game,team:number,id:number)=>(shunned.get(g.state)?.get(nodeKey(team,id))??-1)>g.state.time;
/** This one, or the whole people, could not get at it a little while ago. */
export const leftAlone=(g:Game,u:Unit,id:number)=>u.blockedTask===id&&(u.retryWorkAt||0)>g.state.time||nodeShunned(g,u.team,id);
/** Long on one spot with no way to where they are going. */
export const cutOff=(g:Game,u:Unit)=>{const r=g.paths.get(u.id);return stayedFor(g,u)>=R.letGoAfter&&!!r?.failed&&!r.points.length&&!g.workBoard.connected(g,u.x,u.z,u.tx,u.tz);};
/** Nothing leads there: let it go. Orders the player gave by hand, traders with goods, envoys and soldiers keep theirs. */
export function letGo(g:Game,u:Unit,stayed:number):boolean{
 if(stayed<R.letGoAfter||u.type!=='worker'||u.prisoner||u.recalled||u.emergency||u.boat||u.tradeNeedsId!==undefined||u.coastalVoyageId!==undefined||u.envoy||u.trade||u.visit||u.foundingJourney||u.stationOnArrival||u.order==='attack'||u.order==='attackmove'||u.team===0&&u.selected)return false;
 const r=g.paths.get(u.id),errand=u.seasonCampId!==undefined||isHerding(u),chase=errand&&stayed>=R.chaseAfter,apart=!!r?.failed&&!r.points.length&&!g.workBoard.connected(g,u.x,u.z,u.tx,u.tz);if(!apart&&!chase)return false;
 const s=stays.get(u)!;if(s.dropped!==undefined&&g.state.time-s.dropped<R.letGoAfter)return false;s.dropped=g.state.time;s.since=g.state.time;
 let m=shunned.get(g.state);if(!m)shunned.set(g.state,m=new Map());if(m.size>400)for(const [k,t] of m)if(t<g.state.time)m.delete(k);m.set(key(u.team,u.tx,u.tz),g.state.time+R.shunSeconds);
 if(u.seasonCampId!==undefined)leaveCamp(g,u);stopHerding(u);
 if(u.order!=='build'&&u.order!=='return')g.interruptMission(u);
 u.node=null;u.target=null;u.order=u.carry>0?'return':g.state.autoWorkEnabled===false&&u.team===0?'hold':'idle';u.workReason=apart?'No path leads there. Finding other work':'Getting no nearer. Finding other work';g.paths.delete(u.id);g.invalidateRoute(u);return true;
}
