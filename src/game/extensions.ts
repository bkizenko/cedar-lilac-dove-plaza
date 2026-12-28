/**
 * Extension registry (DESIGN-discovery-and-empire-abstraction.md, package P0 "seams").
 *
 * Later packages (methods, ships, realm, ladder) register hooks here from their own files
 * instead of editing sim.ts, knowledge.ts, production.ts or persistence.ts. With nothing
 * registered every runner is a no-op, so behaviour is unchanged.
 *
 * Rules for hook authors:
 * - Hooks must be deterministic (no Math.random, no wall clock) and must not throw on old saves.
 * - A tick hook must return quickly when its own state (state.methods, state.realm, ...) is absent.
 * - A state sanitizer repairs or drops bad records in place and never rejects a save.
 * - Registration is keyed by id and idempotent; re-registering an id replaces the earlier hook.
 *
 * Type-only imports keep this module free of runtime cycles with sim.ts.
 */
import type {Game} from './sim';
import type {GameState,Building} from './types';
import type {KnowledgeTopic,KnowledgeActionResult} from './knowledge';
import type {ProductionProject,ProductionRecipe,ItemStock} from './production';

/** Runs once per simulated step after the clock advances (sim.ts step, beside advanceSkillDay). dt = simulated seconds. */
export type TickHook=(g:Game,dt:number)=>void;
/** Adds knowledge-panel topics for the player (team 0). Topics pass through annotateKnowledge like built-in ones. */
export type KnowledgeTopicsHook=(g:Game)=>KnowledgeTopic[];
/** Handles a knowledge action id. Return undefined when the id is not this hook's. Use an id prefix such as 'method:'. */
export type KnowledgeActionHook=(g:Game,id:string)=>KnowledgeActionResult|undefined;
/** One finished production batch, after recordProductionPractice has updated the society's demonstration record. */
export type ProductionPracticeEvent={team:number;recipe:ProductionRecipe;makerId:number;outputs:ItemStock;/** useful output units (0 = the batch failed) */useful:number;success:boolean;project:ProductionProject};
export type ProductionPracticeHook=(g:Game,ev:ProductionPracticeEvent)=>void;
/** Repairs one optional state field in a decoded (plain JSON) save before it becomes a Game. Mutates s; never throws. */
export type StateSanitizer=(s:GameState)=>void;
/** P1 addition: answers a legacy age gate ('recipe:smeltTin', 'mine:copper', 'coinage', ...). undefined = no opinion (legacy rule
 * applies), null = open, string = closed with that reason. The first resolver with an opinion wins. */
export type GateResolver=(g:Game,team:number,gate:string)=>string|null|undefined;
/**
 * A physical event between societies (DESIGN-languages-civs-settlements.md section 7, package L0).
 * team = the society that acted or received; other/from = the counterpart society.
 * - meeting: an accepted contact action by the player with a foreign person (encounters.ts performContactAction)
 * - trade: a trade meeting at a foreign hall (barter.ts recordTradeMeeting) or a completed visitor exchange (visitors.ts)
 * - joined: a person changed society to team (willing migrant, refugee taken in, enslaved captive freed into the village)
 * - hallFounded: a town hall finished construction or was landed with a sea tribe (sim.ts)
 * - societyFell: a rival society lost its last person (sim.ts rivalTick)
 * - lesson: a paid lesson from another society was reported home (tradedTeaching.ts); other = the teacher's society
 * - record: a method record made by another society was studied (methodRecords.ts); other = the record's society
 * - guestReturned: an envoy who talked with another society's people returned home (delegations.ts)
 * Fired after the world change. Hooks must not change the outcome of the action that fired them.
 */
export type SocietyEvent=
 {kind:'meeting';team:number;other:number;action:string;unitId:number}|
 {kind:'trade';team:number;other:number;via:'tradeMeeting'|'visitor';unitId:number}|
 {kind:'joined';team:number;from:number;unitId:number;via:'migrant'|'refugee'|'captive'}|
 {kind:'hallFounded';team:number;hallId:number;via:'built'|'landed'}|
 {kind:'societyFell';team:number}|
 {kind:'lesson';team:number;other:number;unitId:number}|
 {kind:'record';team:number;other:number;unitId:number}|
 {kind:'guestReturned';team:number;other:number;unitId:number};
export type SocietyEventHook=(g:Game,ev:SocietyEvent)=>void;

