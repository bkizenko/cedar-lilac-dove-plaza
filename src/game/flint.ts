/** Where flint really is. It grows as nodules in chalk and limestone; rivers that cut through such rock wash it out and drop it on gravel bars further down.
 *  So it can be picked up beside some rivers, a little again after every flood; it lies loose on slopes of its own rock; and the good beds are under level ground and must be dug from a quarry.
 *  Land without such rock has none: its people work with bone and other stone, or trade. One stock for every people. New worlds only (state.flint); older ones keep knapping it from quarried stone. */
import type {Game} from './sim';
import type {ResourceNode,Unit} from './types';
import {geologyAt} from './mapgen/geology/read';
import {ladderHash} from './ladder/tinLode';
import {isDependent} from './settlement';
import {hasTaskCommitment} from './workCommitments';
import {rivalKnows} from './rivalDevelopment';
import {yearSecondsOf} from './calendarPacing';

export const FLINT={/** the river cuts this near to the rock */cut:45,/** metres over which a river loses the flint it carries */carry:450,/** between bars */bar:70,bars:40,gravel:[4,12],
 slopes:16,slope:[13,24],seams:4,seam:[90,160],apart:45,seamApart:190,/** as far as people go for it */reach:170,quarry:32,/** part of a bar that comes back in a year, and how much faster in flood */back:.35,flood:12,tick:20} as const;
