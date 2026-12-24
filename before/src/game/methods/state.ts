/**
 * Method state access and the one place insight changes (DESIGN 2.3-2.5).
 * Everything here is a no-op when state.methods is absent. Root methods are always working and hold no record.
 */
import type {Game} from '../sim';
import type {Unit} from '../types';
import type {KnowledgeProvenance} from '../knowledgeEvidence';
import type {MethodDef,MethodState,MethodStage,MethodsState} from './schema';
import {METHOD_RULES} from './schema';
import {methodDef,isRootMethod} from './defs';
import {LADDER_E_METHOD_IDS} from './defs-industrial';
import {LADDER_F_METHOD_IDS} from './defs-electric';
import {LADDER_G_METHOD_IDS} from './defs-future';
import {skillsEnabled,unitRecord} from '../skillRuntime';
import {entryMastery,type SkillId} from '../skills';
import {isDependent} from '../settlement';
import {serviceOn} from '../ages/serving';
import {registerMethodTransferModifier,unregisterMethodTransferModifier,transferModifiers} from './transferRegistry';

/** Insight channels and the highest insight each can give (DESIGN 2.5). Captives and adopted communities add holders directly. */
export const METHOD_CHANNELS={practice:1,watching:.4,example:.6,record:.8,lesson:1,captive:1,inherited:1} as const;
export type MethodChannel=keyof typeof METHOD_CHANNELS;
const CHANNEL_KIND:Record<MethodChannel,KnowledgeProvenance['kind']>={practice:'experimented',watching:'observed',example:'experimented',record:'recorded',lesson:'taught',captive:'captured',inherited:'inherited'};
export const METHOD_CORE_RULES={version:1,
 /** insight per successful batch of a feeding recipe, before mastery and incentives */batchGain:.03,
 /** insight per failed batch after real practice (at least failureAfterSuccesses successes of that recipe) */failureGain:.08,failureAfterSuccesses:3,
 /** daily insight per unit of summed practitioner mastery in the method's skill (cap dailyMasteryCap) */dailyGain:.02,dailyMasteryCap:4,
 /** watching a foreign holder within this radius, per watch window */watchRadius:30,watchSeconds:5,watchGain:.02,
 /** lapse grace in sim days with no holder and no record; an academy doubles it */lapseGraceDays:4,lapseInsight:.6,
 /** mastery assumed when the per-person skill model is off */fallbackMastery:.3} as const;

export const methodsOn=(g:Game)=>g.state.methods!==undefined;
const ms=(g:Game):MethodsState|undefined=>g.state.methods;
/** True when this society keeps a method record. The player society is tracked from the first tick; rivals once P9 creates theirs. */
export const teamTracked=(g:Game,team:number)=>!!ms(g)?.teams[String(team)];
export function ensureTeam(g:Game,team:number){const s=ms(g);if(!s)return undefined;return s.teams[String(team)]??=({});}
export function methodRecord(g:Game,team:number,id:string):MethodState|undefined{return ms(g)?.teams[String(team)]?.[id];}
export function ensureMethodRecord(g:Game,team:number,id:string):MethodState|undefined{
 const map=ensureTeam(g,team),d=methodDef(id);if(!map||!d||isRootMethod(d))return undefined;
 return map[id]??=({v:1,stage:'unknown',insight:0,ceiling:0,trials:0,failures:0,holders:[],provenance:[],firstAt:g.state.time,lastPractisedAt:g.state.time});
}
export function methodStage(g:Game,team:number,id:string):MethodStage{
 const d=methodDef(id);if(!d)return 'unknown';if(isRootMethod(d))return 'working';return methodRecord(g,team,id)?.stage??'unknown';
}
export const stageWorks=(s:MethodStage)=>s==='working'||s==='refined';
export const methodWorking=(g:Game,team:number,id:string)=>stageWorks(methodStage(g,team,id));
/** At least one parent is working: the method is adjacent to what this society already does. */
/** Ladder E rows exist only in ladder E worlds: elsewhere they are never adjacent, so nobody gains insight in them, is offered them or counts them. */
export const methodInWorld=(g:Pick<Game,'state'>,id:string)=>(g.state.ladderE===1||!LADDER_E_METHOD_IDS.has(id))&&(g.state.ladderF===1||!LADDER_F_METHOD_IDS.has(id))&&(g.state.ladderG===1||!LADDER_G_METHOD_IDS.has(id));
export function methodAdjacent(g:Game,team:number,id:string){const d=methodDef(id);return !!d&&methodInWorld(g,id)&&d.parents.some(p=>methodWorking(g,team,p))&&methodGround(g,team,d);}
/** A later craft leans on the tools and habits of the time just before it, not on its one parent alone: nobody goes from a charcoal
 * heap to gunpowder. It asks for a few known crafts of the era before it or later (none for the first). */
export const GROUND=[0,0,1,2,3,3,3,3] as const;
export function methodGround(g:Game,team:number,d:MethodDef):boolean{
 let need:number=GROUND[Math.min(d.eraHint,GROUND.length-1)];if(need<=0)return true;const map=ms(g)?.teams[String(team)];if(!map)return false;
 for(const[id,m]of Object.entries(map))if(id!==d.id&&stageWorks(m.stage)&&(methodDef(id)?.eraHint??0)>=d.eraHint-1&&--need<=0)return true;
 return false;
}

