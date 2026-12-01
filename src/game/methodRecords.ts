import {appendMethodRecordAcquisition,markMethodRecordReturned,validMethodRecordAcquisitions,type MethodRecordAcquisition} from './methodRecordAcquisition';
import {notifySocietyEvent} from './extensions';
import type {CommunityHandover} from './communityHandoverTypes';
import {hasTaskCommitment} from './workCommitments';
import {isDependent} from './settlement';
import type {Game} from './sim';
import type {GameState,Unit} from './types';
import type {ProductionProject} from './production';
import {METHOD_RECORD_RULES as R,METHOD_RECORD_METHODS,isMethodRecipe,type MethodRecipe} from './methodRecordRules';
import {cargoCacheHolder,sameCargoCache,reachedCargoCache,clearCargoApproach,type FarmToolHolder} from './farmToolCargo';
import {supplyDrops,supplyApproach,supplyReached} from './campAnchor';
export type MethodSource={recipe:MethodRecipe;makerId:number;makerName:string;team:number;teamName:string;successfulBatches:number;demonstratedAt:number};
export type MethodRecordWork={kind:'author';source:MethodSource}|{kind:'study'|'replicate';recordId:number;learnerId:number};
export type MethodRecord={id:number;source:MethodSource;authoredAt:number;authorProjectId:number;team:number;holder:FarmToolHolder;deliveredAt?:number;acquisitions?:MethodRecordAcquisition[];studies:{personId:number;studiedAt:number;studyProjectId:number;replicatedAt?:number;replicationProjectId?:number}[]};
export type MethodRecordsState={version:1;records:MethodRecord[]};
export const methodRecords=(g:Game)=>g.state.methodRecords?.records||[];
const record=(g:Game,id:number)=>methodRecords(g).find(r=>r.id===id);
/** Friendly stores and living carriers retain custody. Only the actual visible
 * abandoned/hostile item may be collected; callers separately check contact. */