/** Why one batch cannot be begun here, beyond goods and hands (undefined = no opinion). Keyed by recipe id. */
export type RecipeIssue=(g:Game,team:number,b:Building)=>string|null|undefined;
const recipeIssues=new Map<string,RecipeIssue>();
export function registerRecipeIssue(recipe:string,fn:RecipeIssue){recipeIssues.set(recipe,fn);}
export function recipeIssueOf(g:Game,team:number,recipe:string,b:Building):string|null{return resolveGate(g,team,'recipe:'+recipe)||recipeIssues.get(recipe)?.(g,team,b)||null;}

type Entry<T>={id:string;fn:T};
const ticks:Entry<TickHook>[]=[],topics:Entry<KnowledgeTopicsHook>[]=[],actions:Entry<KnowledgeActionHook>[]=[],practice:Entry<ProductionPracticeHook>[]=[],sanitizers:Entry<StateSanitizer>[]=[],gates:Entry<GateResolver>[]=[],society:Entry<SocietyEventHook>[]=[];
function put<T>(list:Entry<T>[],id:string,fn:T){const i=list.findIndex(e=>e.id===id);if(i>=0)list[i]={id,fn};else list.push({id,fn});}

export function registerTickHook(id:string,fn:TickHook){put(ticks,id,fn);}
export function registerKnowledgeTopics(id:string,fn:KnowledgeTopicsHook){put(topics,id,fn);}
export function registerKnowledgeAction(id:string,fn:KnowledgeActionHook){put(actions,id,fn);}
export function registerProductionPracticeHook(id:string,fn:ProductionPracticeHook){put(practice,id,fn);}
export function registerStateSanitizer(id:string,fn:StateSanitizer){put(sanitizers,id,fn);}
export function registerGateResolver(id:string,fn:GateResolver){put(gates,id,fn);}
/** Society event hook. Must return at once when its own state (state.languages, state.civs, state.settlements) is absent. */
export function registerSocietyEventHook(id:string,fn:SocietyEventHook){put(society,id,fn);}
/** Test helper: removes a hook of any kind by id. */
export function unregisterExtension(id:string){for(const list of [ticks,topics,actions,practice,sanitizers,gates,society,yieldMods,cropYears,farmWorks,lossMods,ruinFinds] as Entry<unknown>[][]){const i=list.findIndex(e=>e.id===id);if(i>=0)list.splice(i,1);}}
/** Read-only view of registered ids, for tests and diagnostics. */
export function registeredExtensions(){return{ticks:ticks.map(e=>e.id),knowledgeTopics:topics.map(e=>e.id),knowledgeActions:actions.map(e=>e.id),productionPractice:practice.map(e=>e.id),sanitizers:sanitizers.map(e=>e.id),gates:gates.map(e=>e.id),societyEvents:society.map(e=>e.id),farmYield:yieldMods.map(e=>e.id),cropYear:cropYears.map(e=>e.id),farmWork:farmWorks.map(e=>e.id),storageLoss:lossMods.map(e=>e.id),ruinFind:ruinFinds.map(e=>e.id)};}

/** Diagnostics only (scripts/soak-all.mjs): when set, each tick hook is timed and reported. Null by default, so the hot path is a single check. */
let tickProfiler:((id:string,ms:number)=>void)|null=null;
export function setTickProfiler(fn:((id:string,ms:number)=>void)|null){tickProfiler=fn;}
export function runExtensionTicks(g:Game,dt:number){
 if(!tickProfiler){for(const e of ticks)e.fn(g,dt);return;}
 for(const e of ticks){const t=performance.now();e.fn(g,dt);tickProfiler(e.id,performance.now()-t);}
}
/** The same, with a rest offered after each: the live game may draw a picture in between, so that several slow reviews do not fall into one frame. */
export function* extensionTickParts(g:Game,dt:number):Generator<void,void>{if(tickProfiler){runExtensionTicks(g,dt);return;}for(const e of ticks){e.fn(g,dt);yield;}}
export function extensionKnowledgeTopics(g:Game):KnowledgeTopic[]{const out:KnowledgeTopic[]=[];for(const e of topics)out.push(...e.fn(g));return out;}
export function runExtensionKnowledgeAction(g:Game,id:string):KnowledgeActionResult|undefined{for(const e of actions){const r=e.fn(g,id);if(r)return r;}return undefined;}
export function notifyProductionPractice(g:Game,ev:ProductionPracticeEvent){for(const e of practice)e.fn(g,ev);}
export function runStateSanitizers(s:GameState){for(const e of sanitizers)e.fn(s);}
/** Legacy age gate override (P1). undefined when no resolver has an opinion: the caller keeps its age rule. */
export function resolveGate(g:Game,team:number,gate:string):string|null|undefined{for(const e of gates){const r=e.fn(g,team,gate);if(r!==undefined)return r;}return undefined;}
export function notifySocietyEvent(g:Game,ev:SocietyEvent){for(const e of society)e.fn(g,ev);}

