/**
 * Methods (discovery by practice) save schema and validator. Package P0 seam; see
 * claude/DESIGN-discovery-and-empire-abstraction.md section 2.3 and 2.11.
 *
 * state.methods is optional: absent means the feature is off and every legacy age gate applies.
 * The sanitizer clamps numbers and drops malformed records; it never rejects a save.
 * It does not know the method table (P1 owns defs): a P1 sanitizer registered through
 * extensions.ts may drop unknown method ids afterwards.
 */
import type {GameState,BldType,ResKind} from '../types';
import type {ItemKind,ItemStock,ProductionRecipe} from '../production';
import type {SkillId} from '../skills';
import type {KnowledgeProvenance} from '../knowledgeEvidence';
import type {PortWork} from '../navalClasses';

export const METHOD_FAMILIES=['field','herd','metal','fibre','kiln','build','heal','arms','fort','navigate','hull','rig','tool','record','food','power'] as const;
export type MethodFamily=typeof METHOD_FAMILIES[number];
export const METHOD_STAGES=['unknown','rumour','seen','trial','working','refined','lapsed'] as const;
export type MethodStage=typeof METHOD_STAGES[number];
export const INCENTIVE_IDS=['scarcity','loss','rivalry','market','patronage','problem','slack'] as const;
export type IncentiveId=typeof INCENTIVE_IDS[number];
/** Name of a counter the sim already keeps (e.g. 'practice:smeltCopper:batches', 'boat:loadedMeters'). P1 defines the readers. */
export type CounterId=string;
/** Physical setting a method needs: 'openSea','pineStand','hotSpring',... */
export type SettingId=string;
/** A practical problem the player can rank on the problem board (P2). */
export type ProblemId=string;
/** Hull sea-trial id (P5). */
export type HullTrialId=string;
export type MethodEffect=
 {kind:'openRecipe';recipes:ProductionRecipe[]}|
 {kind:'openBuilding';types:BldType[]}|
 {kind:'openUnit';types:string[]}|
 {kind:'openSection';sections:string[]}|
 /** bounded multiplier on a named recipe parameter; |factor-1| <= 0.25 */
 {kind:'tune';recipe:ProductionRecipe;param:'fuel'|'yield'|'failure'|'workSeconds';factor:number}|
 /** P1: legacy gates that are not one recipe/building/unit list: 'mine:copper', 'coinage', 'press:wine', 'facing', 'shipClass:trader' (methods/legacy.ts) */
 {kind:'openGate';gates:string[]};
/** P1: a paid prototype that is not a production recipe (buildings, units, hull classes). Inputs are paid from the stores at the start. */
export type MethodPrototype={wood?:number;stone?:number;copper?:number;items?:ItemStock;seconds:number;site?:BldType};
export type MethodDef={
 id:string;family:MethodFamily;name:string;
 /** at least one must be 'working' in this society */
 parents:string[];
 skill:SkillId;minMastery:number;
 evidence:{counter:CounterId;amount:number}[];
 /** another honest road to it, for a land where the first is closed: used only while `unless` does not work here */
 orElse?:{unless:string;evidence:{counter:CounterId;amount:number}[]};
 needs:{items?:ItemKind[];site?:BldType|PortWork;setting?:SettingId};
 incentives:IncentiveId[];
 trial:{recipe:ProductionRecipe}|{hullTrial:HullTrialId}|{prototype:MethodPrototype};
 effect:MethodEffect;
 /** P1: goods whose shortage pushes people to try this method (scarcity incentive) */
 scarce?:string[];
 /** P1: after this many successful uses with a holder at this mastery the method is 'refined' and its tune applies */
 refine?:{uses:number;mastery:number;tune:Extract<MethodEffect,{kind:'tune'}>};
 /** UI ordering, rival pacing and legacy mapping. Never a gate. */
 eraHint:number;
 /** gates another method also opens: either will do */alsoOpens?:string[];
 /** belongs to no age (writing, cut woods, steam as a toy): learned like any other, never counted toward an age */anyAge?:true;
};
export const METHOD_RULES={version:1,maxHolders:16,maxProvenance:8,maxProblems:3,maxBounties:32,maxMethodsPerTeam:512,maxIdLength:64} as const;
export type MethodState={
 v:1;stage:MethodStage;
 /** 0..1 */insight:number;
 /** highest insight the channels so far can give, 0..1 */ceiling:number;
 trials:number;failures:number;
 /** unit ids able to do it, cap 16 */holders:number[];
 provenance:KnowledgeProvenance[];
 firstAt:number;workingAt?:number;lastPractisedAt:number;
 /** P1: successful uses while working (refinement counter) */
 uses?:number;
 /** P1: when the last holder was lost with no record in store (lapse grace clock) */
 orphanedAt?:number;
 /** P1: a paid trial in progress: who makes it and when it resolves */
 pending?:{makerId:number;readyAt:number;startedAt:number;/** work-seconds it takes and those done so far; absent in older saves and with an army afield, where time alone decides */need?:number;work?:number};
 /** the person the player named for it */by?:number;
 /** what went wrong the last time, and when */lastFault?:string;lastFailedAt?:number;
};
export type Bounty={id:number;team:number;/** method id or family the prize is for */target:{methodId:string}|{family:MethodFamily};escrow:ItemStock&Partial<Record<ResKind,number>>;postedAt:number;expiresAt?:number};
export type MethodsState={
 version:1;
 /** team index (as string key) -> method id -> state */
 teams:Record<string,Record<string,MethodState>>;
 /** up to 3, ranked by the player */
 problems:ProblemId[];
 /** goods held in escrow */
 bounties:Bounty[];
 /** team -> when its next age became due (ages.ts); absent = none due */
 agesDue?:Record<string,number>;
 /** how many hands the player spares for trying things: 0 none, 1 some (the default), 2 many */spare?:0|1|2;
};

