/** Jars of arrows go with an army. Bowmen setting out from home take a sheaf each from the stores; where they halt they stand the sheaves in jars behind the line, and whoever runs short fills up there.
 *  When they move on the jars go along, and what is left comes back to the stores. Gunners do the same with powder and ball. The same for every people. */
import type {Game} from '../sim';
import type {Unit} from '../types';
import {supplyDrops} from '../campAnchor';
import {registerStateSanitizer,registerTickHook} from '../extensions';
import {QUIVER_RULES,arrowsOf,bowman,giveArrows,gunner} from './quiver';
import {pilesOf,putPile,stockIn} from './piles';

export const JARS={/** arrows in one sheaf */sheaf:24,/** left in the stores for the walls */keep:36,far:60,home:14,together:16,every:2,/** shots from one measure of powder */loads:12,most:24} as const;
type Carrier=Unit&{sheaf?:number};
export const sheafOf=(u:Unit)=>(u as Carrier).sheaf??0;
const set=(u:Unit,n:number)=>{if(n>0)(u as Carrier).sheaf=n;else delete (u as Carrier).sheaf;};
const clock=new WeakMap<object,number>(),stood=new WeakMap<Unit,{x:number;z:number;at:number}>();
export function tickJars(g:Game){
 const now=g.state.time,drops=new Map<number,{x:number;z:number}[]>();
 for(const u of g.state.units){
  const gun=gunner(u);if(!gun&&!bowman(u)||u.hp<=0||u.prisoner||u.boat||u.rout||u.team===3)continue;
  let list=drops.get(u.team);if(!list)drops.set(u.team,list=supplyDrops(g,u.team));if(!list.length)continue;
  const near=(p:{x:number;z:number})=>list!.reduce((m,d)=>Math.min(m,Math.hypot(d.x-p.x,d.z-p.z)),Infinity),here=near(u),t=g.tribe(u.team),s=(t.items??={}) as Record<string,number>;
  // short in the quiver: the sheaf on the back first
  if(sheafOf(u)>0&&arrowsOf(u)<=QUIVER_RULES.low){const n=Math.min(sheafOf(u),QUIVER_RULES.full-arrowsOf(u));giveArrows(u,n);set(u,sheafOf(u)-n);}
  const to=u.order==='attackmove'&&u.attackDestination?u.attackDestination:{x:u.tx,z:u.tz},going=u.order==='move'||u.order==='attackmove';
  if(here<JARS.home){
   if(going&&!sheafOf(u)&&near(to)>JARS.far){if(gun){const m=JARS.sheaf/JARS.loads;if((s.gunpowder??0)>=m+4){s.gunpowder-=m;set(u,JARS.sheaf);}}else if((s.arrows??0)>=JARS.sheaf+JARS.keep){s.arrows-=JARS.sheaf;set(u,JARS.sheaf);}}
   else if(!going&&sheafOf(u)>0){if(gun)s.gunpowder=(s.gunpowder??0)+Math.floor(sheafOf(u)/JARS.loads);else s.arrows=(s.arrows??0)+sheafOf(u);set(u,0);}
   continue;
  }
  if(going){stood.delete(u);
   if(!sheafOf(u)&&Math.hypot(to.x-u.x,to.z-u.z)>25){const p=pilesOf(g).find(p=>p.team===u.team&&stockIn(p,gun)>0&&Math.hypot(p.x-u.x,p.z-u.z)<JARS.together);if(p){const n=Math.min(JARS.sheaf,stockIn(p,gun));if(gun)p.shots-=n;else p.arrows-=n;set(u,n);}}
   continue;}
  if(!sheafOf(u)||here<JARS.far||!['hold','idle','attack'].includes(u.order))continue;
  const w=stood.get(u);if(!w||Math.hypot(w.x-u.x,w.z-u.z)>4||w.at>now){stood.set(u,{x:u.x,z:u.z,at:now});continue;}if(now-w.at<4)continue;
  const n=sheafOf(u);let p=pilesOf(g).find(p=>p.team===u.team&&Math.hypot(p.x-u.x,p.z-u.z)<JARS.together);
  if(!p){if(pilesOf(g).length>=JARS.most)continue;let x=u.x-Math.sin(u.facing)*4,z=u.z-Math.cos(u.facing)*4;if(!g.walkable(x,z)){x=u.x;z=u.z;}p={team:u.team,x,z,arrows:gun?0:n,shots:gun?n:0};putPile(g,p);}else if(gun)p.shots+=n;else p.arrows+=n;
  set(u,0);
 }
 if(g.state.piles?.some(p=>p.arrows<1&&p.shots<1))g.state.piles=g.state.piles.filter(p=>p.arrows>=1||p.shots>=1);
}
registerTickHook('arrowJars',g=>{const due=clock.get(g.state)??0;if(g.state.time<due&&due-g.state.time<=JARS.every)return;clock.set(g.state,g.state.time+JARS.every);tickJars(g);});
registerStateSanitizer('arrowJars',(s:object)=>{for(const u of ((s as Game['state']).units??[]) as Carrier[])if(u.sheaf!==undefined&&!(Number.isFinite(u.sheaf)&&u.sheaf>0&&u.sheaf<=JARS.sheaf))delete u.sheaf;});