/* ---------- FARM1 farming-depth seams (src/game/farmDepth.ts). With nothing registered every runner is a no-op and returns 1 or does nothing. ---------- */
/** Extra multiplier on a field's expected harvest (settlement.farmHarvestEstimate). Must be pure: it is also read by forecasts. */
export type FarmYieldModifier=(g:Game,b:Building,kind:string)=>number;
/** A field's calendar year turned over (settlement.crop): prev is the finished year's crop record, before the new one replaces it. */
export type CropYearHook=(g:Game,b:Building,prev:{year:number;planted:number;kind?:string;remaining:number;ripened:boolean})=>void;
/** One step of real field work by a person (settlement.farmWork), after the crop record moved. phase: 0 spring, 1 summer, 2 autumn. */
export type FarmWorkHook=(g:Game,u:import('./types').Unit,b:Building,phase:number,dt:number,sowing:boolean)=>void;
/** Multiplier (>=0) on the spoilage rate of a stored food kind (pantry.lossRates). */
export type StorageLossModifier=(g:Game,team:number,kind:string)=>number;
/** Reader for a methods evidence counter kind such as 'farm' ('farm:harvests'). */
export type CounterReader=(g:Game,team:number,key:string)=>number;
const yieldMods:Entry<FarmYieldModifier>[]=[],cropYears:Entry<CropYearHook>[]=[],farmWorks:Entry<FarmWorkHook>[]=[],lossMods:Entry<StorageLossModifier>[]=[],counters:Map<string,CounterReader>=new Map();
export function registerFarmYieldModifier(id:string,fn:FarmYieldModifier){put(yieldMods,id,fn);}
export function registerCropYearHook(id:string,fn:CropYearHook){put(cropYears,id,fn);}
export function registerFarmWorkHook(id:string,fn:FarmWorkHook){put(farmWorks,id,fn);}
export function registerStorageLossModifier(id:string,fn:StorageLossModifier){put(lossMods,id,fn);}
export function registerCounterReader(kind:string,fn:CounterReader){counters.set(kind,fn);}
export function farmYieldFactor(g:Game,b:Building,kind:string):number{let f=1;for(const e of yieldMods)f*=e.fn(g,b,kind);return f;}
export function notifyCropYear(g:Game,b:Building,prev:Parameters<CropYearHook>[2]){for(const e of cropYears)e.fn(g,b,prev);}
export function notifyFarmWork(g:Game,u:import('./types').Unit,b:Building,phase:number,dt:number,sowing:boolean){for(const e of farmWorks)e.fn(g,u,b,phase,dt,sowing);}
export function storageLossFactor(g:Game,team:number,kind:string):number{let f=1;for(const e of lossMods)f*=e.fn(g,team,kind);return f;}
export function extensionCounter(g:Game,team:number,kind:string,key:string):number{const r=counters.get(kind);return r?r(g,team,key):0;}

/* ---------- NB1 ruin-find seam (src/game/neighbours/ruinExplore.ts). With nothing registered it does nothing. ---------- */
/** A player worker took one find from a ruin (ruinsWorld.lootRuins), after the find was marked taken. kind 'lore' is a carved record. */
export type RuinFindHook=(g:Game,site:import('./ruinsWorld').RuinSite,find:{slot:string;kind:string;amount:number},u:import('./types').Unit)=>void;
const ruinFinds:Entry<RuinFindHook>[]=[];
export function registerRuinFindHook(id:string,fn:RuinFindHook){put(ruinFinds,id,fn);}
export function notifyRuinFind(g:Game,site:import('./ruinsWorld').RuinSite,find:{slot:string;kind:string;amount:number},u:import('./types').Unit){for(const e of ruinFinds)e.fn(g,site,find,u);}
