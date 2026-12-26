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
import {METHOD_CORE_RULES as R,stageWorks,pushProvenance} from './state';
import {craftMastery,craftPeople,spareHands,teachersOf} from './minds';
import {recordPractice,skillsEnabled} from '../skillRuntime';
import {tellLost} from './news';
import {fewKnow,recordsSpeak} from '../eras/writing/index';
import {simulationDaySeconds} from '../calendarPacing';

/** A master of a fed town keeps an apprentice: work-seconds of the craft a day beside the master, until this many can do it (more in a bigger town). */
export const APPRENTICE={practice:300,least:3,perRoot:.7,bar:.5} as const;
/** A physical record that keeps methods alive without a living holder: any bound book in store. */
export const hasMethodRecordInStore=(g:Game,team:number)=>((g.tribe(team)?.items as Record<string,number>|undefined)?.book||0)>0;
export function lapseGraceSeconds(g:Game,team:number){
 const academy=g.state.buildings.some(b=>b.team===team&&b.type==='university'&&b.hp>0&&g.finished(b));
 return R.lapseGraceDays*simulationDaySeconds*(academy?2:1);
}
export function reviewMethodHolders(g:Game,team:number){
 const map=g.state.methods?.teams[String(team)];if(!map)return;
 // Where there are teachers, a promising hand is taught before they could have worked it out alone.
 const bar=teachersOf(g,team)>0?.6:1,book=hasMethodRecordInStore(g,team);
 let hands=skillsEnabled(g)?Math.floor(spareHands(g,team)):0;const enough=Math.max(APPRENTICE.least,Math.round(APPRENTICE.perRoot*Math.sqrt(craftPeople(g,team,'building').length)));
 // the newest crafts first: what one person alone can do is the easiest to lose
 for(const[id,m]of Object.entries(map).sort((a,b)=>a[1].holders.length-b[1].holders.length||a[0].localeCompare(b[0]))){
  const d=methodDef(id);if(!d||isRootMethod(d)||!stageWorks(m.stage))continue;
  const record=book||recordsSpeak(g,team,id);
  const people=craftPeople(g,team,d.skill),alive=new Set(people.map(u=>u.id));m.holders=m.holders.filter(h=>alive.has(h));
  if((m.holders.length||record)&&!fewKnow(g,team,id)){
   for(const u of people){if(m.holders.length>=METHOD_RULES.maxHolders)break;if(m.holders.includes(u.id))continue;if(craftMastery(g,u,d)+1e-9>=Math.max(d.minMastery*bar,.05))m.holders.push(u.id);}
  }
  if(hands>0&&m.holders.length&&m.holders.length<enough&&!fewKnow(g,team,id)){
   let best,most=-1;for(const u of people)if(!m.holders.includes(u.id)){const k=craftMastery(g,u,d);if(k>most){best=u;most=k;}}
   if(best){hands--;recordPractice(g,best,d.skill,APPRENTICE.practice);if(craftMastery(g,best,d)+1e-9>=Math.max(d.minMastery*APPRENTICE.bar,.05))m.holders.push(best.id);}
  }
  if(m.holders.length||record){m.orphanedAt=undefined;}
  else{
   m.orphanedAt??=g.state.time;
   if(g.state.time-m.orphanedAt>=lapseGraceSeconds(g,team)){
    m.stage='lapsed';m.insight=R.lapseInsight;m.orphanedAt=undefined;m.workingAt=undefined;m.uses=0;
    pushProvenance(m,{kind:'unrecorded',at:g.state.time,summary:'The last person who could do this is gone and nothing was written down',method:id});
    tellLost(g,team,d);
    continue;
   }
  }
  if(m.stage==='working'&&d.refine&&(m.uses||0)>=d.refine.uses&&people.some(u=>m.holders.includes(u.id)&&craftMastery(g,u,d)>=d.refine!.mastery))m.stage='refined';
 }
}
