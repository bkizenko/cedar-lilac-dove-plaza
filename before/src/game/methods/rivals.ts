/**
 * Every other society keeps the same method record as the player and learns by the same path (tinker.ts, trial.ts, lapse.ts,
 * ages.ts). This file only opens that record. A people met while still in the Stone Age starts with its ancestral crafts alone;
 * one that is already further on (an old save, a late landing) is credited with what its age stands on, held by its real workers.
 */
import type {Game} from '../sim';
import {isRivalTeam} from '../factions';
import type {MethodDef} from './schema';
import {methodDef} from './defs';
import {ensureTeam,ensureMethodRecord,methodInWorld,methodPeople,methodsOn,pushProvenance,stageWorks,teamTracked} from './state';
import {craftMastery,craftPeople} from './minds';
import {proveMethod} from './prove';
import {AGE_MARKS} from './ages';

/** Societies that are rivals and alive. */
export const rivalTeams=(g:Game)=>g.state.tribes.filter(t=>isRivalTeam(t.id)&&t.alive).map(t=>t.id);
const STAND_HOLDERS=3;
/** What an age already reached stands on: its first listed mark and everything that mark grew from. */
export function creditReachedAge(g:Game,team:number){
 const age=g.tribe(team).age,ids=new Set<string>();
 const add=(id:string)=>{const d=methodDef(id);if(!d||!d.parents.length||ids.has(id)||!methodInWorld(g,id))return;const p=d.parents.find(p=>!methodDef(p)?.parents.length||ids.has(p))??d.parents[0];add(p);ids.add(id);};
 for(let a=1;a<=age;a++)for(const m of AGE_MARKS[a]?.marks.slice(0,1)??[])add(m.id);
 for(const id of ids)credit(g,team,methodDef(id)!);
}
function credit(g:Game,team:number,d:MethodDef){
 const m=ensureMethodRecord(g,team,d.id);if(!m||stageWorks(m.stage))return;
 const able=craftPeople(g,team,d.skill).sort((a,b)=>craftMastery(g,b,d)-craftMastery(g,a,d)||a.id-b.id).slice(0,STAND_HOLDERS);
 if(!able.length)return;proveMethod(g,team,d,able[0],{quiet:true});m.holders=able.map(u=>u.id);
 pushProvenance(m,{kind:'unrecorded',at:g.state.time,summary:'Already practised before anyone wrote it down',method:d.id});
}
/** First sight of a rival: opens its record. Idempotent. */
export function ensureRivalMethods(g:Game,team:number):boolean{
 if(!methodsOn(g)||!isRivalTeam(team)||!g.tribe(team)?.alive||teamTracked(g,team))return false;
 if(!methodPeople(g,team).length)return false;
 ensureTeam(g,team);if(g.tribe(team).age>0)creditReachedAge(g,team);return true;
}
export function rivalMethodsTick(g:Game,_dt:number){if(methodsOn(g))for(const team of rivalTeams(g))if(!teamTracked(g,team))ensureRivalMethods(g,team);}
