import type {Game} from './sim';
import type {Unit} from './types';

/** Trying other numbers without touching the rules: a test field may bend a few of them for one side. Never saved, never set in a village,
 * and 1 everywhere means exactly the game as it is. */
export type CombatTuning={/** how much a side can bear before it runs */nerve:number;/** how long it runs after a beaten foe */chase:number;/** weight of a horse at a run */charge:number;/** pace when closing, chasing or fleeing */run:number;/** most people in one company */company:number};
export const PLAIN:Readonly<CombatTuning>=Object.freeze({nerve:1,chase:1,charge:1,run:1,company:48});
const tables=new WeakMap<Game,Map<number,CombatTuning>>();
export function tuneCombat(g:Game,team:number,t:Partial<CombatTuning>){
 const all=tables.get(g)??new Map<number,CombatTuning>();tables.set(g,all);
 const safe=(n:number|undefined)=>Number.isFinite(n)?Math.max(.1,Math.min(10,n!)):1;
 all.set(team,{nerve:safe(t.nerve),chase:safe(t.chase),charge:safe(t.charge),run:safe(t.run),company:Number.isFinite(t.company)?Math.max(20,Math.min(48,Math.round(t.company!))):PLAIN.company});
}
export const tuningOf=(g:Game,team:number):Readonly<CombatTuning>=>tables.get(g)?.get(team)??PLAIN;
export const runningPace=(g:Game,u:Unit)=>u.order==='attack'||u.rout||u.withdraw?tuningOf(g,u.team).run:1;
export const companySize=(g:Game,team:number)=>tuningOf(g,team).company;
