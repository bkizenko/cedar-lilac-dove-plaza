/**
 * Holders and lapse (DESIGN 2.4 lapse, decision D2 a). Run once per sim day.
 * - Dead, captured-away or departed holders are dropped.
 * - While a holder lives (or a book is in store), skilled colleagues of the same society pick the method up (holder refresh).
 * - Refinement: enough successful uses with a holder at the refine mastery switches the stage to 'refined'.
 * - With no holder and no record in store, after a grace window (doubled by a finished academy) the method lapses:
 *   insight drops to 0.6 so relearning is quicker, gates close again; buildings and goods already made stay.
 */
import type {Game} from '../sim';
import {METHOD_RULES} from './schema';
import {methodDef,isRootMethod} from './defs';
import {METHOD_CORE_RULES as R,stageWorks,methodPeople,personMastery,pushProvenance} from './state';
import {isRivalTeam} from '../factions';
import {simulationDaySeconds} from '../calendarPacing';

/** A physical record that keeps methods alive without a living holder: any bound book in store. */
export const hasMethodRecordInStore=(g:Game,team:number)=>((g.tribe(team)?.items as Record<string,number>|undefined)?.book||0)>0;
export function lapseGraceSeconds(g:Game,team:number){
 const academy=g.state.buildings.some(b=>b.team===team&&b.type==='university'&&b.hp>0&&g.finished(b));
 return R.lapseGraceDays*simulationDaySeconds*(academy?2:1);
}
export function reviewMethodHolders(g:Game,team:number){
 const map=g.state.methods?.teams[String(team)];if(!map)return;
 if(isRivalTeam(team))return; // RP1: a living rival keeps its methods (rivals.ts seats holders daily)
 const people=methodPeople(g,team),alive=new Set(people.map(u=>u.id)),record=hasMethodRecordInStore(g,team);
 for(const[id,m]of Object.entries(map)){
  const d=methodDef(id);if(!d||isRootMethod(d)||!stageWorks(m.stage))continue;
  m.holders=m.holders.filter(h=>alive.has(h));
  if(m.holders.length||record){
   for(const u of people){if(m.holders.length>=METHOD_RULES.maxHolders)break;if(m.holders.includes(u.id))continue;if(personMastery(g,u,d.skill)+1e-9>=Math.max(d.minMastery,.05))m.holders.push(u.id);}
  }
  if(m.holders.length||record){m.orphanedAt=undefined;}
  else{
   m.orphanedAt??=g.state.time;
   if(g.state.time-m.orphanedAt>=lapseGraceSeconds(g,team)){
    m.stage='lapsed';m.insight=R.lapseInsight;m.orphanedAt=undefined;m.workingAt=undefined;m.uses=0;
    pushProvenance(m,{kind:'unrecorded',at:g.state.time,summary:'The last person who could do this is gone and nothing was written down',method:id});
    if(team===0)g.banner?.(`${d.name} has been lost: nobody left knows how`,4);
    continue;
   }
  }
  if(m.stage==='working'&&d.refine&&(m.uses||0)>=d.refine.uses&&people.some(u=>m.holders.includes(u.id)&&personMastery(g,u,d.skill)>=d.refine!.mastery))m.stage='refined';
 }
}
