/**
 * Knowledge-panel read model for methods (player society). Reading grants nothing; the only action starts a paid trial.
 * Shows methods adjacent to what the village already works, and any method with saved progress.
 */
import type {Game} from '../sim';
import type {KnowledgeTopic,KnowledgeActionResult,KnowledgeStage} from '../knowledge';
import type {MethodStage} from './schema';
import {LEARNED_METHODS,methodDef} from './defs';
import {methodsOn,methodRecord,methodAdjacent,stageWorks} from './state';
import {methodTrialIssue,methodTrialChance,beginMethodTrial,trialCost} from './trial';
import {incentiveValues,incentiveMultiplier} from './incentives';
import {evidenceMissing} from './insight';

const STAGE:Record<MethodStage,KnowledgeStage>={unknown:'need',rumour:'need',seen:'observation',trial:'experiment',working:'proven',refined:'adoption',lapsed:'need'};
export const METHOD_TOPIC_LIMIT=24;
export function methodKnowledgeTopics(g:Game):KnowledgeTopic[]{
 if(!methodsOn(g))return [];const out:KnowledgeTopic[]=[];
 const defs=LEARNED_METHODS.filter(d=>methodRecord(g,0,d.id)||methodAdjacent(g,0,d.id)).sort((a,b)=>Number(b.id==='metal.forgeHearth'||b.id==='metal.ironSmelting')-Number(a.id==='metal.forgeHearth'||a.id==='metal.ironSmelting')||a.eraHint-b.eraHint||a.id.localeCompare(b.id));
 for(const d of defs){
  if(out.length>=METHOD_TOPIC_LIMIT)break;
  const m=methodRecord(g,0,d.id),stage=m?.stage??'unknown',works=stageWorks(stage),issue=works?null:methodTrialIssue(g,0,d.id);
  const inc=incentiveValues(g,0,d),incText=Object.keys(inc).join(', ')||'none',c=trialCost(d),missing=evidenceMissing(g,0,d);
  out.push({id:`method:${d.id}`,title:d.name,
   need:stage==='lapsed'?'Lost: nobody left knows how. Relearning is quicker than the first time.':`Grows from ${d.parents.map(p=>methodDef(p)?.name??p).join(' or ')}. Pressures now: ${incText}.`,
   stage:STAGE[stage],
   observation:`Insight ${Math.round((m?.insight??0)*100)}% (channels so far allow ${Math.round((m?.ceiling??0)*100)}%) · ${m?.holders.length??0} people can do it`,
   experiment:works?`Proven after ${m?.trials??0} trial(s), ${m?.failures??0} failed`:m?.pending?'A trial is under way':c?`Paid trial: ${[c.wood&&`${c.wood} wood`,c.stone&&`${c.stone} stone`,c.copper&&`${c.copper} copper`,...Object.entries(c.items).map(([k,n])=>`${n} ${k}`)].filter(Boolean).join(', ')||'labour only'}; chance about ${Math.round(methodTrialChance(g,0,d.id)*100)}%`:'Tried at a shipyard',
   result:works?(stage==='refined'?'Refined: practised hands waste less':'Working: its recipes, buildings or units are open while someone can do it'):missing.length?`Needs more practice: ${missing.join(', ')}`:'No result yet',
   adoption:works?`${m?.uses??0} uses since it worked`:'Opens when a trial succeeds',
   progress:{completed:Math.round((m?.insight??0)*100),required:100,unit:'% insight'},
   metrics:{insight:m?.insight??0,trials:m?.trials??0,failures:m?.failures??0,holders:m?.holders.length??0,incentive:incentiveMultiplier(g,0,d),eraHint:d.eraHint},
   actions:works?[]:[{id:`method:trial:${d.id}`,label:`Try ${d.name.toLowerCase()}`,blockedReason:issue}],
   limitation:'Insight comes only from practice, failures, watching, lessons, captives and records; there is no research yield.'});
 }
 return out;
}
export function runMethodKnowledgeAction(g:Game,id:string):KnowledgeActionResult|undefined{
 if(!id.startsWith('method:trial:'))return undefined;return beginMethodTrial(g,0,id.slice('method:trial:'.length));
}
