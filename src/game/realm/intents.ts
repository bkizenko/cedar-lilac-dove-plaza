/**
 * Steward intents and their executor (DESIGN 4.4 steps 3-5). Every intent goes through the same command
 * functions a player click uses (queueBuildingRepair, setFocusMode, the construction order fields), so
 * ownership, cost and feasibility checks are unchanged. Stewards never touch a person with a direct player
 * order, a job lock, a paid task or a selection (the focusModes.ts rule). D6 default (b): stewards extend and
 * repair only; placing a new kind of building is left to the player (a 'decision' report).
 */
import type {Game} from '../sim';
import type {Building,ResKind,Unit} from '../types';
import {isDependent} from '../settlement';
import {hasTaskCommitment} from '../workCommitments';
import {buildingRepairIssue,queueBuildingRepair,repairQuote} from '../buildingMaintenance';
import {hasConstructionWork} from '../constructionTargets';
import {focusModeOf,setFocusMode,type FocusMode} from '../focusModes';
import {seasonSecondsOf} from '../calendarPacing';
import type {Intent,StewardPolicy} from './schema';

export const INTENT_RULES={version:1,maxIntentsPerReview:8,buildersPerSite:2,damagedHpShare:.9,damagedCondition:.8,actorCandidates:4} as const;
export type IntentResult={ok:boolean;reason:string;spent?:Partial<Record<ResKind,number>>};

/** A person a steward may redirect: free, adult, no player order, no lock, no paid task, not selected. */
export function stewardMayUse(g:Game,u:Unit):boolean{
 return u.team===0&&u.hp>0&&u.type==='worker'&&!u.prisoner&&!u.boat&&!isDependent(g,u)&&!u.jobLock&&!u.emergency&&!u.recalled&&!u.expedition&&!u.envoy&&!u.visit&&!u.scout&&!u.selected
  &&!hasTaskCommitment(u)&&u.drill==null&&u.carry===0&&u.order!=='hold'&&u.order!=='move'&&u.order!=='attack'&&u.order!=='trade'&&u.order!=='explore'&&u.order!=='build'
  &&u.buildingRepairId===undefined&&!u.buildOrder&&!u.tributeJourney&&!u.foundingJourney;
}
export function isDamaged(g:Game,b:Building):boolean{
 return b.team===0&&b.hp>0&&g.finished(b)&&!b.repair&&!b.renovation&&!!repairQuote(b)&&(b.hp<b.maxHp*INTENT_RULES.damagedHpShare||(b.maintenance?.condition??1)<INTENT_RULES.damagedCondition);
}
export const hasOpenConstruction=(b:Building)=>b.team===0&&b.hp>0&&hasConstructionWork(b)&&!b.plannedCost&&!b.renovation;

export const repairIntent=(scope:Intent['scope'],b:Building,why:string):Intent=>({scope,command:'repair',args:{buildingId:b.id},cost:{...(repairQuote(b)?.materials??{})} as Partial<Record<ResKind,number>>,why});
export const constructIntent=(scope:Intent['scope'],b:Building,why:string):Intent=>({scope,command:'construct',args:{buildingId:b.id},cost:{},why});
export const focusIntent=(scope:Intent['scope'],mode:FocusMode,why:string):Intent=>({scope,command:'setFocus',args:{mode},cost:{},why});

const seasonOf=(g:Game)=>Math.floor(g.state.time/Math.max(1,seasonSecondsOf(g.state)));
/** Goods still spendable this season under the policy's cap (Infinity where no cap is set). */
export function capLeft(g:Game,p:StewardPolicy|undefined,k:ResKind):number{
 if(!p)return Infinity;const cap=p.spendCap[k];if(cap===undefined)return Infinity;
 const spent=p.spent&&p.spent.season===seasonOf(g)?p.spent.res[k]??0:0;return Math.max(0,cap-spent);
}
function charge(g:Game,p:StewardPolicy|undefined,cost:Partial<Record<ResKind,number>>){
 if(!p)return;const season=seasonOf(g);if(!p.spent||p.spent.season!==season)p.spent={season,res:{}};
 for(const [k,v] of Object.entries(cost))if(v)p.spent.res[k as ResKind]=(p.spent.res[k as ResKind]??0)+v;
}
function nearestFree(g:Game,b:Building,n:number):Unit[]{
 return g.state.units.filter(u=>stewardMayUse(g,u)).map(u=>({u,d:Math.hypot(u.x-b.x,u.z-b.z)})).sort((a,c)=>a.d-c.d||a.u.id-c.u.id).slice(0,n).map(x=>x.u);
}

/** Runs one intent through the ordinary command path. The policy (if any) bounds spending per season. */
export function executeIntent(g:Game,p:StewardPolicy|undefined,intent:Intent):IntentResult{
 for(const [k,v] of Object.entries(intent.cost))if(v&&v>capLeft(g,p,k as ResKind))return {ok:false,reason:`over the season's ${k} spending cap`};
 const args=(intent.args??{}) as {buildingId?:number;mode?:FocusMode};
 if(intent.command==='repair'){
  const b=g.state.buildings.find(x=>x.id===args.buildingId);if(!b)return {ok:false,reason:'the building is gone'};
  const issue=buildingRepairIssue(g,b.id);if(issue)return {ok:false,reason:issue.toLowerCase()};
  const cost=intent.cost;
  for(const u of nearestFree(g,b,INTENT_RULES.actorCandidates)){
   const r=queueBuildingRepair(g,b.id,u.id);
   if(r.accepted){charge(g,p,cost);return {ok:true,reason:r.reason,spent:cost};}
  }
  return {ok:false,reason:'no free hands to send'};
 }
 if(intent.command==='construct'){
  const b=g.state.buildings.find(x=>x.id===args.buildingId);if(!b||!hasOpenConstruction(b))return {ok:false,reason:'nothing left to build there'};
  const crew=nearestFree(g,b,INTENT_RULES.buildersPerSite);if(!crew.length)return {ok:false,reason:'no free hands to send'};
  for(const u of crew){u.order='build';u.node=b;u.tx=b.x;u.tz=b.z;u.target=null;if(b.type==='townhall')u.homeHall=b.id;}
  return {ok:true,reason:`${crew.length} sent to build`};
 }
 if(intent.command==='setFocus'){
  const mode=args.mode??'none';if(focusModeOf(g)===mode)return {ok:false,reason:'already so'};
  return setFocusMode(g,mode)?{ok:true,reason:`town focus set to ${mode==='none'?'normal':mode}`}:{ok:false,reason:'unknown focus'};
 }
 return {ok:false,reason:`stewards cannot ${intent.command} yet`};
}
