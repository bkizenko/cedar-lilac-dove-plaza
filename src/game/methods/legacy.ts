/**
 * Legacy mapping (DESIGN 2.9, 2.11). Each old age gate has a key; the method table says which method opens it.
 * Gate keys: 'recipe:<id>', 'building:<type>', 'unit:<type>', 'mine:copper'|'mine:iron', 'coinage', 'press:oliveOil'|'press:wine',
 * 'facing', 'shipClass:<id>'.
 *
 * In a game with state.methods, for a society with a method record, a mapped gate is open exactly when its method works.
 * Without state.methods, or for a society without a record (rivals until P9), resolveMethodGate returns undefined and the
 * caller applies its legacy age rule unchanged.
 */
import type {Game} from '../sim';
import type {MethodDef,MethodEffect} from './schema';
import {METHOD_DEFS,methodDef} from './defs';
import {methodInWorld,methodsOn,teamTracked,methodWorking,methodRecord,ensureMethodRecord,ensureTeam,stageWorks,pushProvenance,methodPeople,personMastery} from './state';
import {readCounter} from './insight';
import {methodTrialIssue} from './trial';

export function effectGates(e:MethodEffect):string[]{
 switch(e.kind){case 'openRecipe':return e.recipes.map(r=>`recipe:${r}`);case 'openBuilding':return e.types.map(t=>`building:${t}`);case 'openUnit':return e.types.map(t=>`unit:${t}`);case 'openSection':return e.sections.map(s=>`section:${s}`);case 'openGate':return [...e.gates];default:return [];}
}
export const METHOD_GATES:ReadonlyMap<string,string>=(()=>{const out=new Map<string,string>();for(const d of METHOD_DEFS)for(const k of effectGates(d.effect))out.set(k,d.id);return out;})();
export const methodForGate=(gate:string)=>METHOD_GATES.get(gate);
/** undefined = no opinion (legacy rule applies); null = open; string = closed, with the reason. */
export function resolveMethodGate(g:Game,team:number,gate:string):string|null|undefined{
 if(!methodsOn(g)||!teamTracked(g,team))return undefined;
 if(gate.startsWith('age:'))return eraMethodsIssue(g,team,Number(gate.slice(4)));
 const id=METHOD_GATES.get(gate);if(!id)return undefined;
 if(methodWorking(g,team,id))return null;const d=methodDef(id)!,m=methodRecord(g,team,id);
 if(id==='metal.forgeHearth'&&m?.stage==='lapsed')return null;
 if(id==='metal.forgeHearth')return 'Knowledge → Forge hearth: '+(methodTrialIssue(g,team,id)??'Try forge hearth (6 logs, 8 stone; workshop)');
 return m?.stage==='lapsed'?`${d.name} was lost here; relearn it through practice and a new trial`:`Nobody here can do ${d.name.toLowerCase()} yet: it must be learned and proven by a trial`;
}
/** Bounded tune factor a refined method applies to a recipe parameter; 1 when none (or the feature is off). */
export function methodTune(g:Game,team:number,recipe:string,param:'fuel'|'yield'|'failure'|'workSeconds'){
 if(!methodsOn(g)||!teamTracked(g,team))return 1;let f=1;
 for(const d of METHOD_DEFS){const t=d.refine?.tune;if(t&&t.recipe===recipe&&t.param===param&&methodRecord(g,team,d.id)?.stage==='refined')f*=t.factor;}
 return Math.max(.75,Math.min(1.25,f));
}
/**
 * D1 (b): methods of an era working versus the number an age advance asks for (two, or all of them when the era has
 * fewer). Wired through the 'age:<n>' gate key (P1b): Game.ageUpIssue adds it after today's AGE_COST, building and
 * reserve checks, in a methods game only.
 */
export function eraMethodsProgress(g:Game,team:number,era:number){
 const defs=METHOD_DEFS.filter(d=>d.eraHint===era&&d.parents.length>0&&methodInWorld(g,d.id));
 return{working:defs.filter(d=>methodWorking(g,team,d.id)).length,required:Math.min(2,defs.length),total:defs.length};
}
// Age readiness counts any established methods, including optional local crafts
// learned in earlier saves. A fixed shortlist made regional crops and watchtowers
// read like prerequisites even in places with no suitable farmland.
export function eraMethodsIssue(g:Game,team:number,era:number):string|null{
 if(!Number.isInteger(era))return null;
 const p=eraMethodsProgress(g,team,era);
 if(p.working>=p.required)return null;
 const need=p.required-p.working;
 const name=era>=1&&era<=7?['Stone','Bronze','Iron','Classical','Medieval','Renaissance','Industrial','Electric'][era]+' Age':'next age';
 return `The ${name} needs ${need} more working method${need===1?'':'s'} (${p.working}/${p.required}). Choose ${p.required===2?'any two':'any one'} from this age.`;
}
/** Would the old rules already have opened this method for the society (age at or above eraHint and its evidence met)? */
export function legacyGateMet(g:Game,team:number,d:MethodDef){
 const t=g.tribe(team);if(!t||t.age<d.eraHint)return false;return d.evidence.every(e=>readCounter(g,team,e.counter)>=e.amount)||t.age>d.eraHint;
}
/**
 * Opt-in conversion for an old save (decision D5: not offered yet; nothing calls this). Switches the feature on and marks
 * every method whose legacy gate is already met as working, provenance 'unrecorded', with today's skilled people as holders.
 * Returns the ids converted per team.
 */
export function migrateLegacyMethods(g:Game,teams:number[]=[0]){
 g.state.methods??={version:1,teams:{},problems:[],bounties:[]};const out:Record<number,string[]>={};
 for(const team of teams){ensureTeam(g,team);out[team]=[];
  for(const d of METHOD_DEFS){if(!d.parents.length||!methodInWorld(g,d.id)||!legacyGateMet(g,team,d))continue;const m=ensureMethodRecord(g,team,d.id)!;if(stageWorks(m.stage))continue;
   m.stage='working';m.insight=1;m.ceiling=1;m.workingAt=g.state.time;
   m.holders=methodPeople(g,team).filter(u=>personMastery(g,u,d.skill)>=Math.max(.05,d.minMastery*.5)).slice(0,16).map(u=>u.id);
   pushProvenance(m,{kind:'unrecorded',at:g.state.time,summary:'Already practised before methods were tracked',method:d.id});out[team].push(d.id);}
 }
 return out;
}
