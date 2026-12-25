/** Open grass that belongs to nobody. One sward under every herd: what one people's goats eat, another's cannot. Cropped ground grows back slowly, and
 *  ground eaten to the root far more slowly, so a herd that stays too long ruins its own pasture. Only grazed ground is remembered; all else is full.
 *  Herders are real people who walk out with the animals by day. */
import type {Game} from './sim';
import type {Unit} from './types';
import {soilQuality,climateAt} from './ecology';
import {PEN_RULES} from './penGeometry';
import {isRivalTeam} from './factions';
import {isDependent} from './settlement';
import {availableToPlanner} from './workCommitments';
import {noPathThere} from './strayPeople';
import {societyRelation,nudgeSocietyRelation} from './societyRelations';

export const COMMONS={cell:24,/** below this the roots are hurt */bare:.15,/** how slowly hurt ground heals */hurt:.35,/** mean of the four seasons */season:.59,/** leave ground when this little is left */leave:.2,/** head one herder keeps together */headPerHerder:20,reach:150,/** as near another people's hall as this, the grass is theirs */theirs:85,/** standing given up for a day's trespass */quarrel:.015,quarrelEvery:60,remembered:4000} as const;
export type CommonsState={v:1;cells:Record<string,[number,number]>};
type P={x:number;z:number};
const at=(x:number,z:number)=>({i:Math.floor(x/COMMONS.cell),k:Math.floor(z/COMMONS.cell)}),centre=(i:number,k:number)=>({x:(i+.5)*COMMONS.cell,z:(k+.5)*COMMONS.cell});
/** Food the ground holds for grazers when it is full. The land does not change, so it is measured once. */
const measured=new WeakMap<object,Map<string,number>>();
function full(g:Game,i:number,k:number):number{
 let m=measured.get(g.world);if(!m)measured.set(g.world,m=new Map());const key=i+':'+k,old=m.get(key);if(old!==undefined)return old;
 let sum=0;for(const [a,b] of [[.25,.25],[.75,.25],[.25,.75],[.75,.75]]){const x=(i+a)*COMMONS.cell,z=(k+b)*COMMONS.cell;if(!g.walkable(x,z)||g.height(x,z)<g.waterAt(x,z)+.3||Math.hypot(g.height(x+1,z)-g.height(x-1,z),g.height(x,z+1)-g.height(x,z-1))>2*PEN_RULES.maximumGrade)continue;sum+=soilQuality(g,x,z)*.5+climateAt(g,x,z,0,'clear').humidity*.5;}
 const v=sum/4*COMMONS.cell**2*PEN_RULES.biomassFoodPerSquareMetre;m.set(key,v);return v;
}
function level(g:Game,key:string):number{const c=g.state.commons?.cells[key];if(!c)return 1;const rate=PEN_RULES.springRegrowthPerSecond*COMMONS.season;let [n,t]=c,dt=Math.max(0,g.state.time-t);
 if(n<COMMONS.bare){const need=(COMMONS.bare-n)/(rate*COMMONS.hurt);if(dt<need)return n+dt*rate*COMMONS.hurt;n=COMMONS.bare;dt-=need;}return Math.min(1,n+dt*rate);}
