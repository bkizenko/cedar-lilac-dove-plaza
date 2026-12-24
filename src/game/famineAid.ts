/** Neighbours who can spare it carry food to a people who are starving, if they know them and bear them no grudge. A real person carries real food out of their own store, one load at a time.
 *  Those helped remember it (the ordinary gift visit raises trust). Every people alike, the player's village included as giver on Auto and always as receiver. */
import type {Game} from './sim';
import {reserveSeconds,isDependent} from './settlement';
import {societyRelation} from './societyRelations';
import {knownSettlementSite} from './barter';
import {beginRivalVisit,rankRivalVisitWorkers} from './rivalTrade';
import {availableToPlanner} from './workCommitments';
import {yearSecondsOf} from './calendarPacing';
export const FAMINE_AID={every:20,/** food left for less than this many seconds is hunger */hungry:45,/** a giver keeps this share of a year for its own */keep:.45,load:16,carriers:3} as const;
const next=new WeakMap<object,number>();
export function tickFamineAid(g:Game):number{
 const s=g.state;if((next.get(s)??0)>s.time)return 0;next.set(s,s.time+FAMINE_AID.every);
 const peoples=s.tribes.filter(t=>t&&t.alive&&t.id!==3&&g.popNow(t.id)>0),hungry=peoples.filter(t=>reserveSeconds(g,t.id)<FAMINE_AID.hungry);if(!hungry.length)return 0;
 let sent=0;
 for(const t of peoples){
  if(t.id===0&&!(s.autoWorkEnabled&&s.fullAutonomy)||reserveSeconds(g,t.id)<yearSecondsOf(s)*FAMINE_AID.keep)continue;
  const near=hungry.filter(h=>h!==t&&!societyRelation(g,t.id,h.id).hostile&&!societyRelation(g,h.id,t.id).hostile&&!g.isFoe(t.id,h.id)&&societyRelation(g,t.id,h.id).known)
   .map(h=>({h,site:knownSettlementSite(g,h.id,t.id)})).filter(q=>q.site).sort((a,b)=>Math.hypot(a.site!.x-g.campOf(t.id).x,a.site!.z-g.campOf(t.id).z)-Math.hypot(b.site!.x-g.campOf(t.id).x,b.site!.z-g.campOf(t.id).z))[0];
  if(!near)continue;
  if(s.units.filter(u=>u.team===t.id&&u.hp>0&&u.visit).length>=FAMINE_AID.carriers)continue;
  const free=s.units.filter(u=>u.team===t.id&&u.hp>0&&u.type==='worker'&&!u.militia&&!u.prisoner&&!u.boat&&!isDependent(g,u)&&availableToPlanner(u));
  for(const u of rankRivalVisitWorkers(g,t.id,free).slice(0,3))if(beginRivalVisit(g,u,near.site!,'food',FAMINE_AID.load)){u.workReason=`Taking food to the hungry people of ${near.h.name}`;sent++;break;}
 }
 return sent;
}
