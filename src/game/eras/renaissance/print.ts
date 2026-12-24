/** Books by the stack, and the ideas that travel in them. A new teaching grows where there are books, crosses to peoples one deals with, and a people
 *  half on each side quarrels most. Forbid it, take it up, or let both live side by side: each costs something else. */
import type {Game} from '../../sim';
import {registerProductionPracticeHook,registerTickHook} from '../../extensions';
import {simulationDaySeconds} from '../../calendarPacing';
import {societyRelation,nudgeSocietyRelation} from '../../societyRelations';
import {lifeEvent} from '../../communities';
import {serviceOn} from '../../ages/serving';
import {registerPeace} from '../hooks';
import {modernOf,modernTeam} from '../modern';
import {setTerm,termOn} from '../state';
import {yearSecondsOf} from '../../calendarPacing';
export const PRINT={batch:.05,grow:.04,cross:.02,step:.16,strife:13,open:.35,banCalm:4,/** what a ban leaves underground */root:.02,seen:.08} as const;
export const strifeOf=(split:number)=>split<PRINT.seen?0:4*split*(1-split);
registerProductionPracticeHook('modern:print',(g,ev)=>{
 const t=ev.team;if(ev.recipe==='printBooks'){const m=modernTeam(g.state,t),had=m.split;m.split=Math.min(1,had+PRINT.batch*(1-had));if(had<PRINT.seen&&m.split>=PRINT.seen){lifeEvent(g,t,'A new teaching spreads in printed sheets');if(t===0)g.banner('A new teaching spreads in printed sheets. Some take it up, some hate it',6);}}
 else if(ev.recipe==='burnBooks'){const m=modernTeam(g.state,t);m.split=Math.max(PRINT.root,m.split-PRINT.step);setTerm(g.state,'ban:'+t,yearSecondsOf(g.state)/2);}
 else if(ev.recipe==='printTeaching'){const m=modernTeam(g.state,t);m.split=Math.min(1,m.split+PRINT.step);
  for(const o of g.state.tribes)if(o.id!==t&&o.id!==3&&o.alive&&societyRelation(g,o.id,t).known&&modernOf(g.state,o.id).split<.3)nudgeSocietyRelation(g,o.id,t,{grievance:.03});}
});
/** Once a day. */
export function ideasDay(g:Game){
 const all=g.state.modern?.teams;if(!all||!Object.values(all).some(t=>t.split>0))return;const was=new Map(g.state.tribes.map(t=>[t.id,modernOf(g.state,t.id).split]));
 for(const t of g.state.tribes){if(!t.alive||t.id===3)continue;const s=was.get(t.id)!;let add=(t.items?.book??0)>0&&!termOn(g.state,'ban:'+t.id)?PRINT.grow*s*(1-s):0;
  // readers catch it from readers: a people without books hears of it and shrugs
  if((t.items?.book??0)>0)for(const o of g.state.tribes)if(o.id!==t.id&&o.alive&&(was.get(o.id)??0)>s+.1&&!g.isFoe(t.id,o.id)&&societyRelation(g,t.id,o.id).known)add+=PRINT.cross*((was.get(o.id)??0)-s);
  if(add>0)modernTeam(g.state,t.id).split=Math.min(1,s+add);}
}
registerPeace('modern:print',(g,team)=>{const s=strifeOf(modernOf(g.state,team).split);if(!(s>0))return null;const open=serviceOn(g,team,'holdDebate');return{calm:-PRINT.strife*s*(open?PRINT.open:1),why:open?'Two teachings live side by side':'People quarrel over the new teaching'};});
registerPeace('modern:ban',(g,team)=>termOn(g.state,'ban:'+team)?{calm:-PRINT.banCalm,why:'Books were burnt'}:null);
const day=new WeakMap<Game,number>();
registerTickHook('modern:day',g=>{const d=Math.floor(g.state.time/simulationDaySeconds);const last=day.get(g);if(last===d)return;day.set(g,d);if(last!==undefined)ideasDay(g);});
