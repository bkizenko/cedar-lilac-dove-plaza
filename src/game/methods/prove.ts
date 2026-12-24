/** The one place a method becomes something a people can do, whoever they are and however they came to it. */
import type {Game} from '../sim';
import type {Unit} from '../types';
import type {MethodDef} from './schema';
import {METHOD_RULES} from './schema';
import {ensureMethodRecord,stageWorks} from './state';
import {tellLearnt} from './news';

export function proveMethod(g:Game,team:number,d:MethodDef,maker:Unit|undefined,o:{why?:string;quiet?:boolean}={}):boolean{
 const m=ensureMethodRecord(g,team,d.id);if(!m||stageWorks(m.stage))return false;const t=g.tribe(team);
 // Knowing how to smelt is what lets people bring home ore; old metal stays metal.
 if(d.id==='metal.oreSmelting')t.copperMetallurgyVersion=1;
 if(d.id==='metal.ironSmelting')t.ironMetallurgyVersion=1;
 m.stage='working';m.workingAt=g.state.time;m.lastPractisedAt=g.state.time;m.insight=1;m.ceiling=1;m.orphanedAt=undefined;m.pending=undefined;
 if(maker&&!m.holders.includes(maker.id)){m.holders.unshift(maker.id);m.holders.length=Math.min(m.holders.length,METHOD_RULES.maxHolders);}
 if(team===0&&g.state.methods)g.state.methods.problems=g.state.methods.problems.filter(p=>p!==d.id);
 if(!o.quiet)tellLearnt(g,team,d,m,maker,o.why);
 return true;
}
