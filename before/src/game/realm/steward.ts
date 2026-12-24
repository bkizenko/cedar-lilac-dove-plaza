/**
 * Steward loop, tickStewards (DESIGN 4.4). At most one policy is reviewed per sim step, each on its own
 * review clock (a better steward reviews more often). A review measures the scope (threat, food seasons,
 * reserves, damaged and unfinished buildings), blends with the policy stance and weights, produces at most
 * eight intents and runs them through intents.ts. Accepted intents file 'info'; refused ones a 'decision'.
 * A paused policy (player took over) or a scope with no steward issues nothing (standing orders still run).
 */
import type {Game} from '../sim';
import type {BldType,Building} from '../types';
import {hash32} from '../rulerCore';
import {focusModeOf} from '../focusModes';
import {BUILDINGS} from '../constants';
import type {Intent,StewardPolicy} from './schema';
import {fileReport,scopeKey} from './reports';
import {stewardFor,reviewSeconds,missShare,POLICY_RULES,type Steward} from './policy';
import {buildingsIn,hallsOf,scopeCentre,scopeLabel} from './regions';
import {foodSeasons,stockOf,threatLevel} from './orders';
import {constructIntent,executeIntent,focusIntent,hasOpenConstruction,isDamaged,repairIntent,INTENT_RULES} from './intents';

export const STEWARD_RULES={version:1,threatAct:.3} as const;
const DEFENSIVE:readonly BldType[]=['palisade','gate','stonewall','watchtower','keep','barracks'] as BldType[];
const hpShare=(b:Building)=>b.hp/Math.max(1,b.maxHp);

export type ReviewOutcome={policy:StewardPolicy;steward:Steward|null;intents:Intent[];accepted:number;refused:number;missed:number};

/** Pure-ish planning step: what the steward wants to do now (no side effects besides reports for things it can only flag). */
export function planIntents(g:Game,p:StewardPolicy):Intent[]{
 const scope=p.scope,out:Intent[]=[],where=scopeLabel(g,scope),jump=scopeCentre(g,scope);
 const flag=(severity:'notice'|'decision'|'alarm',cause:string,text:string)=>fileReport(g,{scope,severity,cause:`steward:${cause}`,text:`${where}: ${text}`,jump});
 // 1. danger
 const threat=threatLevel(g,scope);
 if(threat>STEWARD_RULES.threatAct){
  const levyOk=p.threat==='fortify'||(p.threat==='levy'&&p.allow.levy);
  if(levyOk&&focusModeOf(g)==='none')out.push(focusIntent(scope,'war',`danger at ${Math.round(threat*100)}%`));
  else if(!levyOk)flag('alarm','threat',p.threat==='evacuate'?'danger is close; the steward asks you to lead the people away.':'danger is close; the steward asks what to do.');
 }
 // 2. food floor
 const fs=foodSeasons(g);
 if(fs<p.foodSeasons){
  flag(fs<p.foodSeasons/2?'decision':'notice','food',`food for ${fs.toFixed(1)} season${fs>=0.95&&fs<1.05?'':'s'}, below the steward's floor of ${p.foodSeasons}.`);
  if(focusModeOf(g)==='war'&&threat<=STEWARD_RULES.threatAct)out.push(focusIntent(scope,'none','food is short and no danger is near'));
 }
 // 3. reserves
 for(const [good,amount] of Object.entries(p.reserves))if(amount!==undefined&&stockOf(g,good as never)<amount)flag('notice',`reserve:${good}`,`${good} below the reserve of ${amount}.`);
 // 4. repair and extend (D6 b: no new kinds placed)
 if(p.allow.build){
  const own=buildingsIn(g,scope),w=p.weights;
  const defensiveFirst=p.stance==='fortify';
  const damaged=own.filter(b=>isDamaged(g,b)).sort((a,b)=>(defensiveFirst?(+DEFENSIVE.includes(b.type)-+DEFENSIVE.includes(a.type)):0)||hpShare(a)-hpShare(b)||a.id-b.id);
  const repairs=1+Math.round((w.build+w.defence)*4);
  for(const b of damaged.slice(0,repairs))out.push(repairIntent(scope,b,`${BUILDINGS[b.type]?.name??b.type} at ${Math.round(hpShare(b)*100)}%`));
  if(p.stance==='grow'||w.build>=.3){
   const open=own.filter(hasOpenConstruction).sort((a,b)=>a.id-b.id).slice(0,1+Math.round(w.build*3));
   for(const b of open)out.push(constructIntent(scope,b,`finish the ${BUILDINGS[b.type]?.name??b.type}`));
  }
 }
 return out.slice(0,INTENT_RULES.maxIntentsPerReview);
}

/** Reviews one policy now. Exposed for tests and for a "review now" control. */
export function reviewPolicy(g:Game,p:StewardPolicy):ReviewOutcome{
 const steward=stewardFor(g,p),res:ReviewOutcome={policy:p,steward,intents:[],accepted:0,refused:0,missed:0};
 if(!g.state.realm||p.paused||!steward||(p.scope.kind!=='realm'&&!hallsOf(g,p.scope).length)){p.nextReviewAt=g.state.time+POLICY_RULES.baseReviewSeconds;return res;}
 p.nextReviewAt=g.state.time+reviewSeconds(steward.competence);
 const where=scopeLabel(g,p.scope),jump=scopeCentre(g,p.scope),key=scopeKey(p.scope),miss=missShare(steward.competence);
 res.intents=planIntents(g,p);
 res.intents.forEach((intent,i)=>{
  const target=(intent.args as {buildingId?:number})?.buildingId??(intent.args as {mode?:string})?.mode??'';
  const cause=`steward:${intent.command}:${target}`;
  if(hash32(g.state.seed,'steward',key,Math.floor(g.state.time),i)/4294967296<miss){res.missed++;return;}
  const r=executeIntent(g,p,intent);
  if(r.ok){res.accepted++;fileReport(g,{scope:p.scope,severity:'info',cause,text:`${where}: ${steward.name} saw to it: ${intent.why} (${r.reason}).`,jump});}
  else{res.refused++;fileReport(g,{scope:p.scope,severity:'decision',cause,text:`${where}: ${steward.name} could not act (${intent.why}): ${r.reason}.`,jump});}
 });
 return res;
}

/** One policy per step at most, the first one due in list order. */
export function tickStewards(g:Game):ReviewOutcome|null{
 const realm=g.state.realm;if(!realm||!realm.policies.length)return null;
 const now=g.state.time,p=realm.policies.find(x=>!x.paused&&(x.nextReviewAt===undefined||x.nextReviewAt<=now));
 return p?reviewPolicy(g,p):null;
}