export function methodRecordRecoverable(g:Game,r:MethodRecord,team=0){return r.holder.kind!=='carrier'&&(r.team===team||r.holder.kind==='ground'||g.isFoe(team,r.team)||g.tribe(r.team)?.alive===false);}
const root=(g:Game)=>g.state.methodRecords??={version:1,records:[]};
export function methodRecordSource(g:Game,u:Unit,recipe:MethodRecipe=R.recipe):MethodSource|null{if(!isMethodRecipe(recipe))return null;const h=g.tribe(u.team).productionPractice?.[recipe],skill=u.productionSkills?.[recipe];if(!h||!skill||skill.successfulBatches<R.qualifiedBatches||!h.makers.includes(u.id)&&skill.lastSuccessfulAt===undefined||h.lastSuccessfulAt===undefined)return null;return{recipe,makerId:u.id,makerName:u.name||'Maker',team:u.team,teamName:g.tribe(u.team).name,successfulBatches:skill.successfulBatches,demonstratedAt:skill.lastSuccessfulAt??h.lastSuccessfulAt};}
export function methodRecordSources(g:Game,u:Unit):MethodSource[]{return(Object.keys(METHOD_RECORD_METHODS)as MethodRecipe[]).flatMap(recipe=>{const source=methodRecordSource(g,u,recipe);return source?[source]:[];});}
const cargoFree=(g:Game,u:Unit)=>u.team===0&&u.hp>0&&u.type==='worker'&&!u.prisoner&&!u.militia&&!isDependent(g,u)&&!u.emergency&&!u.recalled&&!u.jobLock&&!u.boat&&!u.expedition&&!u.visit&&!u.trade&&!u.envoy&&!u.foundingJourney&&!u.tributeJourney&&!u.buildOrder&&u.drill==null&&!u.resting&&!u.shelterId&&u.carry===0&&!Object.values(u.itemCargo||{}).some(n=>(n||0)>0)&&!hasTaskCommitment(u)&&['idle','hold','gather'].includes(u.order);
const held=(g:Game,u:Unit)=>methodRecords(g).find(r=>r.holder.kind==='carrier'&&r.holder.unitId===u.id);
function take(r:MethodRecord,u:Unit){r.team=u.team;r.holder={kind:'carrier',unitId:u.id,x:u.x,z:u.z};u.methodRecordCargoId=r.id;}
function followCarrierOwnership(g:Game,r:MethodRecord,u:Unit){if(r.team!==u.team)appendMethodRecordAcquisition(r,{kind:u.prisoner||g.isFoe(u.team,r.team)?'captured':'inherited',fromTeam:r.team,toTeam:u.team,at:g.state.time});r.team=u.team;}
/** Pure admission; an asset is never inferred from a commodity count. */
export function methodRecordWorkIssue(g:Game,recipe:string,u:Unit|undefined,w:MethodRecordWork|undefined){
 if(!w)return recipe==='authorCordageRecord'||recipe==='studyCordageRecord'?'Use Knowledge to choose the actual maker or physical record':null;
 if(!u||u.hp<=0||u.prisoner||u.methodRecordCargoId!==undefined)return 'Need a free adult who carries no method record';
 if(w.kind==='author'){if(recipe!=='authorCordageRecord'||!isMethodRecipe(w.source?.recipe))return 'Choose a supported demonstrated method';const source=methodRecordSource(g,u,w.source.recipe);if(!source||JSON.stringify(w.source)!==JSON.stringify(source))return 'Only the actual qualified maker can record this exact demonstrated method';if(methodRecords(g).length+(g.state.production?.projects.filter(p=>p.methodRecordWork?.kind==='author'&&p.methodRecordAssetId===undefined&&!['complete','lost'].includes(p.phase)).length||0)>=R.maximumRecords)return 'Method record capacity is full';return null;}
 const r=record(g,w.recordId);if(!r||w.learnerId!==u.id||r.team!==u.team||r.holder.kind!=='cache'||!r.deliveredAt&&r.deliveredAt!==0||!supplyDrops(g,u.team).some(d=>sameCargoCache(r.holder as Extract<FarmToolHolder,{kind:'cache'}>,d)))return 'Bring the actual record home to its reachable owned cache first';
 if(g.state.production?.projects.some(p=>p.methodRecordWork?.kind==='study'&&p.methodRecordWork.recordId===r.id&&!['lost','complete'].includes(p.phase)))return 'The same physical record is already committed to paid study';
 const study=r.studies.find(s=>s.personId===u.id);
 if(w.kind==='study'&&(u.id===r.source.makerId||(u.productionSkills?.[r.source.recipe]?.successfulBatches||0)>0))return 'Choose a learner who has not already demonstrated this exact method';
 if(w.kind==='study'&&(!reachedCargoCache(g,u,u.team)||!sameCargoCache(r.holder as Extract<FarmToolHolder,{kind:'cache'}>,reachedCargoCache(g,u,u.team)!)))return 'Walk the learner to the same actual record cache';
 if(w.kind==='study')return recipe!=='studyCordageRecord'?'Wrong study project':study?'This resident already studied the record':r.studies.length>=R.maximumStudies?'This record has reached its bounded study history':null;
 return recipe!==r.source.recipe?'Replicate the exact recorded method':!study?'Study the physically delivered record first':study.replicatedAt!==undefined?'This resident already demonstrated the method':null;
}
/** Called only after production admission/payment succeeds. Study carries the SAME record. */
export function startMethodRecordWork(g:Game,p:ProductionProject,u:Unit,w:MethodRecordWork){root(g);p.methodRecordWork=structuredClone(w);if(w.kind==='study'){const r=record(g,w.recordId)!;markMethodRecordReturned(r,u.team,g.state.time);take(r,u);p.methodRecordAssetId=r.id;}}
/** A fired record becomes an actual asset only after all paid hands-on work. */
export function materializeMethodRecord(g:Game,p:ProductionProject,u:Unit){if(p.methodRecordWork?.kind!=='author'||p.methodRecordAssetId!==undefined)return;const r:MethodRecord={id:g.id(),source:structuredClone(p.methodRecordWork.source),authoredAt:g.state.time,authorProjectId:p.id,team:p.team,holder:{kind:'carrier',unitId:u.id,x:u.x,z:u.z},studies:[]};root(g).records.push(r);take(r,u);p.methodRecordAssetId=r.id;}
export function methodRecordDeliveryIssue(g:Game,p:ProductionProject,u:Unit){if(p.methodRecordWork&&p.methodRecordWork.kind!=='author'&&p.methodRecordWork.learnerId!==u.id)return 'The original reader must perform and return this paid study or replication';if(p.methodRecordWork?.kind==='replicate'||!p.methodRecordWork)return null;const r=p.methodRecordAssetId===undefined?undefined:record(g,p.methodRecordAssetId);return !r||r.holder.kind!=='carrier'||r.holder.unitId!==u.id||u.methodRecordCargoId!==r.id?'Recover the same physical method record before completing this paid return':null;}
export function finishMethodRecordWork(g:Game,p:ProductionProject,u:Unit,successfulReplication:boolean){const w=p.methodRecordWork;if(!w)return;const r=w.kind==='author'?record(g,p.methodRecordAssetId!):record(g,w.recordId);if(!r)return;
 if(w.kind!=='replicate'){const drop=reachedCargoCache(g,u,p.team);if(!drop)throw Error('Method record delivery must reach an actual cache');followCarrierOwnership(g,r,u);r.holder=cargoCacheHolder(drop,p.team);r.deliveredAt??=g.state.time;markMethodRecordReturned(r,u.team,g.state.time);delete u.methodRecordCargoId;}
 if(w.kind==='study'&&!r.studies.some(s=>s.personId===w.learnerId)){r.studies.push({personId:w.learnerId,studiedAt:g.state.time,studyProjectId:p.id});notifySocietyEvent(g,{kind:'record',team:p.team,other:r.source.team,unitId:w.learnerId});}
 if(w.kind==='replicate'){if(!successfulReplication)return;const s=r.studies.find(s=>s.personId===w.learnerId);if(!s||s.replicatedAt!==undefined)return;s.replicatedAt=g.state.time;s.replicationProjectId=p.id;const learner=g.state.units.find(v=>v.id===w.learnerId&&v.team===p.team&&v.hp>0&&!v.prisoner);if(learner){learner.productionSkills??={};const skill=learner.productionSkills[r.source.recipe]??={successfulBatches:0,taughtBatches:0,observedSeconds:0};skill.taughtBatches++;}}
}
export function pickupMethodRecord(g:Game,u:Unit,id:number){
 const r=record(g,id);if(!r||!cargoFree(g,u)||!methodRecordRecoverable(g,r,u.team)||u.methodRecordCargoId!==undefined||held(g,u)||u.productionProjectId!==undefined)return false;
 const foreign=r.team!==u.team;if(foreign&&!g.visibleAt(r.holder.x,r.holder.z))return false;
 if(r.holder.kind==='cache'){
  const holder=r.holder,drop=supplyDrops(g,r.team).find(d=>sameCargoCache(holder,d)),point=drop&&supplyApproach(g,u,drop);
  if(!drop||!point||!supplyReached(g,u,drop,point))return false;
 }else if(!clearCargoApproach(g,u,r.holder))return false;
 if(foreign)appendMethodRecordAcquisition(r,{kind:g.isFoe(u.team,r.team)?'captured':'recovered',fromTeam:r.team,toTeam:u.team,at:g.state.time,by:u.id});
 take(r,u);return true;
}
export function depositMethodRecord(g:Game,u:Unit){const r=held(g,u),drop=reachedCargoCache(g,u,u.team);if(!r||!drop||u.productionProjectId!==undefined)return false;followCarrierOwnership(g,r,u);r.holder=cargoCacheHolder(drop,u.team);r.deliveredAt??=g.state.time;markMethodRecordReturned(r,u.team,g.state.time);delete u.methodRecordCargoId;return true;}
/** Same carrier/cache/ground reconciliation as worn tool cargo; no goods are minted. */
export function reconcileMethodRecords(g:Game){const records=g.state.methodRecords?.records;if(!records?.length)return;const caches=new Map<number,ReturnType<typeof supplyDrops>>();const drops=(team:number)=>{let list=caches.get(team);if(!list){list=supplyDrops(g,team);caches.set(team,list);}return list;};for(const r of records){if(r.holder.kind==='carrier'){const h=r.holder,u=g.state.units.find(u=>u.id===h.unitId);if(u&&u.hp>0){h.x=u.x;h.z=u.z;followCarrierOwnership(g,r,u);}else{r.holder={kind:'ground',x:u?.x??h.x,z:u?.z??h.z};if(u?.methodRecordCargoId===r.id)delete u.methodRecordCargoId;}}else if(r.holder.kind==='cache'){const h=r.holder;if(!drops(h.team).some(d=>sameCargoCache(h,d)))r.holder={kind:'ground',x:h.x,z:h.z};}}}
export function validMethodRecords(s:GameState){const root=s.methodRecords,projects=s.production?.projects||[];if(!root)return s.units.every(u=>u.methodRecordCargoId===undefined)&&projects.every(p=>p.methodRecordWork===undefined&&p.methodRecordAssetId===undefined);
 if(root.version!==1||!Array.isArray(root.records)||root.records.length>R.maximumRecords)return false;const occupied=new Set([...s.units,...s.buildings,...s.trees,...s.stones,...s.forage,...s.fish,...s.copper,...s.iron,...s.wildlife,...(s.livestock||[]),...(s.boats||[]),...(s.production?.projects||[]),...(s.haulageProjects||[]),...(s.armor?.assets||[]),...(s.farmToolCargo?.tools||[]),...(s.clay?.deposits||[]),...(s.fibre?.patches||[]),...(s.droppedCargo?.parcels||[]),...(s.droppedWeaponCargo||[]),...(s.naval?.projects||[]),...(s.naval?.commissions||[]),...(s.commanders?.roster||[]),...(s.looseDraftCarts||[]).map(p=>p.cart),...s.units.flatMap(u=>[...(u.cartIdentity?[u.cartIdentity]:[]),...(u.draftCart?[u.draftCart]:[])])].map(e=>e.id));const ids=new Set<number>(),holders=new Set<number>(),id=(n:unknown)=>Number.isSafeInteger(n)&&Number(n)>0&&Number(n)<s.nextId,time=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=s.time,team=(n:unknown)=>Number.isSafeInteger(n)&&s.tribes.some(t=>t.id===n),source=(v:MethodSource)=>!!v&&isMethodRecipe(v.recipe)&&id(v.makerId)&&team(v.team)&&typeof v.makerName==='string'&&v.makerName.length>0&&v.makerName.length<=200&&typeof v.teamName==='string'&&v.teamName.length>0&&v.teamName.length<=200&&Number.isSafeInteger(v.successfulBatches)&&v.successfulBatches>=R.qualifiedBatches&&time(v.demonstratedAt);
 for(const r of root.records){if(!id(r.id)||ids.has(r.id)||occupied.has(r.id)||!source(r.source)||!time(r.authoredAt)||r.authoredAt<r.source.demonstratedAt||!id(r.authorProjectId)||!team(r.team)||r.deliveredAt!==undefined&&(!time(r.deliveredAt)||r.deliveredAt<r.authoredAt)||!Array.isArray(r.studies)||r.studies.length>R.maximumStudies||!validMethodRecordAcquisitions(s,r))return false;ids.add(r.id);const h=r.holder;if(!h||!Number.isFinite(h.x)||!Number.isFinite(h.z)||Math.abs(h.x)>(s.worldOptions?.size??1040)/2||Math.abs(h.z)>(s.worldOptions?.size??1040)/2)return false;if(h.kind==='carrier'){if(holders.has(h.unitId)||!s.units.some(u=>u.id===h.unitId&&u.team===r.team&&u.methodRecordCargoId===r.id))return false;holders.add(h.unitId);}else if(h.kind==='cache'){if(h.team!==r.team||!team(h.team)||h.buildingId!==undefined&&!s.buildings.some(b=>b.id===h.buildingId&&b.team===h.team&&b.hp>0&&b.build>=1))return false;}else if(h.kind!=='ground')return false;const studied=new Set<number>();for(const q of r.studies){if(!id(q.personId)||studied.has(q.personId)||r.deliveredAt===undefined||!time(q.studiedAt)||q.studiedAt<r.deliveredAt||!id(q.studyProjectId)||q.replicatedAt!==undefined&&(!time(q.replicatedAt)||q.replicatedAt<q.studiedAt||!id(q.replicationProjectId))||q.replicationProjectId!==undefined&&q.replicatedAt===undefined)return false;studied.add(q.personId);}}
 for(const p of projects){const w=p.methodRecordWork;if(!w){if(p.methodRecordAssetId!==undefined||p.recipe==='authorCordageRecord'||p.recipe==='studyCordageRecord')return false;continue;}if(w.kind==='author'){if(p.recipe!=='authorCordageRecord'||!source(w.source))return false;}else if(!['study','replicate'].includes(w.kind)||!id(w.learnerId)||!root.records.some(r=>r.id===w.recordId)||p.recipe!==(w.kind==='study'?'studyCordageRecord':root.records.find(r=>r.id===w.recordId)?.source.recipe))return false;if(p.methodRecordAssetId!==undefined&&!root.records.some(r=>r.id===p.methodRecordAssetId))return false;}
 return s.units.every(u=>u.methodRecordCargoId===undefined||root.records.some(r=>r.id===u.methodRecordCargoId&&r.holder.kind==='carrier'&&r.holder.unitId===u.id));}

