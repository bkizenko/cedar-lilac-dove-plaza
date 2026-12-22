import {matchesWorkplace} from '../workplaceTypes';
/**
 * Trials (DESIGN 2.4): when insight reaches 1, the needs are met and a practitioner of the required mastery is free, the
 * method is offered as a paid trial. Inputs are paid from the stores when it starts; the outcome is seeded
 * (hash32(seed, team, method, trials)) against a chance from mastery, incentives, a seen example and earlier failures,
 * clamped 0.15..0.9. Failure spends the inputs and makes the next attempt likelier; success makes the maker the first holder.
 */
import type {Game} from '../sim';
import type {MethodDef,MethodState} from './schema';
import type {ItemStock} from '../production';
import {PRODUCTION_RECIPES} from '../production';
import {methodDef,isRootMethod} from './defs';
import {methodsOn,ensureMethodRecord,methodRecord,methodAdjacent,stageWorks,bestPractitioner,personMastery,pushProvenance} from './state';
import {incentiveMultiplier} from './incentives';
import {evidenceMissing} from './insight';
import {hash32} from '../skills';

export const TRIAL_RULES={minChance:.15,maxChance:.9,base:.2,masteryWeight:.5,seenBonus:.1,failureStep:.05,failureSteps:4,incentiveShare:.25} as const;
type Cost={wood:number;stone:number;copper:number;items:ItemStock;seconds:number;site?:string};
export function trialCost(d:MethodDef):Cost|undefined{
 const t=d.trial;
 if('recipe' in t){const r=PRODUCTION_RECIPES[t.recipe];if(!r)return undefined;return{wood:r.wood||0,stone:r.stone||0,copper:r.copper||0,items:{...r.inputs},seconds:r.workSeconds,site:r.workplace};}
 if('prototype' in t){const p=t.prototype;return{wood:p.wood||0,stone:p.stone||0,copper:p.copper||0,items:{...(p.items||{})},seconds:p.seconds,site:p.site};}
 return undefined; // hull trials belong to the ships package (P5)
}
const strHash=(s:string)=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0;};
const hasSite=(g:Game,team:number,type:string)=>g.state.buildings.some(b=>b.team===team&&matchesWorkplace(b.type,type)&&b.hp>0&&g.finished(b));
/** Who would make the trial: the best living practitioner of the method's skill, if good enough. */
function trialMaker(g:Game,team:number,d:MethodDef){const b=bestPractitioner(g,team,d.skill);return b&&b.m+1e-9>=d.minMastery?b:undefined;}
/** Null when a trial can start now; otherwise the plain reason. */
export function methodTrialIssue(g:Game,team:number,id:string):string|null{
 if(!methodsOn(g))return 'Discovery by practice is off in this game';
 const d=methodDef(id);if(!d||isRootMethod(d))return 'No such method to try';
 const m=methodRecord(g,team,id);
 if(m&&stageWorks(m.stage))return 'Already worked here';
 if(m?.pending)return 'A trial is already under way';
 if(!methodAdjacent(g,team,id))return `Needs one of: ${d.parents.map(p=>methodDef(p)?.name??p).join(', ')} in use first`;
 if(!m||m.insight<1)return `Not enough insight yet (${Math.round((m?.insight??0)*100)}%): keep practising nearby crafts, watch, or take lessons`;
 const ev=evidenceMissing(g,team,d);if(ev.length)return `Needs more real practice: ${ev.join(', ')}`;
 const c=trialCost(d);if(!c)return 'This trial is run at a shipyard';
 const site=d.needs.site??c.site;if(site&&!hasSite(g,team,site))return `Needs a finished ${site}`;
 const t=g.tribe(team),items=(t.items??{}) as Record<string,number>;
 const held=(k:string)=>k==='ironMetal'?t.iron:k==='copperMetal'?t.copper:(items[k]||0);
 for(const k of d.needs.items??[])if(held(k)<=0)return `Needs some ${k} in the stores`;
 if((t.wood||0)<c.wood)return `Needs ${c.wood} wood`;if((t.stone||0)<c.stone)return `Needs ${c.stone} stone`;if((t.copper||0)<c.copper)return `Needs ${c.copper} copper`;
 for(const[k,n]of Object.entries(c.items))if(held(k)<(n||0))return `Needs ${n} ${k}`;
 if(!trialMaker(g,team,d))return `Needs someone at least ${Math.round(d.minMastery*100)}% skilled in ${d.skill}`;
 return null;
}
export function methodTrialChance(g:Game,team:number,id:string,makerMastery?:number){
 const d=methodDef(id);if(!d)return 0;const m=methodRecord(g,team,id);const mm=makerMastery??trialMaker(g,team,d)?.m??0;
 const seen=!!m&&(m.ceiling>=.4&&m.provenance.some(p=>p.kind==='observed'||p.kind==='taught'||p.kind==='captured'||p.kind==='recorded'));
 const R=TRIAL_RULES,raw=R.base+R.masteryWeight*mm+(seen?R.seenBonus:0)+R.failureStep*Math.min(R.failureSteps,m?.failures??0);
 const mult=1+R.incentiveShare*(incentiveMultiplier(g,team,d)-1);
 return Math.max(R.minChance,Math.min(R.maxChance,raw*mult));
}
export type MethodTrialResult={accepted:boolean;reason:string};
export function beginMethodTrial(g:Game,team:number,id:string):MethodTrialResult{
 const issue=methodTrialIssue(g,team,id);if(issue)return{accepted:false,reason:issue};
 const d=methodDef(id)!,c=trialCost(d)!,t=g.tribe(team),items=(t.items??={}) as Record<string,number>,maker=trialMaker(g,team,d)!,m=ensureMethodRecord(g,team,id)!;
 t.wood-=c.wood;t.stone-=c.stone;t.copper-=c.copper;for(const[k,n]of Object.entries(c.items)){if(k==='ironMetal')t.iron-=n||0;else if(k==='copperMetal')t.copper-=n||0;else items[k]=(items[k]||0)-(n||0);}
 m.pending={makerId:maker.u.id,startedAt:g.state.time,readyAt:g.state.time+Math.max(1,c.seconds)};m.stage='trial';
 return{accepted:true,reason:`Inputs paid; a trial of ${d.name.toLowerCase()} is under way`};
}
/** Resolves finished trials. Called from the tick hook. */
export function resolveMethodTrials(g:Game){
 const teams=g.state.methods?.teams;if(!teams)return;
 for(const[key,map]of Object.entries(teams))for(const[id,m]of Object.entries(map))if(m.pending&&g.state.time>=m.pending.readyAt)resolve(g,Number(key),id,m);
}
function resolve(g:Game,team:number,id:string,m:MethodState){
 const d=methodDef(id),p=m.pending!;m.pending=undefined;if(!d)return;
 const maker=g.state.units.find(u=>u.id===p.makerId&&u.team===team&&u.hp>0);
 const chance=maker?methodTrialChance(g,team,id,personMastery(g,maker,d.skill)):0;
 const roll=methodTrialRoll(g,team,id,m.trials);m.trials++;
 if(maker&&roll<chance){
  // A successful trial is adoption. Future loads are ore; old metal stays metal.
  if(id==='metal.oreSmelting')g.tribe(team).copperMetallurgyVersion=1;
  if(id==='metal.ironSmelting')g.tribe(team).ironMetallurgyVersion=1;
  m.stage='working';m.workingAt=g.state.time;m.lastPractisedAt=g.state.time;m.insight=1;m.ceiling=Math.max(m.ceiling,1);m.orphanedAt=undefined;
  if(!m.holders.includes(maker.id))m.holders.unshift(maker.id);
  const c=trialCost(d);if(c&&'recipe' in d.trial){const t=g.tribe(team),items=(t.items??={}) as Record<string,number>;for(const[k,n]of Object.entries(PRODUCTION_RECIPES[d.trial.recipe].outputs)){if(k==='copperMetal')t.copper+=n||0;else if(k==='ironMetal')t.iron=(t.iron||0)+(n||0);else items[k]=(items[k]||0)+(n||0);}}
  pushProvenance(m,{kind:'experimented',at:g.state.time,summary:`A paid trial worked (attempt ${m.trials})`,sourcePersonId:maker.id,method:id});
  if(team===0)g.banner?.(`${d.name} works: the trial succeeded`,4);
 }else{
  m.failures++;m.stage='trial';
  pushProvenance(m,{kind:'experimented',at:g.state.time,summary:maker?`Trial ${m.trials} failed; the inputs were spent and the next attempt is better informed`:'The maker was lost before the trial finished',method:id});
 }
}
/** The seeded roll a trial with this attempt index would get (0..1). Exposed for tests and the panel. */
export const methodTrialRoll=(g:Game,team:number,id:string,trials:number)=>hash32(g.state.seed|0,team*7919+strHash(id),trials)/4294967296;