export function emptyMethodsState():MethodsState{return{version:1,teams:{},problems:[],bounties:[]};}
const obj=(x:unknown):x is Record<string,any>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const fin=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x);
const clamp=(v:number,lo:number,hi:number)=>v<lo?lo:v>hi?hi:v;
const PROVENANCE_KINDS=['observed','experimented','demonstrated','taught','inherited','traded','captured','recorded','unrecorded'];
export const validMethodId=(id:unknown):id is string=>typeof id==='string'&&id.length>0&&id.length<=METHOD_RULES.maxIdLength&&/^[a-zA-Z][\w.\-]*$/.test(id);

/** Returns a repaired MethodState or undefined to drop it. */
export function sanitizeMethodState(m:unknown,time:number,liveUnits:Set<number>):MethodState|undefined{
 if(!obj(m)||m.v!==1||!(METHOD_STAGES as readonly string[]).includes(m.stage))return undefined;
 const t=Math.max(0,fin(time)?time:0),at=(x:unknown,d:number)=>fin(x)?clamp(x,0,t):d;
 const holders=Array.isArray(m.holders)?[...new Set(m.holders.filter((id:unknown)=>Number.isSafeInteger(id)&&liveUnits.has(id as number)) as number[])].slice(0,METHOD_RULES.maxHolders):[];
 const provenance=Array.isArray(m.provenance)?(m.provenance as unknown[]).filter((p):p is KnowledgeProvenance=>obj(p)&&PROVENANCE_KINDS.includes(p.kind)&&typeof p.summary==='string'&&p.summary.length<=400).slice(0,METHOD_RULES.maxProvenance):[];
 const firstAt=at(m.firstAt,0),out:MethodState={v:1,stage:m.stage,insight:fin(m.insight)?clamp(m.insight,0,1):0,ceiling:fin(m.ceiling)?clamp(m.ceiling,0,1):0,
  trials:Number.isSafeInteger(m.trials)&&m.trials>0?m.trials:0,failures:Number.isSafeInteger(m.failures)&&m.failures>0?m.failures:0,
  holders,provenance,firstAt,lastPractisedAt:Math.max(firstAt,at(m.lastPractisedAt,firstAt))};
 if(out.failures>out.trials)out.failures=out.trials;
 if(m.workingAt!==undefined&&fin(m.workingAt))out.workingAt=clamp(m.workingAt,firstAt,t);
 if(Number.isSafeInteger(m.uses)&&m.uses>0)out.uses=m.uses;
 if(fin(m.orphanedAt))out.orphanedAt=clamp(m.orphanedAt,0,t);
 const pd=m.pending;if(obj(pd)&&Number.isSafeInteger(pd.makerId)&&fin(pd.readyAt)&&fin(pd.startedAt)&&pd.readyAt>=0&&pd.readyAt<=t+1e7)out.pending={makerId:pd.makerId,readyAt:pd.readyAt,startedAt:clamp(pd.startedAt,0,t),...(fin(pd.need)&&pd.need>0&&pd.need<=1e5?{need:pd.need,work:fin(pd.work)?clamp(pd.work,0,pd.need):0}:{})};
 if(Number.isSafeInteger(m.by)&&liveUnits.has(m.by))out.by=m.by;
 if(typeof m.lastFault==='string'&&m.lastFault.length<=120&&fin(m.lastFailedAt)){out.lastFault=m.lastFault;out.lastFailedAt=clamp(m.lastFailedAt,0,t);}
 return out;
}
/** Repairs state.methods in place. A wholly malformed record is removed (feature off), never a load failure. */
export function sanitizeMethodsState(s:GameState){
 const raw=(s as {methods?:unknown}).methods;if(raw===undefined)return;
 if(!obj(raw)||raw.version!==1){delete s.methods;return;}
 const live=new Set<number>(Array.isArray(s.units)?s.units.map(u=>u?.id):[]),teams:MethodsState['teams']={},nTeams=Array.isArray(s.tribes)?s.tribes.length:0;
 if(obj(raw.teams))for(const[key,map]of Object.entries(raw.teams)){
  const team=Number(key);if(!Number.isSafeInteger(team)||team<0||team>=nTeams||String(team)!==key||!obj(map))continue;
  const out:Record<string,MethodState>={};let n=0;
  for(const[id,m]of Object.entries(map)){if(n>=METHOD_RULES.maxMethodsPerTeam)break;if(!validMethodId(id))continue;const ok=sanitizeMethodState(m,s.time,live);if(ok){out[id]=ok;n++;}}
  teams[key]=out;
 }
 const problems=Array.isArray(raw.problems)?[...new Set((raw.problems as unknown[]).filter((p):p is string=>typeof p==='string'&&p.length>0&&p.length<=METHOD_RULES.maxIdLength))].slice(0,METHOD_RULES.maxProblems):[];
 const ids=new Set<number>(),bounties:Bounty[]=[];
 if(Array.isArray(raw.bounties))for(const b of raw.bounties as unknown[]){
  if(bounties.length>=METHOD_RULES.maxBounties)break;
  if(!obj(b)||!Number.isSafeInteger(b.id)||b.id<1||ids.has(b.id)||!Number.isSafeInteger(b.team)||b.team<0||b.team>=nTeams||!fin(b.postedAt)||!obj(b.target)||!obj(b.escrow))continue;
  const target=validMethodId(b.target.methodId)?{methodId:b.target.methodId}:(METHOD_FAMILIES as readonly string[]).includes(b.target.family)?{family:b.target.family as MethodFamily}:undefined;if(!target)continue;
  const escrow:Bounty['escrow']={};for(const[k,v]of Object.entries(b.escrow))if(typeof k==='string'&&k.length<=METHOD_RULES.maxIdLength&&fin(v)&&v>0)(escrow as Record<string,number>)[k]=v;
  const out:Bounty={id:b.id,team:b.team,target,escrow,postedAt:clamp(b.postedAt,0,Math.max(0,s.time))};if(fin(b.expiresAt))out.expiresAt=b.expiresAt;
  ids.add(b.id);bounties.push(out);
 }
 s.methods={version:1,teams,problems,bounties,...(raw.spare===0||raw.spare===2?{spare:raw.spare}:{})};
 for(const u of Array.isArray(s.units)?s.units:[]){const w=u?.tryWork as unknown;if(w!==undefined&&(!obj(w)||!validMethodId(w.method)||w.left!==undefined&&!(fin(w.left)&&w.left<=1e4)))delete u.tryWork;}
 if(obj(raw.agesDue)){const due:Record<string,number>={};for(const[k,v]of Object.entries(raw.agesDue))if(teams[k]&&fin(v)&&v>=0)due[k]=Math.min(v,s.time);if(Object.keys(due).length)s.methods.agesDue=due;}
}
