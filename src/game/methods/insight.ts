/**
 * Insight triggers (DESIGN 2.4). Insight only moves inside hooks on events the sim already records:
 * - a finished production batch (extensions.ts production-practice hook): success feeds adjacent methods, a failure after
 *   real practice feeds them more; a success with a working method's own recipe makes the maker a holder and counts a use;
 * - one sim day of real skill practice (people who trained the method's skill that day);
 * - watching a foreign holder at work nearby (contact copying, capped at the watching ceiling 0.4).
 * No timer, no yield: with nobody practising nothing changes.
 */
import type {Game} from '../sim';
import type {MethodDef} from './schema';
import type {ProductionPracticeEvent} from '../extensions';
import {METHOD_DEFS,LEARNED_METHODS,methodDef} from './defs';
import {METHOD_CORE_RULES as R,methodsOn,teamTracked,methodRecord,grantMethodInsight,methodAdjacent,stageWorks,methodPeople,personMastery,addMethodHolder,methodWorking} from './state';
import {proveMethod} from './prove';
import {incentiveMultiplier} from './incentives';
import {extensionCounter} from '../extensions';
import {recipeSkill,skillsEnabled,unitRecord,dayIndex} from '../skillRuntime';
import {entryMastery,type SkillId} from '../skills';

/* ---------- evidence counters (CounterId readers over data the sim already keeps) ---------- */
/** 'practice:<recipe>' successful batches, 'failed:<recipe>' failed batches, 'built:<type>' finished buildings,
 *  'stock:<item or resource>' amount in store, 'units:<type>' living units. Unknown counters read 0. */
export function readCounter(g:Game,team:number,counter:string):number{
 const i=counter.indexOf(':');if(i<0)return 0;const kind=counter.slice(0,i),key=counter.slice(i+1),t=g.tribe(team);if(!t)return 0;
 if(kind==='practice'||kind==='failed'){const pp=t.productionPractice as Record<string,{batches:number;failedBatches:number}>|undefined,h=pp?.[key],alias=key==='grindGunpowder'?pp?.mixGunpowder:undefined; // real powder (ladder B) feeds the stand-in's evidence
  const own=h?(kind==='practice'?h.batches:h.failedBatches):0,extra=alias?(kind==='practice'?alias.batches:alias.failedBatches):0;return own+extra;}
 if(kind==='built'){let n=0;for(const b of g.state.buildings)if(b.team===team&&b.type===key&&b.hp>0&&g.finished(b))n++;return n;}
 if(kind==='stock'){
  if(key==='copperMetal'||key==='ironMetal')return (key==='copperMetal'?t.copper:t.iron)||0;
  const v=(t.items as Record<string,number>|undefined)?.[key]??(t as unknown as Record<string,unknown>)[key];return typeof v==='number'&&Number.isFinite(v)?v:0;}
 if(kind==='units'){let n=0;for(const u of g.state.units)if(u.team===team&&u.hp>0&&u.type===key)n++;return n;}
 return extensionCounter(g,team,kind,key); // FARM1: 'farm:<key>' (0 for unknown kinds)
}
/** What this people must have done first: the usual road, or the other one where the usual one is closed to them (lands with iron and no copper). */
export const evidenceOf=(g:Game,team:number,d:MethodDef)=>d.orElse&&!methodWorking(g,team,d.orElse.unless)?d.orElse.evidence:d.evidence;
/** Someone who was shown how needs half the practice of someone who has to find out. */
export function evidenceNeed(g:Game,team:number,d:MethodDef,e:{counter:string;amount:number}):number{
 const shown=e.counter.startsWith('practice:')&&methodRecord(g,team,d.id)?.provenance.some(p=>p.kind==='taught'||p.kind==='captured'||p.kind==='inherited'||p.kind==='experimented'&&p.sourceTeam!==undefined);
 return shown?Math.ceil(e.amount/2):e.amount;
}
export function evidenceMissing(g:Game,team:number,d:MethodDef):string[]{
 return evidenceOf(g,team,d).filter(e=>readCounter(g,team,e.counter)<evidenceNeed(g,team,d,e)).map(e=>`${e.counter} ${Math.floor(readCounter(g,team,e.counter))}/${evidenceNeed(g,team,d,e)}`);
}

