/** A town hall once begun is finished. Whoever laid it out, if nobody has worked on it for a while and people can get there, a crew goes and builds; if it cannot be built, the player hears the one reason.
 *  Every people alike. A plan the player paused is left alone. */
import type {Game} from './sim';
import type {Building,Unit} from './types';
import {isDependent,reserveSeconds} from './settlement';
import {availableToPlanner} from './workCommitments';
import {orderConstruction} from './construction';
export const HALL_PLANS={every:20,/** nobody there this long */idle:45,crew:4,/** food in store before hands are spared */larder:150,tellEvery:240} as const;
const next=new WeakMap<object,number>(),left=new WeakMap<object,Map<number,{since:number;told:number}>>();
const on=(u:Unit,b:Building)=>u.buildOrder===b.id||u.node===b||u.sitePreparationId===b.id||!!u.constructionQueue?.sites.includes(b.id);
export function tickHallPlans(g:Game){
 const now=g.state.time;if((next.get(g.state)??0)>now)return;next.set(g.state,now+HALL_PLANS.every);let m=left.get(g.state);if(!m)left.set(g.state,m=new Map());
 for(const b of g.state.buildings){
  if(b.type!=='townhall'||b.hp<=0||b.team===3||g.finished(b)){m.delete(b.id);continue;}
  const people=g.state.units.filter(u=>u.team===b.team&&u.hp>0);
  if(b.planPaused||b.sitePreparation?.paused||people.some(u=>on(u,b)||u.foundingJourney&&Math.hypot(u.foundingJourney.x-b.x,u.foundingJourney.z-b.z)<20)){m.delete(b.id);continue;}
  let w=m.get(b.id);if(!w)m.set(b.id,w={since:now,told:-Infinity});if(now-w.since<HALL_PLANS.idle)continue;
  const tell=(why:string)=>{if(b.team===0&&now-w!.told>=HALL_PLANS.tellEvery){w!.told=now;g.banner('The new town hall is waiting: '+why+'.',6);}};
  if(b.team===0&&g.state.autoWorkEnabled===false){tell('nobody has been sent to build it');continue;}
  if(b.plannedCost&&!g.canAfford(b.team,b.plannedCost)){const t=g.tribe(b.team),lack=(['wood','stone','copper','iron'] as const).filter(k=>(b.plannedCost![k]||0)>(t[k]||0)).map(k=>`${Math.ceil((b.plannedCost![k]||0)-(t[k]||0))} more ${k==='wood'?'logs':k}`);tell('it needs '+(lack.join(' and ')||'more goods'));continue;}
  if(reserveSeconds(g,b.team)<HALL_PLANS.larder){tell('everyone is busy finding food');continue;}
  const free=people.filter(u=>u.type==='worker'&&!u.militia&&!u.prisoner&&!u.boat&&!isDependent(g,u)&&availableToPlanner(u)).sort((a,c)=>Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(c.x-b.x,c.z-b.z)),near=free.filter(u=>g.workBoard.connected(g,u.x,u.z,b.x+b.w/2+2,b.z)||!!g.interactionSpot(u,b)).slice(0,Math.min(HALL_PLANS.crew,Math.max(1,Math.floor(people.length/4))));
  if(!near.length){tell(free.length?'nobody can walk there':'nobody is free to build it');continue;}
  if(b.team===0){if(orderConstruction(g,b,near))w.since=now;}
  else{for(const u of near){g.interruptMission(u);u.order='build';u.node=b;u.job=null;u.target=null;u.workReason='Finishing the new town hall';g.invalidateRoute(u);}g.workBoard.reset();w.since=now;}
 }
}
