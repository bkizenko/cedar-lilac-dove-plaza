/** A town hall once begun is finished. Whoever laid it out, if nobody has worked on it for a while and people can get there, a crew goes and builds; if it cannot be built, the player hears the one reason.
 *  Every people alike. A plan the player paused is left alone. */
import type {Game} from './sim';
import type {Building,Unit} from './types';
import {isDependent,reserveSeconds} from './settlement';
import {availableToPlanner} from './workCommitments';
import {orderConstruction} from './construction';
export const HALL_PLANS={every:20,/** nobody there this long */idle:45,crew:4,/** food in store before hands are spared */larder:150,/** settlers put up with less */settlersLarder:45,tellEvery:240} as const;
const next=new WeakMap<object,number>(),left=new WeakMap<object,Map<number,{since:number;told:number}>>();
/** really at it, or on the way: a name in the site's queue does not count while its owner is off hunting */
const on=(u:Unit,b:Building)=>u.buildOrder===b.id||u.node===b||(u.sitePreparationId===b.id||!!u.constructionQueue&&!u.constructionQueue.paused&&u.constructionQueue.sites.includes(b.id))&&(u.order!=='gather'&&u.order!=='idle'&&u.order!=='hold'||u.order==='gather'&&!!u.node&&Math.hypot(u.node.x-b.x,u.node.z-b.z)<Math.max(b.w,b.d)/2+12);
/** the families who came to live here: it is their home, so they finish it whether or not Auto work is on */
const settler=(g:Game,u:Unit,b:Building)=>u.homeHall===b.id&&u.type==='worker'&&!isDependent(g,u)&&!u.militia&&!u.prisoner&&!u.boat&&!u.emergency&&!u.resting&&!u.shelterId&&!u.recalled&&!u.expedition&&!u.scout&&!u.envoy&&!u.trade&&!u.foundingJourney&&!u.carry&&(!u.constructionQueue||u.constructionQueue.paused||u.constructionQueue.sites[0]===b.id)&&u.buildOrder===undefined&&['idle','hold','gather'].includes(u.order);
function send(g:Game,b:Building,crew:Unit[]){
 for(const u of crew){if(u.constructionQueue?.paused||u.constructionQueue?.sites[0]===b.id)delete u.constructionQueue;u.jobLock=false;}
 if(b.team===0){const said=g.state.banner,till=g.state.bannerT,ok=orderConstruction(g,b,crew);g.state.banner=said;g.state.bannerT=till;return ok;}
 for(const u of crew){g.interruptMission(u);u.order='build';u.node=b;u.job=null;u.target=null;u.workReason='Finishing the new town hall';g.invalidateRoute(u);}
 g.workBoard.reset();return true;
}
export function tickHallPlans(g:Game){
 const now=g.state.time;if((next.get(g.state)??0)>now)return;next.set(g.state,now+HALL_PLANS.every);let m=left.get(g.state);if(!m)left.set(g.state,m=new Map());
 for(const b of g.state.buildings){
  if(b.type!=='townhall'||b.hp<=0||b.team===3||g.finished(b)){m.delete(b.id);continue;}
  const people=g.state.units.filter(u=>u.team===b.team&&u.hp>0);
  if(b.planPaused||b.sitePreparation?.paused){m.delete(b.id);continue;}
  // settlers already there, or back from carrying the cleared logs, take the work up again at once
  if(reserveSeconds(g,b.team)>=HALL_PLANS.settlersLarder){
   const busy=people.filter(u=>on(u,b)).length,ready=people.filter(u=>settler(g,u,b)&&!on(u,b)).slice(0,Math.max(0,HALL_PLANS.crew-busy)).filter(u=>g.workBoard.connected(g,u.x,u.z,b.x+b.w/2+2,b.z)||!!g.interactionSpot(u,b));
   if(ready.length&&(!b.plannedCost||g.canAfford(b.team,b.plannedCost))){send(g,b,ready);m.delete(b.id);continue;}
  }
  if(people.some(u=>on(u,b)||u.foundingJourney&&Math.hypot(u.foundingJourney.x-b.x,u.foundingJourney.z-b.z)<20)){m.delete(b.id);continue;}
  let w=m.get(b.id);if(!w)m.set(b.id,w={since:now,told:-Infinity});if(now-w.since<HALL_PLANS.idle)continue;
  const tell=(why:string)=>{if(b.team===0&&now-w!.told>=HALL_PLANS.tellEvery){w!.told=now;g.banner('The new town hall is waiting: '+why+'.',6);}};
  if(b.team===0&&g.state.autoWorkEnabled===false){tell('nobody has been sent to build it');continue;}
  if(b.plannedCost&&!g.canAfford(b.team,b.plannedCost)){const t=g.tribe(b.team),lack=(['wood','stone','copper','iron'] as const).filter(k=>(b.plannedCost![k]||0)>(t[k]||0)).map(k=>`${Math.ceil((b.plannedCost![k]||0)-(t[k]||0))} more ${k==='wood'?'logs':k}`);tell('it needs '+(lack.join(' and ')||'more goods'));continue;}
  if(reserveSeconds(g,b.team)<HALL_PLANS.larder){tell('everyone is busy finding food');continue;}
  const free=people.filter(u=>u.type==='worker'&&!u.militia&&!u.prisoner&&!u.boat&&!isDependent(g,u)&&availableToPlanner(u)).sort((a,c)=>Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(c.x-b.x,c.z-b.z)),near=free.filter(u=>g.workBoard.connected(g,u.x,u.z,b.x+b.w/2+2,b.z)||!!g.interactionSpot(u,b)).slice(0,Math.min(HALL_PLANS.crew,Math.max(1,Math.floor(people.length/4))));
  if(!near.length){tell(free.length?'nobody can walk there':'nobody is free to build it');continue;}
  if(send(g,b,near))w.since=now;
 }
}