/** Partial community splits cannot separate a paid record from its retained reader/site.
 * Whole handovers retain the same physical asset/project and original provenance. */
export function methodRecordLocalHandoverIssue(s:GameState,fromTeam:number,siteIds:Set<number>,personIds:Set<number>){
 for(const p of s.production?.projects||[]){const w=p.methodRecordWork;if(!w||['complete','lost'].includes(p.phase))continue;const r=s.methodRecords?.records.find(r=>r.id===(w.kind==='author'?p.methodRecordAssetId:w.recordId));if(p.team!==fromTeam&&r?.team!==fromTeam)continue;const h=r?.holder;if(siteIds.has(p.workplace)||p.actorId!==null&&personIds.has(p.actorId)||w.kind!=='author'&&personIds.has(w.learnerId)||h?.kind==='carrier'&&personIds.has(h.unitId)||h?.kind==='cache'&&h.buildingId!==undefined&&siteIds.has(h.buildingId))return 'Finish or retain the paid method-record work with its whole community before splitting its reader, carrier or workplace';
 }
 return null;
}
export function settleMethodRecordHandover(s:GameState,handover:CommunityHandover){
 const people=new Set(handover.residentIds),sites=new Set(handover.siteIds);
 for(const r of s.methodRecords?.records||[]){if(r.team!==handover.fromTeam)continue;const h=r.holder,move=h.kind==='carrier'?people.has(h.unitId):h.kind==='cache'?h.buildingId!==undefined?sites.has(h.buildingId):handover.scope==='society':handover.scope==='society';if(!move)continue;appendMethodRecordAcquisition(r,{kind:'inherited',fromTeam:r.team,toTeam:handover.toTeam,at:handover.timeSeconds,handoverId:handover.id});r.team=handover.toTeam;if(h.kind==='cache')h.team=handover.toTeam;}
}