/** Share of its grass a place still has, 0..1. */
export const grassAt=(g:Game,x:number,z:number)=>{const {i,k}=at(x,z);return level(g,i+':'+k);};
/** Food standing on the ground here. */
export const grassFood=(g:Game,x:number,z:number)=>{const {i,k}=at(x,z);return level(g,i+':'+k)*full(g,i,k);};
/** Animals eat here; returns what they found. */
export function eatGrass(g:Game,x:number,z:number,need:number):number{
 const {i,k}=at(x,z),key=i+':'+k,cap=full(g,i,k);if(cap<=0||need<=0)return 0;const n=level(g,key),eaten=Math.min(need,n*cap),s=g.state.commons??={v:1,cells:{}};
 s.cells[key]=[n-eaten/cap,g.state.time];const keys=Object.keys(s.cells);if(keys.length>COMMONS.remembered)for(const q of keys)if(level(g,q)>=.999)delete s.cells[q];return eaten;
}
/** Whose ground a place is taken to be: the nearest hall, if it is near. */
function owner(g:Game,p:P,team:number):number|undefined{const d=(t:number)=>{const h=g.campOf(t);return Math.hypot(h.x-p.x,h.z-p.z);};let best:number|undefined,bd:number=COMMONS.theirs;for(const t of g.state.tribes)if(t.id!==team&&t.id!==3&&t.alive&&d(t.id)<bd){bd=d(t.id);best=t.id;}return best!==undefined&&bd<d(team)?best:undefined;}
/** The best grass a herd can be driven to and back from in a day. A people keeps off a neighbour's ground until its own is worn, and a friend's longer than an enemy's. */
export function pastureFor(g:Game,team:number,taken:readonly P[]=[]):P|undefined{
 const home=g.campOf(team),h=at(home.x,home.z),r=Math.ceil(COMMONS.reach/COMMONS.cell);let best:P|undefined,top=0;
 const built=new Set<string>();for(const b of g.state.buildings)if(b.hp>0){const c=at(b.x,b.z);built.add(c.i+':'+c.k);}
 for(let i=h.i-r;i<=h.i+r;i++)for(let k=h.k-r;k<=h.k+r;k++){const p=centre(i,k),d=Math.hypot(p.x-home.x,p.z-home.z),key=i+':'+k;if(d>COMMONS.reach||built.has(key)||taken.some(t=>Math.hypot(t.x-p.x,t.z-p.z)<COMMONS.cell))continue;
  const n=level(g,key);if(n<COMMONS.leave*1.5)continue;let x=n*full(g,i,k)*(1-.6*d/COMMONS.reach);const o=x>top?owner(g,p,team):undefined;if(o!==undefined)x*=g.isFoe(team,o)?.6:.35-.2*societyRelation(g,team,o).trust;if(x>top&&!noPathThere(g,team,p)&&g.workBoard.connected(g,home.x,home.z,p.x,p.z)){top=x;best=p;}}
 return best;
}
type Herder=Unit&{herdWork?:{x:number;z:number}};
const quarrels=new WeakMap<object,Map<string,number>>();
/** Send herders out for so many head, and let what they have with them graze. Returns the share of the herd's hunger that was met. */
export function grazeHerd(g:Game,team:number,head:number,dt:number):number{
 const day=!g.isNight(),mine=g.state.units.filter(u=>u.team===team&&u.hp>0) as Herder[],out=mine.filter(u=>u.herdWork),want=head>0?Math.ceil(head/COMMONS.headPerHerder):0;
 if(!day||!want){for(const u of out)stopHerding(u);return want?1:0;}
 for(const u of out.slice(want))stopHerding(u);
 const spots=out.slice(0,want).map(u=>u.herdWork!);
 for(const w of spots)if(grassAt(g,w.x,w.z)<COMMONS.leave){const p=pastureFor(g,team,spots);if(p){w.x=p.x;w.z=p.z;}}
 if(spots.length<want){const home=g.campOf(team),u=mine.filter(u=>u.type==='worker'&&!u.militia&&!u.prisoner&&!u.boat&&!isDependent(g,u)&&u.hp>u.maxHp*.5&&availableToPlanner(u)).sort((a,b)=>Number(a.job==='food')-Number(b.job==='food')||Math.hypot(a.x-home.x,a.z-home.z)-Math.hypot(b.x-home.x,b.z-home.z)||a.id-b.id)[0],p=u&&pastureFor(g,team,spots);
  if(u&&p){g.interruptMission(u);u.herdWork={x:p.x,z:p.z};u.node=null;u.target=null;spots.push(u.herdWork);}}
 let met=0;for(const u of mine)if(u.herdWork&&Math.hypot(u.x-u.herdWork.x,u.z-u.herdWork.z)<COMMONS.cell){const need=Math.min(COMMONS.headPerHerder,head)*PEN_RULES.feedPerAnimalSecond*dt;met+=need>0?eatGrass(g,u.herdWork.x,u.herdWork.z,need)/need:1;trespass(g,team,u.herdWork);}
 return Math.min(1,met/want);
}
function trespass(g:Game,team:number,p:P){const o=owner(g,p,team);if(o===undefined||g.isFoe(team,o))return;let m=quarrels.get(g.state);if(!m)quarrels.set(g.state,m=new Map());const key=team+':'+o,due=m.get(key)??0;if(g.state.time<due)return;m.set(key,g.state.time+COMMONS.quarrelEvery);nudgeSocietyRelation(g,o,team,{grievance:COMMONS.quarrel,trust:-COMMONS.quarrel/2});if(o===0&&due<g.state.time-600)g.banner(`${g.tribe(team).name} are grazing their animals on your grass.`,6);}
export const isHerding=(u:Unit)=>(u as Herder).herdWork!==undefined;
export function stopHerding(u:Unit){const h=u as Herder;if(!h.herdWork)return;delete h.herdWork;u.order='idle';}
/** The herder walks out and stays with the animals. */
export function herderAI(g:Game,u:Unit):boolean{
 const w=(u as Herder).herdWork;if(!w)return false;if(!isRivalTeam(u.team)||u.prisoner||u.emergency||u.recalled||g.isNight()){stopHerding(u);return false;}
 const d=Math.hypot(u.x-w.x,u.z-w.z);u.node=null;u.target=null;if(d>6){u.order='move';if(Math.hypot(u.tx-w.x,u.tz-w.z)>4){const p=g.nearestWalk(u,w.x,w.z);if(!p){stopHerding(u);return false;}u.tx=p.x;u.tz=p.z;}u.workReason='Driving the herd to grass';}else{u.order='hold';u.workReason='Watching the herd graze';}return false;
}
export function validCommons(v:unknown):v is CommonsState{const s=v as CommonsState;return !!s&&s.v===1&&!!s.cells&&typeof s.cells==='object'&&Object.entries(s.cells).every(([k,c])=>/^-?\d+:-?\d+$/.test(k)&&Array.isArray(c)&&c.length===2&&c.every(Number.isFinite)&&c[0]>=0&&c[0]<=1);}
