/** Tells what was learnt in one sentence, to the player and to the saved history of every people: who, how, why, and what it changes. */
import type {Game} from '../sim';
import type {Unit} from '../types';
import type {MethodDef,MethodState} from './schema';
import {lifeEvent} from '../communities';
import {personName} from '../people';
import {SKILL_SPECS} from '../skills';
import {methodBenefit} from './benefits';
import {tryPlace} from './tries';

const plain=(s:string)=>s.replace(/\s*\([^)]*\)/g,'');
const HOW=['captured','inherited','taught','recorded','observed'] as const;
/** From whom it came, if from anyone; otherwise the work it grew out of. */
export function methodHow(d:MethodDef,m:MethodState):string{
 for(const k of HOW){const p=m.provenance.find(p=>p.kind===k);if(!p)continue;const who=p.sourceName;
  if(k==='recorded')return 'from an old record';if(who)return k==='observed'?`after seeing it among ${who}`:`from ${who}`;}
 return m.failures?`after ${m.failures} failed ${m.failures===1?'try':'tries'}`:`through practice at ${SKILL_SPECS[d.skill].label.toLowerCase()}`;
}
export function tellLearnt(g:Game,team:number,d:MethodDef,m:MethodState,who:Unit|undefined,why?:string){
 const t=g.tribe(team),name=who?personName(who):'Someone',head=team===0?name:`${t.name}: ${name}`;
 lifeEvent(g,team,`${head} learnt ${plain(d.name.toLowerCase())} ${methodHow(d,m)}${why?`, because ${why}`:''}; ${team===0?'we':'they'} can now ${plain(methodBenefit(d))}.`.slice(0,300));
}
/** A try that failed, and what was found out by it. */
export function tellFailed(g:Game,team:number,d:MethodDef,who:Unit,fault:string,left:number){
 const at=tryPlace(g,team,d);lifeEvent(g,team,`${team===0?'':g.tribe(team).name+': '}${personName(who)} tried ${plain(d.name.toLowerCase())}: ${fault}. ${left>0?'They will know better next time.':'Next time it should work.'}`,at.x,at.z);
}
export function tellLost(g:Game,team:number,d:MethodDef){
 lifeEvent(g,team,`${team===0?'':g.tribe(team).name+': '}${plain(d.name)} is forgotten: nobody left knows how and it was not written down.`);
}