/** A craft that belongs to no age is taken up only once its trouble is here: nobody puzzles over tallies with ten baskets to count, or over pumps with dry pits. */
const TROUBLE:Record<string,string>={memory:'there was too much to remember',woods:'the hills round the furnaces were bare',pits:'the pits were full of water'};
const trouble=(counter:string):string|undefined=>TROUBLE[counter.slice(0,counter.indexOf(':'))];
export const paysHere=(g:Game,team:number,d:MethodDef)=>!d.anyAge||d.evidence.every(e=>!trouble(e.counter)||readCounter(g,team,e.counter)>=e.amount);
/** The trouble such a craft answers, in words, when it is here; '' otherwise. */
export const troubleOf=(g:Game,team:number,d:MethodDef)=>d.anyAge&&paysHere(g,team,d)?d.evidence.map(e=>trouble(e.counter)).find(Boolean)??'':'';

/* ---------- recipe feeds ---------- */
/** Recipes a working method opens (its own practice). */
export function methodRecipes(d:MethodDef):string[]{
 if(d.effect.kind==='openRecipe')return [...d.effect.recipes];
 if(d.effect.kind==='openGate')return d.effect.gates.filter(x=>x.startsWith('recipe:')).map(x=>x.slice(7));
 return [];
}
/** Methods whose insight a batch of this recipe feeds: same skill as the recipe, or a parent opens the recipe. */
const FEEDS=new Map<string,MethodDef[]>();
export function methodsFedBy(recipe:string):readonly MethodDef[]{
 let a=FEEDS.get(recipe);if(a)return a;const skill=recipeSkill(recipe);
 a=LEARNED_METHODS.filter(d=>d.skill===skill||d.parents.some(p=>methodRecipes(methodDef(p)!).includes(recipe)));
 FEEDS.set(recipe,a);return a;
}
const RECIPE_OWNER=new Map<string,MethodDef>();for(const d of METHOD_DEFS)for(const r of methodRecipes(d))RECIPE_OWNER.set(r,d);
// Ore smelting opens the ground as well as the fire, so its gate is the mine; the smelting itself is still its own work.
RECIPE_OWNER.set('smeltCopper',methodDef('metal.oreSmelting')!);RECIPE_OWNER.set('smeltIron',methodDef('metal.ironSmelting')!);
export const methodForRecipe=(recipe:string)=>RECIPE_OWNER.get(recipe);

function makerMastery(g:Game,makerId:number,recipe:string){
 const u=g.state.units.find(u=>u.id===makerId);if(!u)return 0;const skill=recipeSkill(recipe);
 if(skill&&skillsEnabled(g)){const r=unitRecord(u);return r?entryMastery(r,skill):0;}
 const ps=(u.productionSkills as Record<string,{successfulBatches:number}>|undefined)?.[recipe];return Math.min(.6,.1+.05*(ps?.successfulBatches??0));
}
/** Production-practice hook body. */
export function onProductionPractice(g:Game,ev:ProductionPracticeEvent){
 if(!methodsOn(g)||!teamTracked(g,ev.team))return;
 const own=methodForRecipe(ev.recipe);
 // Whoever has made it and brought it home knows how: no separate trial is asked of them.
 if(own&&own.parents.length&&ev.success&&!methodWorking(g,ev.team,own.id)&&methodAdjacent(g,ev.team,own.id))proveMethod(g,ev.team,own,g.state.units.find(u=>u.id===ev.makerId));
 if(own&&ev.success){const m=methodRecord(g,ev.team,own.id);if(m&&stageWorks(m.stage)){m.uses=(m.uses||0)+1;m.lastPractisedAt=g.state.time;addMethodHolder(g,ev.team,own.id,ev.makerId,'practice',`Made ${ev.recipe} and delivered it`);}}
 const mastery=makerMastery(g,ev.makerId,ev.recipe),h=(g.tribe(ev.team)?.productionPractice as Record<string,{batches:number}>|undefined)?.[ev.recipe];
 const failureCounts=!ev.success&&(h?.batches??0)>=R.failureAfterSuccesses;
 if(!ev.success&&!failureCounts)return;
 for(const d of methodsFedBy(ev.recipe)){
  if(!methodAdjacent(g,ev.team,d.id))continue;const m=methodRecord(g,ev.team,d.id);if(m&&stageWorks(m.stage))continue;
  const base=ev.success?R.batchGain*(.5+mastery):R.failureGain;
  grantMethodInsight(g,ev.team,d.id,base*incentiveMultiplier(g,ev.team,d),'practice',{summary:ev.success?`Practice at ${ev.recipe}`:`A failed ${ev.recipe} batch showed what went wrong`,contributorIds:[ev.makerId],method:d.id});
 }
}

