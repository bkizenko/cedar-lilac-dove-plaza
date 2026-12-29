/** WHAT WE ARE HEADING FOR, in one line. Before engines it is the next age and the one work that brings it; after that it is the road out of this world, or the rule of it (strategy/destiny.ts).
 *  And who among the peoples we know is further along. Read from the running game, nothing is stored. */
import type {Game} from './sim';
import {AGE_NAMES as AGES} from './ladder/industry';
import {ageProgress} from './methods/ages';
import {isStoneCamp,stoneProgress} from './stoneStages';
import {DESTINY,raceNow} from './strategy/destiny';
import {knownSettlement} from './barter';
import {isRivalTeam} from './factions';
export type Goal={kind:'age'|'leave'|'rule';goal:string;/** what brings it */how?:string;/** 0..1 */near:number;/** a people we know that is further */ahead?:string};
const first=(s:string)=>s.charAt(0).toUpperCase()+s.slice(1);
export function goalNow(g:Game):Goal|null{
 const t=g.tribe(0);if(!t?.alive)return null;const knows=(team:number)=>knownSettlement(g,team);
 if(t.age<DESTINY.age){
  const ahead=g.state.tribes.filter(o=>o.alive&&isRivalTeam(o.id)&&o.age>t.age&&knows(o.id)).sort((a,b)=>b.age-a.age)[0]?.name;
  if(isStoneCamp(g.state,0)){const missing=(['hut','hearth'] as const).filter(k=>!g.state.buildings.some(b=>b.team===0&&b.type===k&&b.hp>0&&g.finished(b)));return{kind:'age',goal:'A home camp',how:missing.length===2?'Build a hut and a hearth':missing.length?`Build a ${missing[0]}`:undefined,near:1-missing.length/2,...(ahead?{ahead}:{})};}
  const p=ageProgress(g,0);if(p)return{kind:'age',goal:`${AGES[p.age]??'Next'} Age`,how:p.mark?p.crafts<p.craftsNeeded?`${p.crafts} of ${p.craftsNeeded} new crafts in use`:p.ready?undefined:`${p.knowers} of ${p.knowersNeeded} people know the crafts`:first(p.words),near:p.ready?1:.45*(p.mark?1:0)+.35*Math.min(1,p.crafts/Math.max(1,p.craftsNeeded))+.2*Math.min(1,p.knowers/Math.max(1,p.knowersNeeded)),...(ahead?{ahead}:{})};
  if(t.age>=AGES.length-1)return null;return{kind:'age',goal:`${AGES[t.age+1]} Age`,how:t.age===0?stoneProgress(g,0).next:undefined,near:0,...(ahead?{ahead}:{})};
 }
 const step=ageProgress(g,0),next=step&&!step.ready?first(step.words):undefined,race=raceNow(g,knows),us=race.find(r=>r.team===0);if(!us)return null;const best=race.find(r=>r.team!==0&&r.near>us.near);
 return{kind:us.goal,goal:us.goal==='leave'?'To the stars':'To rule this world',how:next??`${Math.round(us.near*100)}%`,near:us.near,...(best?{ahead:best.name}:{})};
}
