/** Back to work. Whatever pulled a person away (a boar, a raid, the horn, a road that led nowhere), it ends: once nothing is happening to them they return to their own trade.
 *  One clock for every people. A post the player gave ("stay here", a locked job, a guard, a drill) is never touched. */
import type {Game} from './sim';
import type {Unit} from './types';
import {isDependent} from './settlement';
import {availableToPlanner,hasTaskCommitment} from './workCommitments';

export const BACK={/** seconds between looks */every:4,/** standing about this long, a person is put to work */idle:20,/** with the horn silent and no foe near for this long, the call is over */calm:30,foe:70,/** seconds idle before the player hears of it, when Auto work is off */tell:60,tellEvery:180} as const;
type Seen={x:number;z:number;since:number;calm:number};
const seen=new WeakMap<object,Map<number,Seen>>(),next=new WeakMap<object,{at:number;told:number}>();
const posted=(u:Unit)=>!!(u.jobLock||u.stationOnArrival||u.standingGuard||u.militia||u.drill!=null||u.prisoner||u.boat||u.resting||u.shelterId||u.playerTactical||u.escortId!==undefined);
/** How many of a people's grown, free hands are doing nothing, and since when the longest has. */
export function idleHands(g:Game,team:number):{count:number;longest:number;ids:number[]}{const m=seen.get(g.state);let count=0,longest=0;const ids:number[]=[];if(m)for(const u of g.state.units){if(u.team!==team||u.hp<=0||u.type!=='worker'||posted(u))continue;const s=m.get(u.id);if(!s||s.since<0)continue;const n=g.state.time-s.since;if(n>=BACK.idle){count++;ids.push(u.id);longest=Math.max(longest,n);}}return{count,longest,ids};}
export function tickBackToWork(g:Game){
 let n=next.get(g.state);if(!n)next.set(g.state,n={at:0,told:-Infinity});const now=g.state.time;if(now<n.at)return;n.at=now+BACK.every;
 let m=seen.get(g.state);if(!m)seen.set(g.state,m=new Map());const live=new Set<number>(),foes=g.state.units.filter(u=>u.hp>0&&(u.team===3||u.militia||u.type!=='worker')&&!u.prisoner);
 for(const u of g.state.units){
  if(u.hp<=0||u.team===3||u.type!=='worker'||posted(u)||isDependent(g,u)){continue;}
  live.add(u.id);let s=m.get(u.id);if(!s)m.set(u.id,s={x:u.x,z:u.z,since:-1,calm:now});
  if(foes.some(f=>f.team!==u.team&&g.isFoe(u.team,f.team)&&Math.hypot(f.x-u.x,f.z-u.z)<BACK.foe))s.calm=now;
  // the horn has stopped, the danger has gone, yet nobody told this one
  if(u.emergency&&now>u.emergency.until+BACK.calm&&now-s.calm>BACK.calm){u.job=u.emergency.job;u.jobLock=u.emergency.jobLock;u.emergency=undefined;u.order=u.carry>0?'return':'idle';u.target=null;u.node=null;u.workReason='The danger is past — back to work';}
  const moved=Math.hypot(u.x-s.x,u.z-s.z)>1.5,busy=moved||u.order==='build'||u.order==='trade'||u.order==='explore'||u.order==='attack'||u.order==='attackmove'||u.order==='gather'&&u.node!=null||hasTaskCommitment(u)||!!u.emergency;
  s.x=u.x;s.z=u.z;if(busy||g.isNight()){s.since=-1;continue;}
  if(s.since<0){s.since=now;continue;}
  if(now-s.since<BACK.idle)continue;
  const auto=u.team!==0||g.state.autoWorkEnabled!==false;
  if(auto&&(availableToPlanner(u)||u.order==='move'||u.order==='return')){u.recalled=undefined;u.stuckT=0;u.node=null;u.target=null;u.order=u.carry>0?'return':'idle';u.workCheckAt=0;g.invalidateRoute(u);}
 }
 for(const id of m.keys())if(!live.has(id))m.delete(id);
 if(g.state.autoWorkEnabled===false&&now>=n.told+BACK.tellEvery){const i=idleHands(g,0);if(i.count&&i.longest>=BACK.tell){n.told=now;g.banner(i.count===1?'One person has nothing to do.':`${i.count} people have nothing to do.`,6);}}
}
