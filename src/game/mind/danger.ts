/** Why would this people raise a wall? One reading for every society, from what it has lived through or seen itself: a host on the way, a known enemy, a raid
 * remembered for a year, its ruler's own resolve, a neighbour's hall close by, or stores worth stealing. Pure read, except noteAlarm, which remembers a raid. */
import type {Game} from '../sim';
import {campaignsAgainst} from '../rivalInvasion';
import {strategyOf} from '../strategy/state';
import {yearSecondsOf} from '../calendarPacing';
import {reserveSeconds} from '../settlement';
import type {TownWall} from './state';
import {difficulty} from '../difficulty';
import {seasonSafe} from '../autoWorth';
export const DANGER_RULES={/** below this nobody spends a season on a wall */wallFrom:.3,/** a host is coming: homes can wait, bread cannot */urgent:.6,/** armed strangers this near the hall are a raid worth remembering */alarmMetres:60,sightMetres:45,borderMetres:260,richPeople:12,richWood:200} as const;
const D=DANGER_RULES;
/** Raids are hard and frequent in this land, and everybody knows it: 1 is the ordinary measure (difficulty.ts), 0 when nobody raids. */
export const raidPressure=(g:Game)=>g.state.conflict==='quiet'?0:difficulty(g).raid;
export type Danger={level:number;why:string};
type P={x:number;z:number};
/** Remember armed enemies that came close to the hall, seen by somebody of ours. */
export function noteAlarm(g:Game,team:number,hall:P,ts:TownWall){
 for(const u of g.state.units){
  if(u.team===team||u.hp<=0||u.prisoner||u.visit||u.envoy||(!u.militia&&(u.type==='worker'||u.type==='leader'))||Math.hypot(u.x-hall.x,u.z-hall.z)>D.alarmMetres||!g.isFoe(team,u.team))continue;
  if(g.state.units.some(o=>o.team===team&&o.hp>0&&Math.hypot(o.x-u.x,o.z-u.z)<=D.sightMetres)){ts.alarmAt=g.state.time;return;}
 }
}
export function dangerOf(g:Game,team:number,hall:P|null,ts:TownWall|undefined,people=g.popNow(team)):Danger{
 const out:Danger[]=[{level:0,why:'nothing threatens us'}],year=yearSecondsOf(g.state),name=(id:number)=>g.tribe(id)?.name??'a neighbour';
 const host=campaignsAgainst(g,team)[0];if(host)out.push({level:1,why:`${name(host.team)} is coming against us`});
 if(ts?.alarmAt!==undefined&&g.state.time-ts.alarmAt<year)out.push({level:g.state.time-ts.alarmAt<year/6?.7:.5,why:'raiders have been at our doors'});
 const foe=g.state.tribes.find(o=>o&&o.alive&&o.id!==team&&o.id!==3&&g.isFoe(team,o.id));if(foe)out.push({level:.4,why:`${name(foe.id)} is our enemy`});
 const mind=strategyOf(g.state,team);if(mind?.steps[mind.at]?.v==='wall'||mind?.side?.v==='wall')out.push({level:.45,why:'our ruler has resolved on a wall'});
 if(hall){
  const near=(g.state.observedSettlements??[]).find(o=>o.observer===team&&o.owner!==team&&o.owner!==3&&o.active&&g.tribe(o.owner)?.alive!==false&&Math.hypot(o.x-hall.x,o.z-hall.z)<D.borderMetres);
  if(near)out.push({level:.35,why:`${name(near.owner)} lives close by`});
 }
 if(people>=D.richPeople&&(g.tribe(team).wood||0)>=D.richWood&&reserveSeconds(g,team)>=year*.5)out.push({level:.3,why:'our stores are worth stealing'});
 // Those who are fed and housed do not wait for the first raid in a land of raiders.
 if(people>=D.richPeople*.75&&raidPressure(g)>=1.3&&seasonSafe(g,team,year*.5))out.push({level:.35,why:'raids are hard in this land and our stores are full'});
 return out.sort((a,b)=>b.level-a.level)[0];
}