/** Daily: people who trained a skill today feed the adjacent methods of that skill. Needs the per-person skill model. */
export function dailySkillInsight(g:Game,team:number){
 if(!skillsEnabled(g))return;const day=g.state.skillModel?.day??dayIndex(g);
 const sums=new Map<SkillId,number>();
 for(const u of methodPeople(g,team)){const r=unitRecord(u);if(!r)continue;for(const[id,e]of Object.entries(r.x) as [SkillId,number[]][]){if(!e||e[1]!==day)continue;const m=entryMastery(r,id);if(m>.05)sums.set(id,(sums.get(id)||0)+m);}}
 if(!sums.size)return;
 for(const d of LEARNED_METHODS){
  const s=sums.get(d.skill);if(!s||!methodAdjacent(g,team,d.id))continue;const m=methodRecord(g,team,d.id);if(m&&stageWorks(m.stage))continue;
  grantMethodInsight(g,team,d.id,R.dailyGain*Math.min(R.dailyMasteryCap,s)*incentiveMultiplier(g,team,d),'practice');
 }
}

/** CROP1 (BT8-4): raising palisade sections is the daily practice timber framing grows from. 'build.lookout' had only the building-skill daily gain (insight 0.27 after 4000 s with one section
 * standing, so the 8.2 m barracks never became raisable). Each finished palisade section standing adds a little insight per sim day (up to timberSections of them), through the ordinary
 * 'practice' channel and the method's own adjacency (post and thatch in use). The same for every people. */
export const TIMBER_PRACTICE={methodId:'build.lookout',timberSections:4,gainPerSection:.05} as const;
export function timberPractice(g:Game,team:number){
 if(!methodsOn(g)||!teamTracked(g,team)||!methodAdjacent(g,team,TIMBER_PRACTICE.methodId))return 0;
 const m=methodRecord(g,team,TIMBER_PRACTICE.methodId);if(m&&stageWorks(m.stage))return 0;
 const n=Math.min(TIMBER_PRACTICE.timberSections,readCounter(g,team,'built:palisade'));if(n<=0)return 0;
 return grantMethodInsight(g,team,TIMBER_PRACTICE.methodId,TIMBER_PRACTICE.gainPerSection*n,'practice',{summary:'Raising palisade timbers showed how a frame carries a wide roof'});
}

/** Contact copying: a tracked society's adult near a foreign holder of a working method gains watching insight (max 0.4). */
export function watchForeignHolders(g:Game){
 const teams=g.state.methods?.teams;if(!teams)return;const keys=Object.keys(teams);if(keys.length<2)return;
 const units=new Map(g.state.units.filter(u=>u.hp>0).map(u=>[u.id,u]));
 for(const src of keys){const sTeam=Number(src);
  for(const[id,m]of Object.entries(teams[src])){
   if(!stageWorks(m.stage)||!m.holders.length)continue;const d=methodDef(id);if(!d)continue;
   for(const dst of keys){const team=Number(dst);if(team===sTeam)continue;const mine=methodRecord(g,team,id);if(mine&&(stageWorks(mine.stage)||mine.insight>=.4))continue;
    let gain=0,watcher:number|undefined;
    for(const hid of m.holders){const h=units.get(hid);if(!h||h.team!==sTeam)continue;
     for(const u of methodPeople(g,team)){if(Math.hypot(u.x-h.x,u.z-h.z)>R.watchRadius)continue;const v=R.watchGain*(.25+personMastery(g,u,d.skill));if(v>gain){gain=v;watcher=u.id;}}}
    if(gain>0)grantMethodInsight(g,team,id,gain,'watching',{summary:`Watched a skilled ${g.state.tribes[sTeam]?.name??'foreign'} hand at work`,sourceTeam:sTeam,sourceName:g.state.tribes[sTeam]?.name,contributorIds:watcher!==undefined?[watcher]:undefined,method:id});
   }
  }
 }
}
