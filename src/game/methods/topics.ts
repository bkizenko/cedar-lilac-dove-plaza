/**
 * Knowledge-panel read model for methods (player society), in plain words. Reading grants nothing.
 * Two actions: 'method:work:<id>' tells the village to put its spare time into something (again to stop), and
 * 'method:trial:<id>' tries it for real now. Sorted by what the village would work at next.
 */
import type {Game} from '../sim';
import type {KnowledgeTopic,KnowledgeActionResult,KnowledgeStage} from '../knowledge';
import type {MethodDef,MethodStage} from './schema';
import {METHOD_RULES} from './schema';
import {LEARNED_METHODS,methodDef} from './defs';
import {methodsOn,methodRecord,methodAdjacent,methodInWorld,methodWorking,stageWorks} from './state';
import {methodTrialIssue,beginMethodTrial,trialCost} from './trial';
import {incentiveMultiplier} from './incentives';
import {evidenceNeed,evidenceOf,readCounter} from './insight';
import {topicsOf} from './tinker';
import {goodWords,isAsked} from './pull';
import {bestHand,spareHands} from './minds';
import {methodBenefit} from './benefits';
import {methodHow} from './news';
import {snagsLeft} from './tries';
import {PRODUCTION_RECIPES,type ProductionRecipe} from '../production';
import {BUILDINGS} from '../constants';
import {personName} from '../people';
import {SKILL_SPECS} from '../skills';

const STAGE:Record<MethodStage,KnowledgeStage>={unknown:'need',rumour:'need',seen:'observation',trial:'experiment',working:'proven',refined:'adoption',lapsed:'need'};
export const METHOD_TOPIC_LIMIT=24;
/** What practice is still missing, in words. */
export function practiceWords(g:Game,team:number,d:MethodDef):string[]{
 return evidenceOf(g,team,d).flatMap(e=>{const have=Math.floor(readCounter(g,team,e.counter)),need=evidenceNeed(g,team,d,e);if(have>=need)return [];
  const i=e.counter.indexOf(':'),kind=e.counter.slice(0,i),key=e.counter.slice(i+1),n=`${have}/${need}`;
  return [kind==='practice'?`${(PRODUCTION_RECIPES[key as ProductionRecipe]?.name??goodWords(key)).toLowerCase()} (${n})`:kind==='built'?`build ${(BUILDINGS as Record<string,{name:string}>)[key]?.name.toLowerCase()??goodWords(key)} (${n})`:kind==='units'?`train ${goodWords(key)} (${n})`:kind==='stock'?`store ${goodWords(key)} (${n})`:`${goodWords(key)} (${n})`];});
}
const cap=(s:string)=>s[0].toUpperCase()+s.slice(1);
export function methodKnowledgeTopics(g:Game):KnowledgeTopic[]{
 if(!methodsOn(g))return [];const out:KnowledgeTopic[]=[],next=topicsOf(g,0),why=new Map(next.map(t=>[t.d.id,t.pull.why]));
 const rest=LEARNED_METHODS.filter(d=>!why.has(d.id)&&methodInWorld(g,d.id)&&methodRecord(g,0,d.id)).sort((a,b)=>b.eraHint-a.eraHint||a.id.localeCompare(b.id)),spare=spareHands(g,0);
 for(const d of [...next.slice(0,METHOD_TOPIC_LIMIT/2).map(t=>t.d),...rest,...next.slice(METHOD_TOPIC_LIMIT/2).map(t=>t.d)]){
  if(out.length>=METHOD_TOPIC_LIMIT)break;
  const m=methodRecord(g,0,d.id),stage=m?.stage??'unknown',works=stageWorks(stage),known=Math.round((m?.insight??0)*100),asked=isAsked(g,0,d.id);
  const c=trialCost(d),missing=works?[]:practiceWords(g,0,d),hand=works?undefined:bestHand(g,0,d),maker=m?.pending&&g.state.units.find(u=>u.id===m.pending!.makerId);
  const left=works?0:snagsLeft(g,0,d,hand?.m??0),cost=c?[c.wood&&`${c.wood} wood`,c.stone&&`${c.stone} stone`,c.copper&&`${c.copper} copper`,...Object.entries(c.items).map(([k,n])=>`${n} ${goodWords(k)}`)].filter(Boolean).join(', ')||'time only':'';
  out.push({id:`method:${d.id}`,title:d.name,
   need:`Lets us ${methodBenefit(d)}.${stage==='lapsed'?' We knew it once; it comes back quicker.':works?'':` Now, ${why.get(d.id)??'nothing presses'}.`}`,
   stage:STAGE[stage],
   observation:works?`${m!.holders.length} ${m!.holders.length===1?'person knows':'people know'} how`:`Known so far: ${known}%${spare<=0?'. Nobody can be spared until there is more ready food':''}`,
   experiment:works?`Learnt ${methodHow(d,m!)}`:maker?`${personName(maker)} is trying it now`:c?`To try it: ${cost}. ${left?`${left} thing${left===1?'':'s'} still to find out`:'We know what to do'}`:'Tried at a shipyard',
   result:works?(stage==='refined'?'Practised hands now waste less.':'In use while someone here knows how.'):missing.length?`First: ${missing.join(', ')}`:hand?`${personName(hand.u)} is the best hand for it`:'Nobody here has the skill yet',
   adoption:works?`Used ${m?.uses??0} times`:asked?'The village is working on this.':'Work on it, or let the village choose.',
   progress:{completed:works?100:known,required:100,unit:'% known'},
   metrics:{insight:m?.insight??0,trials:m?.trials??0,failures:m?.failures??0,holders:m?.holders.length??0,incentive:incentiveMultiplier(g,0,d),eraHint:d.eraHint},
   actions:works?[]:[...(!methodTrialIssue(g,0,d.id)?[{id:`method:trial:${d.id}`,label:'Try it now',blockedReason:null}]:[]),
    {id:`method:work:${d.id}`,label:asked?'Stop working on this':'Work on this',blockedReason:null}],
   limitation:`${cap(SKILL_SPECS[d.skill].label.toLowerCase())} teaches it. People learn by doing, by seeing others do it, and by trying when there is food to spare.`});
 }
 return out;
}
/** Up to three things at once; a new one pushes out the oldest. */
export function workOnMethod(g:Game,id:string):KnowledgeActionResult{
 const s=g.state.methods,d=methodDef(id);if(!s||!d||!d.parents.length)return{accepted:false,reason:'No such craft to work on'};
 if(s.problems.includes(id)){s.problems=s.problems.filter(p=>p!==id);return{accepted:true,reason:'The village will choose for itself'};}
 if(stageWorks(methodRecord(g,0,id)?.stage??'unknown'))return{accepted:false,reason:'We already know how'};
 if(!methodAdjacent(g,0,id))return{accepted:false,reason:d.parents.some(p=>methodWorking(g,0,p))?'Too far ahead: learn more crafts of the time before it first':`First learn ${d.parents.map(p=>methodDef(p)?.name.toLowerCase()??p).join(' or ')}`};
 s.problems=[id,...s.problems].slice(0,METHOD_RULES.maxProblems);
 return{accepted:true,reason:spareHands(g,0)>0?`Spare hands will work on ${d.name.toLowerCase()}`:`Noted. People will start once there is more ready food`};
}
export function runMethodKnowledgeAction(g:Game,id:string):KnowledgeActionResult|undefined{
 if(id.startsWith('method:work:'))return workOnMethod(g,id.slice('method:work:'.length));
 if(!id.startsWith('method:trial:'))return undefined;return beginMethodTrial(g,0,id.slice('method:trial:'.length));
}