/** An unpaid walking claim remains with its current actor/owner until canceled or picked up. */
export function methodRecordPickupHandoverIssue(s:GameState,personIds:Set<number>){return s.units.some(u=>personIds.has(u.id)&&(u as Unit&{methodRecordPickupId?:number}).methodRecordPickupId!==undefined)?'Finish or cancel the physical method-record pickup before transferring its carrier':null;}

/** Pure exact-actor admission for retained personal learning, never a generic replacement. */
export function methodRecordResumeActor(g:Game,p:ProductionProject,requested?:number){
 const w=p.methodRecordWork;if(!w)return{unitId:requested,issue:null};
 let unitId:number|undefined;if(w.kind!=='author')unitId=w.learnerId;else if(p.methodRecordAssetId===undefined)unitId=w.source.makerId;else{const r=methodRecords(g).find(r=>r.id===p.methodRecordAssetId);if(r?.holder.kind==='carrier')unitId=r.holder.unitId;}
 if(unitId===undefined||requested!==undefined&&requested!==unitId)return{unitId,issue:'Resume with the actual retained reader, maker or physical record carrier'};
 if(w.kind==='study'){const r=methodRecords(g).find(r=>r.id===w.recordId);if(!r||r.holder.kind!=='carrier'||r.holder.unitId!==unitId||g.state.units.find(u=>u.id===unitId)?.methodRecordCargoId!==r.id)return{unitId,issue:'Recover the same physical study record with its original reader first'};}
 return{unitId,issue:null};
}
