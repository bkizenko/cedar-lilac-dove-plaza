/**
 * Who can try things, and what they can hear of. Shared by every society, the player's too.
 * - craft skill: a person's own practice in the craft, or in the craft it grew out of (potters led to smelters);
 * - spare hands: grown people a full larder can feed while they try things that may come to nothing;
 * - contacts: the other peoples we really deal with, weighed by trade and how lately we met;
 * - circle: our own grown people plus a share of theirs. More heads, joined up, keep and find more.
 * No science rate and no temperament: everything here is counted from live state.
 */
import type {Game} from '../sim';
import type {Unit} from '../types';
import type {MethodDef} from './schema';
import type {SkillId} from '../skills';
import {methodDef} from './defs';
import {methodPeople,personMastery} from './state';
import {reserveSeconds} from '../settlement';
import {societyRelation,societiesAreFoes} from '../societyRelations';
import {yearSecondsOf} from '../calendarPacing';

export const MINDS={/** part of the grown people a full larder can spare */share:.12,/** every age has more people off the land than the one before it */shareAge:.022,/** ready food in seconds: nobody is spared below, all that can be above */lean:90,full:480,/** a town's masters stay at their benches in a thin year too, unless people go hungry */core:.03,coreTown:40,hungry:45,/** a circle of this many learns at the plain pace */circle:30,circlePower:.4,circleMin:.4,circleMax:2.5,/** what a skill is worth in the craft that grew from it */kin:.8,/** a good hand who may teach */teacher:.5,/** adults before a town keeps teachers */town:25,maxTeachers:5} as const;
const SOLDIERS:ReadonlySet<string>=new Set(['spearman','archer','swordsman','hoplite','pikeman','cavalry','arquebusier','rifleman']);
const soldier=(u:Unit)=>SOLDIERS.has(u.type);
/** People who could know a craft of this skill. Drill and riding live among the soldiers as well as the workers. */
export function craftPeople(g:Game,team:number,skill:SkillId):Unit[]{
 const a=methodPeople(g,team);if(skill!=='fighting'&&skill!=='riding')return a;
 return a.concat(g.state.units.filter(u=>u.team===team&&u.hp>0&&soldier(u)&&!u.prisoner));
}
export function craftMastery(g:Game,u:Unit,d:MethodDef):number{
 let m=personMastery(g,u,d.skill);
 for(const p of d.parents){const s=methodDef(p)?.skill;if(s&&s!==d.skill)m=Math.max(m,MINDS.kin*personMastery(g,u,s));}
 if(soldier(u)&&(d.skill==='fighting'||d.skill==='riding'))m=Math.max(m,.3+.05*(g.tribe(u.team)?.age??0)); // a trained soldier of the age knows its drill
 return m;
}
export function bestHand(g:Game,team:number,d:MethodDef,except?:ReadonlySet<number>):{u:Unit;m:number}|undefined{
 let best:{u:Unit;m:number}|undefined;for(const u of craftPeople(g,team,d.skill)){if(except?.has(u.id))continue;const m=craftMastery(g,u,d);if(!best||m>best.m+1e-9||Math.abs(m-best.m)<=1e-9&&u.id<best.u.id)best={u,m};}return best;
}
/** The player may keep everybody at ordinary work (0) or free twice as many (2); those hands are then missing elsewhere. */
export function spareHands(g:Game,team:number,adults=methodPeople(g,team).length){
 const store=reserveSeconds(g,team),fed=Math.max(0,Math.min(1,(store-MINDS.lean)/(MINDS.full-MINDS.lean))),core=adults>=MINDS.coreTown&&store>=MINDS.hungry?adults*MINDS.core:0;return Math.max(core,adults*(MINDS.share+MINDS.shareAge*(g.tribe(team)?.age??0))*fed)*(team===0?g.state.methods?.spare??1:1);
}
export type Contact={team:number;/** 0..1 */weight:number};
type Known={at:number;by:Map<number,Contact[]>};const memo=new WeakMap<object,Known>();
/** Peoples we know and are not at war with. Finished trades of the last two years count most, then how lately anyone met. */
export function contactsOf(g:Game,team:number):Contact[]{
 let k=memo.get(g.state);if(!k||k.at!==g.state.time)memo.set(g.state,k={at:g.state.time,by:new Map()});
 const had=k.by.get(team);if(had)return had;
 const year=yearSecondsOf(g.state),now=g.state.time,out:Contact[]=[];
 for(const t of g.state.tribes){
  if(t.id===team||t.id===3||!t.alive||societiesAreFoes(g,team,t.id))continue;
  const a=societyRelation(g,team,t.id),b=societyRelation(g,t.id,team);
  const trades=(g.state.tradeNeeds?.offers??[]).filter(o=>o.phase==='complete'&&now-o.createdAt<2*year&&(o.from===team&&o.to===t.id||o.from===t.id&&o.to===team)).length;
  if(!a.known&&!b.known&&!trades)continue;
  const since=now-Math.max(a.lastContactSeconds,b.lastContactSeconds);
  out.push({team:t.id,weight:Math.min(1,(since<year/2?.3:since<2*year?.15:.05)+.15*trades)});
 }
 k.by.set(team,out);return out;
}
/** How well this people's numbers and ties serve it: about 1 for thirty grown people on their own. */
export function circleFactor(g:Game,team:number,adults=methodPeople(g,team).length){
 let n=adults;for(const c of contactsOf(g,team))n+=.4*c.weight*methodPeople(g,c.team).length;
 return Math.max(MINDS.circleMin,Math.min(MINDS.circleMax,(n/MINDS.circle)**MINDS.circlePower));
}
/** Good hands of a fed town who can be spared to teach others and to put two crafts together. An academy doubles what they do. They make nothing by themselves. */
export function teachersOf(g:Game,team:number):number{
 const people=methodPeople(g,team),spare=spareHands(g,team,people.length),academy=g.state.buildings.some(b=>b.team===team&&b.type==='university'&&b.hp>0&&g.finished(b));
 if(people.length<MINDS.town&&!academy)return 0;
 const good=people.filter(u=>Object.keys(u.skills?.x??{}).some(s=>personMastery(g,u,s as SkillId)>=MINDS.teacher)).length;
 return Math.min(MINDS.maxTeachers,Math.floor(spare),good)*(academy?2:1);
}
