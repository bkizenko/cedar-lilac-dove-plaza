/**
 * BF2 (BT3: 'Lay the keel' stayed disabled with "nobody here can do laying a keel on a slipway yet" and no way to tell what
 * to do). The next method on the way to a target: walk the parents back to the first method this society could try now
 * (adjacent: a parent works) and say why its trial cannot start yet, with the practice that feeds its insight. Read-only.
 */
import type {Game} from '../sim';
import {methodDef,isRootMethod} from './defs';
import {methodWorking,methodAdjacent} from './state';
import {methodTrialIssue} from './trial';

/** Practice that feeds a skill's methods (insight comes from real practice of the same skill, DESIGN 2.4). */
export const SKILL_PRACTICE:Readonly<Record<string,string>>={shipwright:'build boats at your dock',sailing:'sail a boat on the water',
 farming:'work the fields',smithing:'work at a forge',pottery:'fire pots',weaving:'weave cloth',building:'build'};
export type MethodStep={id:string;name:string;skill:string;issue:string|null};
/** The first not-yet-working method on the way to `id` that could be tried now (its own parents work); null when `id` works. */
export function methodNextStep(g:Game,team:number,id:string,seen=new Set<string>()):MethodStep|null{
 const d=methodDef(id);if(!d||isRootMethod(d)||methodWorking(g,team,id)||seen.has(id))return null;seen.add(id);
 if(methodAdjacent(g,team,id))return {id,name:d.name,skill:d.skill,issue:methodTrialIssue(g,team,id)};
 for(const p of d.parents){const s=methodNextStep(g,team,p,seen);if(s)return s;}
 return null;
}
/** One actionable line: what to try next in Knowledge and what blocks it. */
export function methodPathHint(g:Game,team:number,id:string):string|null{
 const s=methodNextStep(g,team,id);if(!s)return null;
 const first=s.id===id?'Try it':`First learn ${s.name.toLowerCase()}`;
 if(!s.issue)return `${first}: the trial is ready in Knowledge.`;
 const practice=/insight/i.test(s.issue)&&SKILL_PRACTICE[s.skill]?` (${SKILL_PRACTICE[s.skill]} to gain insight)`:'';
 return `${first} (Knowledge): ${s.issue}${practice}.`;
}
