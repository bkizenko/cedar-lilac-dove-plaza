import type {Game} from './sim';
import type {Building,GameState,Unit} from './types';
import {closestHall,SCOPE_RADIUS} from './realm/hallGeometry';
import {innateAptitude,masteryOf,skillGenome} from './skills';

export type EquipmentCraftKind='farmTool'|'cart';
export type EquipmentPractice=Partial<Record<EquipmentCraftKind,number>>;
/** Immutable craft-time evidence. Maker and original hall need not survive. */
export type EquipmentQuality={version:1;kind:EquipmentCraftKind;makerId:number;workplaceId:number;team:number;hallId?:number;craftedAt:number;personal:number;local:number};
/** Fraction of paid physical work by current actor and at current site. A
 * transferred nearly-finished project cannot generate expert provenance. */
export type EquipmentCraftProof={makerId:number;siteId:number;personal:number;local:number};
export const EQUIPMENT_CRAFT_RULES={minimumPrior:2,masteryCompletions:8,maximumCompletions:1e6,requiredWorkFraction:.5,farmEffectBonus:.15,farmWearBonus:.25,cartCapacityBonus:.15} as const;
const R=EQUIPMENT_CRAFT_RULES;
const clamp=(n:number)=>Number.isFinite(n)?Math.max(0,Math.min(1,n)):0;
const practiceLevel=(n:number)=>n<R.minimumPrior?0:clamp(n/R.masteryCompletions);
function workHall(g:Game,site:Building){const h=closestHall(g.state.buildings.filter(b=>b.team===site.team&&b.hp>0&&b.type==='townhall'&&g.finished(b)),site);return h&&Math.hypot(h.x-site.x,h.z-site.z)<=SCOPE_RADIUS?h:undefined;}
function hallMastery(g:Game,h:Building,kind:EquipmentCraftKind){
 const mastery=practiceLevel(h.equipmentPractice?.[kind]??0);
 // Completed generic toolmaking is relevant to farm-tool makers but does
 // not establish expertise at wheeled carts without making real carts.
 const p=kind==='farmTool'?h.localPractice?.toolmaking:undefined;
 const related=p&&p.batches>=R.minimumPrior&&p.xp>0?.5*masteryOf('toolmaking',p.xp,innateAptitude(skillGenome(g.state.seed,h.id),'toolmaking')):0;
 return Math.max(mastery,clamp(related));
}
export function equipmentCraftMastery(g:Game,team:number,kind:EquipmentCraftKind){return g.state.buildings.reduce((best,b)=>b.team===team&&b.hp>0&&b.type==='townhall'&&g.finished(b)?Math.max(best,hallMastery(g,b,kind)):best,0);}
export function advanceEquipmentCraftProof(job:{duration:number;craftProof?:EquipmentCraftProof},u:Unit,site:Building,work:number){
 if(!(work>0)||!(job.duration>0))return;
 const p=job.craftProof,d=clamp(work/job.duration);
 job.craftProof={makerId:u.id,siteId:site.id,personal:clamp((p?.makerId===u.id?p.personal:0)+d),local:clamp((p?.siteId===site.id?p.local:0)+d)};
}
function personalProof(u:Unit,p:EquipmentCraftProof|undefined){return p?.makerId===u.id&&p.personal+1e-8>=R.requiredWorkFraction;}
function localProof(site:Building,p:EquipmentCraftProof|undefined){return p?.siteId===site.id&&p.local+1e-8>=R.requiredWorkFraction;}
/** Take a snapshot before recording the current completed piece. Only proven
 * prior completions matter; unfinished practice seconds and aptitude alone
 * never confer item quality. */
export function qualityForEquipment(g:Game,u:Unit,site:Building,kind:EquipmentCraftKind,p?:EquipmentCraftProof):EquipmentQuality|undefined{
 const hall=workHall(g,site);
 const legacy=kind==='farmTool'?u.craftingPractice?.toolmaking?.completedTools??0:0;
 const personal=personalProof(u,p)?practiceLevel(Math.max(legacy,u.equipmentPractice?.[kind]??0)):0;
 const local=hall&&localProof(site,p)?hallMastery(g,hall,kind):0;
 if(!(personal>0||local>0))return;
 return {version:1,kind,makerId:u.id,workplaceId:site.id,team:u.team,...(hall?{hallId:hall.id}:{}),craftedAt:g.state.time,personal,local};
}
export function recordEquipmentCompletion(g:Game,u:Unit,site:Building,kind:EquipmentCraftKind,p?:EquipmentCraftProof){
 if(personalProof(u,p)){const practice=u.equipmentPractice??={};practice[kind]=Math.min(R.maximumCompletions,(practice[kind]??0)+1);}
 const hall=localProof(site,p)?workHall(g,site):undefined;
 if(hall){const practice=hall.equipmentPractice??={};practice[kind]=Math.min(R.maximumCompletions,(practice[kind]??0)+1);}
}
export function equipmentQualityScore(q?:EquipmentQuality){return q?.version===1?clamp(.6*clamp(q.personal)+.4*clamp(q.local)):0;}
export function equipmentQualityMultiplier(q:EquipmentQuality|undefined,bonus:number){return 1+bonus*equipmentQualityScore(q);}
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const bounded=(v:unknown,max:number)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=max;
const id=(v:unknown,s?:GameState)=>Number.isSafeInteger(v)&&Number(v)>0&&(!s||Number(v)<s.nextId);
export function validEquipmentQuality(v:unknown,kind:EquipmentCraftKind,s?:GameState){if(v===undefined)return true;
 return object(v)&&Object.keys(v).every(k=>['version','kind','makerId','workplaceId','team','hallId','craftedAt','personal','local'].includes(k))&&v.version===1&&v.kind===kind&&id(v.makerId,s)&&id(v.workplaceId,s)&&(v.hallId===undefined||id(v.hallId,s))&&Number.isSafeInteger(v.team)&&Number(v.team)>=0&&(!s||s.tribes.some(t=>t.id===v.team))&&bounded(v.craftedAt,s?.time??1e12)&&bounded(v.personal,1)&&bounded(v.local,1)&&(Number(v.personal)>0||Number(v.local)>0)&&(Number(v.local)===0||id(v.hallId,s));}
export function validEquipmentCraftProof(v:unknown,progress?:number,duration?:number){const max=progress!==undefined&&duration!==undefined&&duration>0?Math.min(1,progress/duration+1e-8):1;return v===undefined||object(v)&&Object.keys(v).every(k=>['makerId','siteId','personal','local'].includes(k))&&id(v.makerId)&&id(v.siteId)&&bounded(v.personal,max)&&bounded(v.local,max);}
function validPractice(v:unknown){return v===undefined||object(v)&&Object.keys(v).every(k=>['cart','farmTool'].includes(k)&&Number.isSafeInteger(v[k])&&Number(v[k])>0&&Number(v[k])<=R.maximumCompletions);}
export function validEquipmentCraftState(s:GameState){return s.units.every(u=>validPractice(u.equipmentPractice)&&validEquipmentQuality(u.farmToolQuality,'farmTool',s)&&(!u.farmToolQuality||!!u.farmTool))&&s.buildings.every(b=>validPractice(b.equipmentPractice)&&(b.equipmentPractice===undefined||b.type==='townhall'));}
