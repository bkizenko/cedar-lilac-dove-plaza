/**
 * F2 foundations and bearing (claude/DESIGN-forces-layer.md section 3.2): the game-reading glue over slopeTiers.applyBearing.
 * Everything here returns at once without state.forces, so default games and old saves never reach the bearing rule.
 *  - withBearing: layers the bearing table over Game.siteAssessment (placement card, ghost and charged bill all read it).
 *  - footing choice: an unsaved per-game placement switch; on = build without the required footing (FD6), the building settles.
 *  - settling: a tick hook adds the extra condition wear of a settling building (section 3.4 Strained: wear x2).
 *  - retrofit: a paid repair job (existing repair flow: a builder collects the goods and works on site) that lays the skipped footing.
 */
import type {Game} from '../sim';
import type {Building,BldType,Cost} from '../types';
import {BUILD_TIME} from '../constants';
import {plotArea} from '../plots';
import {applyBearing,floodSite,retrofitBill,settling,settleCause,BEARING_RULES,type SiteAssessment,type SiteRecord} from '../slopeTiers';
import {provinceAt} from '../ecologicalProvinces';
import {siteGroundAt,classifyBearing,effectiveBearing,groundSaturated} from './ground';
import {bridgeTechniqueLock} from '../bridgeSpans';
import {BUILDING_MAINTENANCE,repairQuote,assignBuildingRepair} from '../buildingMaintenance';
import {applySpan} from './buildings';
import {supplyDrops} from '../campAnchor';
import type {Bearing} from './rules';
export {settling,settleCause};

const forcesOn=(g:Pick<Game,'state'>)=>g.state.forces!==undefined;
const skipChoice=new WeakMap<object,boolean>();
/** Placement switch (unsaved, like the size-tier picker): true = place the next buildings without the footing the ground calls for. */
export function setFootingSkip(g:Game,on:boolean){if(on)skipChoice.set(g,true);else skipChoice.delete(g);}
export const footingSkip=(g:Game)=>skipChoice.get(g)===true;

/** Bearing under a whole footprint: wetland or a flood-prone bank is wet (the same test the pile-dwelling rule uses), else the geology. */
export function footprintBearing(g:Pick<Game,'world'|'height'|'waterAt'>&Partial<Pick<Game,'state'>>,x:number,z:number,w:number,d:number):Bearing{
 const eco=g.world.ecology,wetland=!!eco&&provinceAt(eco,x,z).kind==='wetland';
 const wet=wetland||floodSite((px,pz)=>g.height(px,pz),(px,pz)=>g.waterAt(px,pz),x,z,w,d);
 const c=classifyBearing(siteGroundAt(g,x,z),wet);
 return g.state?effectiveBearing(g as Pick<Game,'state'>,c):c; // F5: saturated ground bears one class worse
}
/** A deep-foundation method works: driving piles for trestle bents (build.pileBent with methods, B2's trestle gate without). */
export const deepFoundationReady=(g:Game,team:number)=>bridgeTechniqueLock(g,team,'trestle')===null;
/** Layer the bearing rule over a slope assessment. Identity without state.forces. */
export function withBearing(g:Game,a:SiteAssessment,type:BldType|string,x:number,z:number,w:number,d:number,team=0):SiteAssessment{
 if(!forcesOn(g))return a;
 const bt=BUILD_TIME[type as keyof typeof BUILD_TIME]||16;
 const out=applyBearing(a,w,d,{bearing:footprintBearing(g,x,z,w,d),deep:deepFoundationReady(g,team),skip:footingSkip(g),baseWork:bt*plotArea({type:type as never,w,d})});
 return applySpan(g,out,String(type),w,d,team); // F3 roof span: interior posts when Strained, refused below the Failing line
}
/** Stress read for hover, overlay and F3's margin: Strained with one cause while a skipped footing lets the building settle. */
export function foundationStress(b:Pick<Building,'site'>,saturated=false):{state:'strained';cause:string;saturated?:true}|null{
 const r=b.site?.bearing;if(!r||r.laid)return null;
 // F5: a settling building on soft or wet ground in a saturated spell sinks faster (F3 reads this as a lower margin).
 if(saturated&&(r.c==='soft'||r.c==='wet'))return{state:'strained',cause:`${settleCause(r)}, ground saturated`,saturated:true};
 return{state:'strained',cause:settleCause(r)};
}
/** Condition wear multiplier from the foundation (1 = normal). */
export const foundationWearMultiplier=(b:Pick<Building,'site'>)=>settling(b.site)?BEARING_RULES.settleWear:1;