export function pushProvenance(m:MethodState,p:KnowledgeProvenance){
 const same=m.provenance.findIndex(x=>x.kind===p.kind&&x.sourceTeam===p.sourceTeam);if(same>=0)m.provenance.splice(same,1);
 m.provenance.push(p);if(m.provenance.length>METHOD_RULES.maxProvenance)m.provenance.splice(0,m.provenance.length-METHOD_RULES.maxProvenance);
}
/**
 * Cross-society transfer modifiers (hook point for a later languages system, diplomacy or embargo).
 * Each returns a factor applied to insight that comes from another society (prov.sourceTeam !== team): watching,
 * lessons, records and examples. Factors multiply; the product is clamped to 0..2. A factor of 0 blocks the transfer.
 * No modifier registered = factor 1, so behaviour is unchanged until something registers.
 */
export type MethodTransferContext={fromTeam:number;toTeam:number;methodId:string;channel:MethodChannel};
export type MethodTransferModifier=(g:Game,ctx:MethodTransferContext)=>number;
export {registerMethodTransferModifier,unregisterMethodTransferModifier};
export function methodTransferFactor(g:Game,ctx:MethodTransferContext):number{
 let f=1;for(const fn of transferModifiers.values()){const v=fn(g,ctx);if(Number.isFinite(v))f*=Math.max(0,v);}
 return Math.max(0,Math.min(2,f));
}
/**
 * The only way insight rises. Each channel can lift insight up to its own ceiling (watching never past 0.4).
 * Returns the gain actually applied. Working or refined methods take no insight. Never creates a holder.
 */
export function grantMethodInsight(g:Game,team:number,id:string,amount:number,channel:MethodChannel,prov?:Omit<KnowledgeProvenance,'kind'>):number{
 if(!methodsOn(g)||!(amount>0))return 0;const m=ensureMethodRecord(g,team,id);if(!m||stageWorks(m.stage))return 0;
 const from=prov?.sourceTeam;if(from!==undefined&&from!==team){amount*=methodTransferFactor(g,{fromTeam:from,toTeam:team,methodId:id,channel});if(!(amount>0))return 0;}
 if(channel==='practice'&&serviceOn(g,team,'lendBooks'))amount*=1.25; // anyone may read what others found out
 const cap=METHOD_CHANNELS[channel],before=m.insight;if(before>=cap)return 0;
 m.insight=Math.min(cap,before+amount);m.ceiling=Math.max(m.ceiling,cap);
 if(m.stage==='unknown')m.stage='rumour';
 if(channel==='watching'&&(m.stage==='rumour'))m.stage='seen';
 if(m.insight>=1-1e-9){m.insight=1;m.stage='trial';}
 if(prov)pushProvenance(m,{kind:CHANNEL_KIND[channel],at:g.state.time,...prov});
 return m.insight-before;
}
/** Captive, adopted or hired person becomes a holder. Sets working only when the method's needs (site) exist. */
export function addMethodHolder(g:Game,team:number,id:string,unitId:number,channel:'captive'|'inherited'|'lesson'|'practice',summary:string){
 const m=ensureMethodRecord(g,team,id);if(!m)return false;
 if(!m.holders.includes(unitId)){if(m.holders.length>=METHOD_RULES.maxHolders)return false;m.holders.push(unitId);}
 m.lastPractisedAt=g.state.time;m.orphanedAt=undefined;
 if(!stageWorks(m.stage)){const d=methodDef(id)!,site=d.needs.site;
  if(!site||g.state.buildings.some(b=>b.team===team&&b.type===site&&b.hp>0&&g.finished(b))){m.stage='working';m.workingAt=g.state.time;m.insight=1;m.ceiling=1;}
  else{m.insight=Math.max(m.insight,.99);m.ceiling=1;if(m.stage==='unknown'||m.stage==='rumour'||m.stage==='seen')m.stage='trial';}
 }
 pushProvenance(m,{kind:CHANNEL_KIND[channel],at:g.state.time,summary,sourcePersonId:unitId,method:id});
 return true;
}

/** Adult working members of a society who can practise a craft. */
export function methodPeople(g:Game,team:number):Unit[]{
 return g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!u.prisoner&&u.enslavedFrom===undefined&&!isDependent(g,u));
}
/** A person's mastery in a skill (0..~1.2). With the skill model off, a flat fallback so trials stay possible. */
export function personMastery(g:Game,u:Unit,skill:SkillId){
 if(!skillsEnabled(g))return METHOD_CORE_RULES.fallbackMastery;const r=unitRecord(u);return r?entryMastery(r,skill):0;
}
export function bestPractitioner(g:Game,team:number,skill:SkillId):{u:Unit;m:number}|undefined{
 let best:{u:Unit;m:number}|undefined;for(const u of methodPeople(g,team)){const m=personMastery(g,u,skill);if(!best||m>best.m||m===best.m&&u.id<best.u.id)best={u,m};}return best;
}
