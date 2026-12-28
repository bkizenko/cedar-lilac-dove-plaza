import type {Game} from '../sim';
import {METHOD_DEFS} from './defs';
import {ensureMethodRecord,ensureTeam,methodInWorld,methodWorking,methodsOn,pushProvenance,stageWorks,teamTracked} from './state';
/** Everything up to an age, as a people knows it that has lived there for generations. */
export function handDown(g:Game,team:number,age:number){
 ensureTeam(g,team);
 for(const d of METHOD_DEFS){if(!d.parents.length||d.eraHint>age||!methodInWorld(g,d.id))continue;const m=ensureMethodRecord(g,team,d.id);if(!m||stageWorks(m.stage))continue;m.stage='working';m.insight=1;m.ceiling=1;m.workingAt=g.state.time;pushProvenance(m,{kind:'unrecorded',at:g.state.time,summary:'Handed down from their forebears',method:d.id});}
}
/** Who enters an age by doing knows at least three of its crafts (ages.ts). Before 28 December 2026 worlds that began in a later age gave their peoples none of them:
 *  such a people lacks them for age after age, which nobody can who has walked the way. It is given what it should have had. */
const mended=new WeakSet<object>();
export function mendLateStart(g:Game):number{
 if(mended.has(g.state)||!methodsOn(g))return 0;mended.add(g.state);let n=0;
 for(const t of g.state.tribes){if(!t.alive||t.id===3||t.age<1||!teamTracked(g,t.id))continue;let short=0;
  for(let a=1;a<=t.age;a++){const own=METHOD_DEFS.filter(d=>d.eraHint===a&&!d.anyAge&&d.parents.length>0&&methodInWorld(g,d.id));if(own.filter(d=>methodWorking(g,t.id,d.id)).length<Math.min(3,own.length))short++;}
  if(short>=3){handDown(g,t.id,t.age);n++;}}
 return n;
}