/** Tick hook: closes a retrofit once its repair job is gone (completed). Settling wear (x settleWear) is applied by buildingMaintenance. */
export function forcesFoundationsTick(g:Game,dt:number){
 if(!forcesOn(g)||!(dt>0))return;
 // F3: the settling wear itself now lives in buildingMaintenance (foundationWearMultiplier / Building.stress); this only closes retrofits.
 for(const b of g.state.buildings){
  const r=b.site?.bearing;if(!r?.retro)continue;
  if(!b.repair&&!g.state.retainedBuildingRepairs?.some(c=>c.buildingId===b.id)){r.laid=true;delete r.retro;}
 }
}

export type RetrofitQuote={materials:Cost;work:number;hpBudget:number;conditionBudget:number;duration:number};
/** Retrofit quote: the skipped footing at the premium, plus whatever ordinary repair the building needs (settling damage is made good). */
export function retrofitQuote(b:Building):RetrofitQuote|null{
 const r=b.site?.bearing;if(!r||r.laid||r.retro)return null;
 const f=retrofitBill(r.need,b.w,b.d),rq=repairQuote(b),materials:Cost={};
 const wood=f.wood+(rq?.materials.wood||0),stone=f.stone+(rq?.materials.stone||0);if(wood)materials.wood=wood;if(stone)materials.stone=stone;
 const duration=Math.max(BUILDING_MAINTENANCE.minimumWorkSeconds,f.work+(rq?.duration||0));
 return{materials,work:f.work,hpBudget:rq?.hpBudget??0,conditionBudget:rq?.conditionBudget??0,duration};
}
export function retrofitIssue(g:Game,id:number):string|null{
 if(!forcesOn(g))return 'Foundations are not part of this world';
 const b=g.state.buildings.find(b=>b.id===id);
 if(!b||!g.finished(b)||b.hp<=0)return 'Finish a standing building first';
 const r=b.site?.bearing;if(!r)return 'This building needs no footing';if(r.laid)return 'The footing is already laid';if(r.retro)return 'The footing retrofit is already under way';
 if(b.renovation||b.expansion||b.repair||g.state.retainedBuildingRepairs?.some(c=>c.buildingId===b.id))return 'Finish the existing building work first';
 const q=retrofitQuote(b)!;
 for(const [k,n] of Object.entries(q.materials))if((g.tribe(b.team)[k as 'wood'|'stone']||0)<n!)return `Need ${n} ${k} at an owned cache`;
 if(!supplyDrops(g,b.team).length)return 'Need an owned cache for the footing materials';
 return null;
}
/** Queue the retrofit as a paid repair: goods leave the stores now, a builder carries them to the site and works the labour; when the job
 *  completes the footing is laid and settling stops. */
export function queueFootingRetrofit(g:Game,id:number,actorId?:number):{accepted:boolean;reason:string}{
 const issue=retrofitIssue(g,id);if(issue)return{accepted:false,reason:issue};
 const b=g.state.buildings.find(b=>b.id===id)!,q=retrofitQuote(b)!,site=b.site as SiteRecord;
 const cache=supplyDrops(g,b.team).slice().sort((a,c)=>Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(c.x-b.x,c.z-b.z))[0];
 g.spend(b.team,q.materials);
 if(b.maintenance){b.maintenance.materialsPaid.wood+=q.materials.wood||0;b.maintenance.materialsPaid.stone+=q.materials.stone||0;}
 const src={x:cache.x,z:cache.z,...(cache.kind==='building'?{cacheId:cache.id}:{})};
 b.repair={version:1,actorId:null,phase:'queued',progress:0,duration:q.duration,referenceMaxHp:b.maxHp,hpBudget:q.hpBudget,conditionBudget:q.conditionBudget,
  materials:{...q.materials},uncollected:{...q.materials},delivered:{},packet:{},source:src,custodyTeam:b.team,paidBy:b.team,started:g.state.time,
  parcel:{kind:'cache',...src},blockedReason:'Waiting for an available builder'};
 site.bearing!.retro=true;
 assignBuildingRepair(g,b,actorId,true);
 return{accepted:true,reason:`Footing retrofit paid; a builder must carry the goods and work on site (${Math.round(q.work)}s)`};
}