export type FlintGround='gravel'|'slope'|'seam';
/** Read from its size, so that nothing extra is saved. */
export const flintGround=(n:Pick<ResourceNode,'maxAmt'>):FlintGround=>n.maxAmt<=FLINT.gravel[1]?'gravel':n.maxAmt<=FLINT.slope[1]?'slope':'seam';
export const FLINT_WORDS:Record<FlintGround,{name:string;info:string}>={gravel:{name:'Flint gravel',info:'Washed out of chalk upstream · floods bring more'},slope:{name:'Flint nodules',info:'Loose on the chalk slope'},seam:{name:'Flint seam',info:'Good flint under the chalk · needs a quarry beside it'}};
export const flintWorld=(g:Pick<Game,'state'>)=>g.state.flint===1;
type P={x:number;z:number};
const dist=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z);
type World={size:number;waterY:number;rivers?:{pts:P[];w:number}[];mapgen?:Parameters<typeof geologyAt>[0]['mapgen']};
/** Deterministic from the seed, the rock and the rivers. Called last at world creation, so nothing else moves. */
export function placeFlint(ctx:{seed:number;world:World;height:(x:number,z:number)=>number;waterAt:(x:number,z:number)=>number;taken:readonly P[];camps:readonly P[];firstId:number}):{nodes:ResourceNode[];nextId:number}{
 const {world,height,waterAt}=ctx,nodes:ResourceNode[]=[],half=world.size/2-30;let id=ctx.firstId,n=0;const roll=()=>ladderHash(ctx.seed,0xf117,n++)/4294967296;
 const chalk=(x:number,z:number)=>{const r=geologyAt(world,x,z);return !!r&&r.rockName==='limestone';};
 const grade=(x:number,z:number)=>Math.hypot(height(x+3,z)-height(x-3,z),height(x,z+3)-height(x,z-3))/6;
 const cells=new Map<string,P[]>(),key=(x:number,z:number)=>Math.floor(x/16)+':'+Math.floor(z/16);for(const p of ctx.taken){const k=key(p.x,p.z),l=cells.get(k);if(l)l.push(p);else cells.set(k,[p]);}
 const clear=(x:number,z:number,r:number)=>{for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)if(cells.get(key(x+i*16,z+j*16))?.some(p=>Math.hypot(p.x-x,p.z-z)<r))return false;return true;};
 const fits=(x:number,z:number,steep:number)=>Math.abs(x)<half&&Math.abs(z)<half&&height(x,z)>waterAt(x,z)+.25&&grade(x,z)<steep&&clear(x,z,2.6)&&!ctx.camps.some(c=>dist(c,{x,z})<9);
 const add=(x:number,z:number,[lo,hi]:readonly [number,number],part:number,scale:number)=>{const amount=Math.max(lo,Math.min(hi,Math.round(lo+(hi-lo)*part)));nodes.push({id:id++,kind:'flint',x,z,y:height(x,z),amount,maxAmt:amount,regenT:0,rich:1,scale});};
 // gravel bars below every place where a river runs through the rock
 for(const river of world.rivers??[]){if(river.pts.length<2)continue;const a=river.pts[0],b=river.pts[river.pts.length-1],down=height(a.x,a.z)>=height(b.x,b.z)?river.pts:[...river.pts].reverse();let load=0,since:number=FLINT.bar;
  for(let i=1;i<down.length;i++){const p=down[i-1],q=down[i],len=dist(p,q),steps=Math.max(1,Math.ceil(len/12)),ux=(q.x-p.x)/Math.max(1e-6,len),uz=(q.z-p.z)/Math.max(1e-6,len);
   for(let k=0;k<steps;k++){const x=p.x+(q.x-p.x)*k/steps,z=p.z+(q.z-p.z)*k/steps,step=len/steps;since+=step;
    const near=chalk(x,z)||[-1,1].some(s=>chalk(x-uz*FLINT.cut*s,z+ux*FLINT.cut*s));load=near?1:load*Math.exp(-step/FLINT.carry);if(load<.35||since<FLINT.bar||nodes.length>=FLINT.bars)continue;
    const side=roll()<.5?-1:1,level=waterAt(x,z);/* measured from the river itself */bar:for(const s of [side,-side])for(let r=2;r<=14;r+=1.5){const gx=x-uz*s*(river.w/2+r),gz=z+ux*s*(river.w/2+r);if(height(gx,gz)<level+3.2&&height(gx,gz)>level+.2&&fits(gx,gz,.5)){add(gx,gz,FLINT.gravel,load*(.6+.4*roll()),.55);since=0;break bar;}}
   }}}
 // loose nodules where the rock shows on a slope, and beds under level ground of the same rock
 for(const [what,most,apart] of [['slope',FLINT.slopes,FLINT.apart],['seam',FLINT.seams,FLINT.seamApart]] as const){let have=0;const placed:P[]=[];
  for(let t=0;t<900&&have<most;t++){const x=(roll()*2-1)*half,z=(roll()*2-1)*half;if(!chalk(x,z))continue;const s=grade(x,z);if(what==='slope'?s<.12||s>.5:s>.22||height(x,z)<world.waterY+2.5)continue;if(placed.some(p=>dist(p,{x,z})<apart)||!fits(x,z,.55))continue;add(x,z,FLINT[what],roll(),what==='slope'?.7:1.15);placed.push({x,z});have++;}}
 return{nodes,nextId:id};
}
const at=new WeakMap<object,number>();
/** Rivers lay down a little more each year, and much more in flood. */
export function tickFlint(g:Game){
 if(!flintWorld(g))return;const t0=at.get(g.state)??g.state.time;if(!at.has(g.state)){at.set(g.state,t0);return;}const dt=g.state.time-t0;if(dt<FLINT.tick)return;at.set(g.state,g.state.time);
 const part=FLINT.back/yearSecondsOf(g.state)*dt*(g.state.weather==='flood'?FLINT.flood:1);for(const n of g.state.lodes??[])if(n.kind==='flint'&&n.amount<n.maxAmt&&flintGround(n)==='gravel'){const grown=(n.pressure??0)+n.maxAmt*part,whole=Math.floor(grown);n.pressure=grown-whole;/* stones come whole */n.amount=Math.min(n.maxAmt,n.amount+whole);}
}
/** A seam is out of reach of bare hands: somebody must have opened a quarry beside it. */
export const flintOpen=(g:Game,team:number,n:ResourceNode)=>flintGround(n)!=='seam'||g.state.buildings.some(b=>b.team===team&&b.type==='quarry'&&b.hp>0&&g.finished(b)&&dist(b,n)<=FLINT.quarry);
/** The nearest flint these people know of and can take, or undefined. */
export function nearestFlint(g:Game,team:number,from:P=g.campOf(team)):ResourceNode|undefined{
 if(!flintWorld(g))return undefined;const home=g.campOf(team);let best:ResourceNode|undefined,bd=Infinity;
 for(const n of g.state.lodes??[]){if(n.kind!=='flint'||n.amount<1||dist(n,home)>FLINT.reach)continue;const d=dist(n,from);if(d>=bd||!(team===0?g.exploredAt(n.x,n.z):rivalKnows(g,team,n.x,n.z))||!flintOpen(g,team,n)||!g.workBoard.connected(g,from.x,from.z,n.x,n.z)||g.state.units.filter(u=>u.hp>0&&u.node===n&&u.order==='gather').length>=2)continue;best=n;bd=d;}
 return best;
}
const spare=(g:Game,u:Unit)=>u.hp>u.maxHp*.5&&u.type==='worker'&&!u.militia&&!u.prisoner&&!isDependent(g,u)&&!u.jobLock&&!u.stationOnArrival&&!u.emergency&&!u.recalled&&!u.resting&&!u.boat&&!u.expedition&&!u.visit&&!u.trade&&!u.envoy&&!u.scout&&u.buildOrder===undefined&&u.drill==null&&u.escortId===undefined&&!u.carry&&!Object.values(u.itemCargo??{}).some(n=>(n??0)>0)&&!hasTaskCommitment(u)&&['idle','hold','gather'].includes(u.order);
export const fetchingFlint=(g:Game,team:number)=>g.state.units.some(u=>u.team===team&&u.hp>0&&(u.itemCargo?.flint??0)>0||u.team===team&&u.hp>0&&u.order==='gather'&&!!u.node&&'kind' in u.node&&(u.node as {kind:string}).kind==='flint');
/** One person goes for flint. The same errand for a village on Auto and for every rival. */
export function fetchFlint(g:Game,team:number,hands?:readonly Unit[]):boolean{
 if(!flintWorld(g)||fetchingFlint(g,team))return false;const n=nearestFlint(g,team);if(!n)return false;
 const u=(hands??g.state.units.filter(u=>u.team===team&&u.hp>0)).filter(u=>spare(g,u)&&g.workBoard.connected(g,u.x,u.z,n.x,n.z)).sort((a,b)=>Number(a.order==='gather')-Number(b.order==='gather')||dist(a,n)-dist(b,n)||a.id-b.id)[0];if(!u)return false;
 g.interruptMission(u);u.order='gather';u.job='copper';u.jobLock=false;u.node=n;u.tx=n.x;u.tz=n.z;u.gatherT=0;u.workReason='Going for flint';g.invalidateRoute(u);return true;
}
