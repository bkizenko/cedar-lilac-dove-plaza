import {matchesWorkplace} from '../workplaceTypes';
/**
 * The real try: when enough is known, the stuff is there and somebody with the hands for it can be freed, the goods are paid and that person goes and does it (tries.ts).
 * It fails while a snag is left that nobody here knows of, and each failure finds one. Nothing is rolled.
 */
import type {Game} from '../sim';
import type {MethodDef,MethodState} from './schema';
import {PRODUCTION_RECIPES} from '../production';
import {methodDef,isRootMethod} from './defs';
import {methodsOn,ensureMethodRecord,methodRecord,methodAdjacent,methodWorking,stageWorks,pushProvenance} from './state';
import {craftMastery,craftPeople} from './minds';
import {trialCost} from './trialCost';
import {dropTry,sendToTry,snagsOf} from './tries';
import {tellFailed} from './news';
import {canLend} from '../lend';
import {SKILL_SPECS} from '../skills';
import {personName} from '../people';
import type {Unit} from '../types';
export {trialCost} from './trialCost';
import {practiceWords} from './topics';
import {proveMethod} from './prove';
import {pullContext,pullOf} from './pull';
import {evidenceMissing} from './insight';

const hasSite=(g:Game,team:number,type:string)=>g.state.buildings.some(b=>b.team===team&&matchesWorkplace(b.type,type)&&b.hp>0&&g.finished(b));
/** True when the workplace the method is tried at stands ready. */
export const methodTrialSite=(g:Game,team:number,d:MethodDef)=>{const s=d.needs.site??trialCost(d)?.site;return !s||hasSite(g,team,s);};
/** Who would make the trial: whoever the player named, else the best living hand, if good enough. */
export function trialMaker(g:Game,team:number,d:MethodDef,free=false):{u:Unit;m:number}|undefined{
 const named=methodRecord(g,team,d.id)?.by,all=craftPeople(g,team,d.skill).map(u=>({u,m:craftMastery(g,u,d)})).filter(h=>h.m+1e-9>=d.minMastery&&(!free||canLend(g,h.u,team,false,d.skill==='fighting'||d.skill==='riding')));
 return all.sort((a,b)=>Number(b.u.id===named)-Number(a.u.id===named)||b.m-a.m||a.u.id-b.u.id)[0];
}
/** Null when a trial can start now; otherwise the plain reason. */
export function methodTrialIssue(g:Game,team:number,id:string):string|null{
 if(!methodsOn(g))return 'Discovery by practice is off in this game';
 const d=methodDef(id);if(!d||isRootMethod(d))return 'No such method to try';
 const m=methodRecord(g,team,id);
 if(m&&stageWorks(m.stage))return 'Already worked here';
 if(m?.pending)return 'A trial is already under way';
 if(d.parents.some(p=>methodWorking(g,team,p))&&!methodAdjacent(g,team,id))return 'Too far ahead of what we can do: learn more crafts of the time before it first';
 if(!methodAdjacent(g,team,id))return `Needs one of: ${d.parents.map(p=>methodDef(p)?.name??p).join(', ')} in use first`;
 if(!m||m.insight<1)return `Nobody has the idea yet: insight comes from doing the work it grows from, from seeing it done, and from time to puzzle`;
 const ev=evidenceMissing(g,team,d);if(ev.length)return `Needs more real practice: ${practiceWords(g,team,d).join(', ')}`;
 const c=trialCost(d);if(!c)return 'This trial is run at a shipyard';
 const site=d.needs.site??c.site;if(site&&!hasSite(g,team,site))return `Needs a finished ${site}`;
 const t=g.tribe(team),items=(t.items??{}) as Record<string,number>;
 const held=(k:string)=>k==='ironMetal'?t.iron:k==='copperMetal'?t.copper:(items[k]||0);
 for(const k of d.needs.items??[])if(held(k)<=0)return `Needs some ${k} in the stores`;
 if((t.wood||0)<c.wood)return `Needs ${c.wood} wood`;if((t.stone||0)<c.stone)return `Needs ${c.stone} stone`;if((t.copper||0)<c.copper)return `Needs ${c.copper} copper`;
 for(const[k,n]of Object.entries(c.items))if(held(k)<(n||0))return `Needs ${n} ${k}`;
 if(!trialMaker(g,team,d))return `Nobody is handy enough at ${SKILL_SPECS[d.skill].label.toLowerCase()} yet`;
 return null;
}
export type MethodTrialResult={accepted:boolean;reason:string};
/** `afield`: an army tries it where it stands; nobody is called home for it. */
export function beginMethodTrial(g:Game,team:number,id:string,o:{unitId?:number;afield?:boolean}={}):MethodTrialResult{
 const issue=methodTrialIssue(g,team,id);if(issue)return{accepted:false,reason:issue};
 const d=methodDef(id)!,m=ensureMethodRecord(g,team,id)!;if(o.unitId!==undefined)m.by=o.unitId;
 const maker=trialMaker(g,team,d,!o.afield);if(!maker)return{accepted:false,reason:`${personName(trialMaker(g,team,d)!.u)} is busy just now`};
 const c=trialCost(d)!,t=g.tribe(team),items=(t.items??={}) as Record<string,number>;
 if(!o.afield&&!sendToTry(g,maker.u,d))return{accepted:false,reason:`${personName(maker.u)} is busy just now`};
 t.wood-=c.wood;t.stone-=c.stone;t.copper-=c.copper;for(const[k,n]of Object.entries(c.items)){if(k==='ironMetal')t.iron-=n||0;else if(k==='copperMetal')t.copper-=n||0;else items[k]=(items[k]||0)-(n||0);}
 const seconds=Math.max(1,c.seconds);m.pending={makerId:maker.u.id,startedAt:g.state.time,readyAt:g.state.time+seconds,...(o.afield?{}:{need:seconds,work:0})};m.stage='trial';
 return{accepted:true,reason:`${personName(maker.u)} goes to try ${d.name.toLowerCase()}`};
}
/** Resolves finished trials. Called from the tick hook. */
export function resolveMethodTrials(g:Game){
 const teams=g.state.methods?.teams;if(!teams)return;
 for(const[key,map]of Object.entries(teams))for(const[id,m]of Object.entries(map))if(m.pending&&(m.pending.need===undefined?g.state.time>=m.pending.readyAt:(m.pending.work??0)>=m.pending.need))resolve(g,Number(key),id,m);
}
/** A try somebody was called away from is taken up again, by them or by the next good hand. The goods are already there. */
export function resumeMethodTrials(g:Game,team:number){
 for(const[id,m]of Object.entries(g.state.methods?.teams[String(team)]??{})){const p=m.pending;if(!p||p.need===undefined||(p.work??0)>=p.need||g.state.units.some(u=>u.id===p.makerId&&u.hp>0&&u.tryWork?.method===id&&u.tryWork.left===undefined))continue;
  const d=methodDef(id),h=d&&trialMaker(g,team,d,true);if(h&&sendToTry(g,h.u,d!))p.makerId=h.u.id;}
}
function resolve(g:Game,team:number,id:string,m:MethodState){
 const d=methodDef(id),p=m.pending!;m.pending=undefined;if(!d)return;
 const maker=g.state.units.find(u=>u.id===p.makerId&&u.team===team&&u.hp>0);
 const snags=maker?snagsOf(g,team,d,craftMastery(g,maker,d)):[],stuck=snags.find(s=>s.by==='left');m.trials++;if(maker?.tryWork?.method===id)dropTry(g,maker);
 if(maker&&!stuck){
  const why=pullOf(g,team,d,pullContext(g,team)).why;
  const c=trialCost(d);if(c&&'recipe' in d.trial){const t=g.tribe(team),items=(t.items??={}) as Record<string,number>;for(const[k,n]of Object.entries(PRODUCTION_RECIPES[d.trial.recipe].outputs)){if(k==='copperMetal')t.copper+=n||0;else if(k==='ironMetal')t.iron=(t.iron||0)+(n||0);else items[k]=(items[k]||0)+(n||0);}}
  proveMethod(g,team,d,maker,{why});
  pushProvenance(m,{kind:'experimented',at:g.state.time,summary:`A trial worked (try ${m.trials}), because ${why}`,sourcePersonId:maker.id,method:id});
 }else{
  m.failures++;m.stage='trial';if(maker&&stuck){m.lastFault=stuck.text;m.lastFailedAt=g.state.time;tellFailed(g,team,d,maker,stuck.text,snags.filter(s=>s.by==='left').length-1);}
  pushProvenance(m,{kind:'experimented',at:g.state.time,summary:maker?`Try ${m.trials} failed: ${stuck?.text??'it came out wrong'}`:'The maker was lost before the trial finished',method:id});
 }
}
