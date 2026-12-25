/** On Auto nobody stands about waiting for an order that will not come. People whom Auto itself sent somewhere (a raid, a retreat, a scouting walk, a peace mission) used to come
 *  back and wait like soldiers the player had posted: over 32 watched villages a tenth of all hands stood like that for years. Whoever the player has selected and sent stays where they were
 *  put, and so does everyone who stood at a post when the game was opened. */
import type {Game} from './sim';
import type {Unit} from './types';
import {sharedAuto} from './autoScope';
import {onGuardDuty} from './guardDuty';
import {hasTaskCommitment} from './workCommitments';
export const RELEASE={every:2,/** seconds somebody waits before going back to work */patience:40,/** a danger this near keeps them where they are */danger:70} as const;
type Book={next:number;posted:WeakSet<Unit>;since:Map<number,number>};
const books=new WeakMap<object,Book>();
const standing=(u:Unit)=>(u.order==='hold'||u.order==='idle')&&u.stationOnArrival===true;
export function releaseWaiting(g:Game):number{
 const s=g.state;if(!sharedAuto(g,0)||s.fullAutonomy!==true||s.ended)return 0;
 let b=books.get(s);if(!b){books.set(s,b={next:-Infinity,posted:new WeakSet(),since:new Map()});for(const u of s.units)if(u.team===0&&standing(u))b.posted.add(u);}
 if(s.time<b.next&&b.next-s.time<=RELEASE.every)return 0;b.next=s.time+RELEASE.every;
 let n=0;
 for(const u of s.units){
  if(u.team!==0||u.hp<=0)continue;
  if(u.selected){b.posted.add(u);b.since.delete(u.id);continue;}
  if(!standing(u)){if(u.order==='gather'||u.order==='build')b.posted.delete(u);b.since.delete(u.id);continue;}
  if(b.posted.has(u)||u.type==='leader'||u.prisoner||u.emergency||u.standingGuard||onGuardDuty(g,u)||u.drill!=null||u.expedition||u.boat||u.escortId!==undefined||u.target||u.shelterId||hasTaskCommitment(u))continue;
  const at=b.since.get(u.id);if(at===undefined||at>s.time){b.since.set(u.id,s.time);continue;}
  if(s.time-at<RELEASE.patience||s.units.some(o=>o.hp>0&&!o.prisoner&&o.type!=='worker'&&Math.hypot(o.x-u.x,o.z-u.z)<RELEASE.danger&&g.isFoe(0,o.team)))continue;
  b.since.delete(u.id);u.stationOnArrival=undefined;u.order='idle';u.workCheckAt=0;u.workReason='Nothing more to do here: back to village work';n++;
 }
 if(n)g.workBoard.reset();return n;
}
