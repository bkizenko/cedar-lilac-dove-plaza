import {localStoreCapacity,tierOf} from './buildingTraits';
import {buildingStoreReport} from './buildingStores';
import {CURD_RULES} from './curds';
import {DAIRY_RULES} from './dairy';
import {BREWING_RULES} from './brewing';
import {ARMOR_REPAIR_RULES} from './armorRepair';
import {garmentRepairRemainingWork} from './garmentRepair';
import {BUILDINGS} from './constants';
import {FOOD_NAMES} from './pantry';
import{BOAT_CLASSES}from'./boatClasses';
import{pausePracticalHelper,resumePracticalHelper}from'./practicalHelpers';
import type{Game}from'./sim';import type{Building}from'./types';
import{craftingBenches,craftingQueue}from'./crafting';import{WEAPONS,resumeWeaponWork}from'./warfare';import{FARM_TOOLS,resumeFarmToolWork}from'./farmTools';import{HAULAGE,resumeHaulageProject,resumeHaulageWork}from'./haulage';import{COPPER_STUDY_RULES,beginCopperStudy}from'./materialStudy';import{ITEM_NAMES,type ItemKind,PRODUCTION_RECIPES,productionSlots,productionWorkSeconds,productionRecovery,pauseProductionProject,resumeProduction,unloadProductionProject}from'./production';import{personName}from'./people';
export type CraftSiteJob={id:string;kind:'production'|'haulage'|'weapon'|'tool'|'copper'|'helper'|'garment-repair'|'armor-repair';projectId?:number;actorId:number|null;actor:string;label:string;progress:number;required:number;paused:boolean;phase:string;reason:string;canPause:boolean;canUnload?:boolean;progressUnit?:string;details?:string;cacheLocation?:{x:number;z:number;name:string;contents:string}};
/** Inspect existing paid records without synchronizing/initializing job ledgers. */
export function craftSiteReport(g:Game,b:Building){
 if(b.team!==0||b.hp<=0)return null;const benches=g.finished(b)?craftingBenches(b):0,slots=g.finished(b)?productionSlots(b):0;if(!benches&&!slots)return null;
 const people=g.state.units.filter(u=>u.team===b.team&&u.hp>0),benchQueue=craftingQueue(g,b),jobs:CraftSiteJob[]=[],seen=new Set<number>();
 const add=(kind:CraftSiteJob['kind'],actorId:number|null,label:string,work:{progress:number;duration:number;paused?:boolean},projectId?:number,reason?:string)=>{const u=people.find(u=>u.id===actorId),waiting=u?benchQueue.indexOf(u)>=benches:false;const paused=!!work.paused;jobs.push({id:`${kind}:${projectId??actorId}`,kind,projectId,actorId,actor:u?personName(u):'No maker assigned',label,progress:work.progress,required:work.duration,paused,phase:paused?'Paused':waiting?'Waiting for a bench':'Assigned',reason:reason||(!paused&&waiting?'All earlier crafting slots are reserved':u?.workReason)|| (paused?'Paid materials and progress are preserved':'Travel and work still required'),canPause:!paused&&!!u});};
 for(const p of g.state.haulageProjects||[]){if(p.team!==b.team||p.work.workplace!==b.id)continue;seen.add(p.id);add('haulage',p.actorId,p.work.hullOrder?`${p.work.hullOrder.mode==='service'?'Service':'Build'} ${BOAT_CLASSES[p.work.hullOrder.class].name}`:p.work.vessel?'Riverboat':HAULAGE[p.work.kind].name,p.work,p.id,p.blockedReason);}
 for(const u of people){const h=u.practicalHelper;if(h&&h.workplace===b.id){const trial=people.find(p=>p.id===h.leaderId)?.copperStudy;add('helper',u.id,'Assist copper prototype',{progress:trial?.progress||0,duration:COPPER_STUDY_RULES.workSeconds,paused:h.phase==='paused'},undefined,u.workReason);}if(u.weaponWork?.workplace===b.id)add('weapon',u.id,WEAPONS[u.weaponWork.kind].name,u.weaponWork);if(u.farmToolWork?.workplace===b.id)add('tool',u.id,`${u.farmToolWork.mode==='repair'?'Repair ':''}${FARM_TOOLS[u.farmToolWork.kind].name}`,u.farmToolWork);if(u.copperStudy?.workplace===b.id)add('copper',u.id,'Copper prototype',{...u.copperStudy,duration:COPPER_STUDY_RULES.workSeconds});if(u.haulageWork?.workplace===b.id&&(u.haulageWork.projectId===undefined||!seen.has(u.haulageWork.projectId)))add('haulage',u.id,u.haulageWork.hullOrder?`${u.haulageWork.hullOrder.mode==='service'?'Service':'Build'} ${BOAT_CLASSES[u.haulageWork.hullOrder.class].name}`:u.haulageWork.vessel?'Riverboat':HAULAGE[u.haulageWork.kind].name,u.haulageWork,u.haulageWork.projectId);}
 let occupied=0;
 for(const u of people){const w=u.armorRepair;if(!w||w.workplaceId!==b.id)continue;const paused=w.phase==='paused';if(!paused)occupied++;jobs.push({id:`armor-repair:${u.id}`,kind:'armor-repair',actorId:u.id,actor:personName(u),label:'Repair padded armor',progress:w.progress,required:ARMOR_REPAIR_RULES.workSeconds,paused,phase:paused?'Paused armor repair':w.phase==='traveling'?'Walking to tailor':'Repairing original armor',reason:u.workReason||'Original armor carried to clothing shelter',canPause:!paused,details:`Armor #${w.armorId} · ${Math.round(w.initialCondition*100)}% condition · 2 cloth + 1 cordage paid · carried armor gives no protection`});}
 for(const u of people){const w=u.garmentRepair;if(!w||w.workplaceId!==b.id)continue;const paused=w.phase==='paused';if(!paused)occupied++;
  jobs.push({id:`garment-repair:${u.id}`,kind:'garment-repair',actorId:u.id,actor:personName(u),label:`Repair ${ITEM_NAMES[w.garment.item]}`,progress:w.progress,required:w.progress+garmentRepairRemainingWork(u),paused,phase:paused?'Paused garment repair':w.phase==='traveling'?'Walking to tailor':'Repairing original garment',reason:paused?'Original garment and paid patches retained; resume to reclaim a tailor slot':u.workReason||'Owner must reach the actual tailor and repair the same garment',canPause:!paused,details:`Original ${w.sourceSlot} garment · ${Math.round(w.initialCondition*100)}% initial condition · ${Object.entries(w.paid).map(([kind,n])=>`${n} ${ITEM_NAMES[kind as ItemKind]}`).join(' · ')} · held garment gives no warmth`});
 }
 for(const p of g.state.production?.projects||[]){if(p.team!==b.team||p.workplace!==b.id||p.phase==='complete'||p.phase==='lost')continue;const r=PRODUCTION_RECIPES[p.recipe],u=people.find(u=>u.id===p.actorId),phase=p.phase==='paused'?p.resumePhase:p.phase;if(!['returning','unloading','stored'].includes(phase))occupied++;
  const brewing=p.brewing,brewStage=brewing?BREWING_RULES.stages[brewing.stage]:undefined,recovery=productionRecovery(p);
  const exposed=['curing','ready'].includes(phase)&&!!(p.charcoal||p.drying||p.dairy||p.curds||brewing);
  const brewingLabel=brewing?.stage==='malt'?'Sprouting grain in held vessel':brewing?.stage==='smallBeer'?'Fermenting small beer':'Fermenting beer';
  const progress=recovery?recovery.cleanedSeconds:p.curds?.foodReadyAt!==undefined&&phase==='working'?p.curds.washSeconds:exposed?(p.charcoal?.elapsedSeconds??brewing?.exposureSeconds??p.curds?.drainSeconds??p.dairy?.fermentSeconds??p.drying!.drySeconds):p.progress;
  const required=recovery?DAIRY_RULES.cleaningSeconds:p.curds?.foodReadyAt!==undefined&&phase==='working'?CURD_RULES.washSeconds:exposed?(brewStage?.exposureSeconds??r.exposureSeconds):(brewStage?.preparationSeconds??productionWorkSeconds(p.recipe,b));
  const anchor=p.cacheAnchor;
  const store=anchor?.kind==='building'?g.state.buildings.find(site=>site.id===anchor.id&&site.team===p.team&&g.finished(site)):undefined;
  const cacheLocation=anchor?{x:anchor.x,z:anchor.z,name:store?BUILDINGS[store.type].name:anchor.kind==='camp'?'Camp cache':'Former cache',
   contents:[...Object.entries(r.inputs).map(([kind,count])=>`${count} ${ITEM_NAMES[kind as ItemKind]}`),
    ...Object.entries(r.foodInputs).map(([kind,count])=>`${count} ${FOOD_NAMES[kind as keyof typeof FOOD_NAMES]}`),
    ...(r.grain?[`${r.grain} grain`]:[])].join(' · ')}:undefined;
  jobs.push({
   id:`production:${p.id}`,kind:'production',projectId:p.id,actorId:p.actorId,
   actor:u?personName(u):phase==='curing'?(p.charcoal?'No adult occupied while clamp chars and cools':brewing?(brewing.stage==='malt'?'No adult occupied during sprouting':'No adult occupied during brewing'):p.curds?'No adult occupied during drainage':p.dairy?'No adult occupied during fermentation':'No adult occupied during weather exposure'):phase==='ready'?'Waiting for pickup adult':'No maker assigned',
   label:recovery?(p.curds?'Clean and recover curd tools':brewing?'Clean and recover brewing vessel':'Clean and recover dairy vessel'):r.name,
   progress,required,progressUnit:!recovery&&exposed?(p.charcoal?'covered-clamp seconds':brewing?(brewing.stage==='malt'?'effective sprouting seconds':'effective fermentation seconds'):p.curds?'drainage seconds':p.dairy?'effective fermentation seconds':'dry-equivalent seconds'):'work seconds',cacheLocation,
   details:[
    p.curds?`Two real vessels · one cloth strainer · ${p.curds.temperatureCelsius.toFixed(1)}°C · ${p.curds.washSeconds.toFixed(1)} / ${CURD_RULES.washSeconds}s sanitation`:null,
    recovery?`${p.curds?'Cultured dairy food lost':brewing?'Batch contents lost; zero usable output':'Milk lost'}${brewing?'':'; zero edible output'} · ${p.curds?'two actual vessels and one cloth':'one actual vessel'} held by this project · ${recovery.waterPaid?'two litres cleaning water committed':'two litres cleaning water required'}`:null,
    brewing?`One real vessel held · ${brewing.tempCelsius.toFixed(1)}°C · ${Math.round(brewing.elapsedSeconds)}s elapsed · ${Math.round(brewing.hotSeconds)}s overheating`:null,
    p.dairy?`One real vessel held · ${p.dairy.temperatureCelsius.toFixed(1)}°C · ${Math.round(p.dairy.elapsedSeconds)}s incubation · ${Math.round(p.dairy.hotSeconds)}s overheating`:null,
    p.drying?`${Math.round(p.drying.moisture*100)}% moisture · ${Math.round(p.drying.humidity*100)}% humidity · ${p.drying.temperatureCelsius.toFixed(1)}°C · ${Math.round(p.drying.wetSeconds)} wet seconds`:null,
   ].filter(Boolean).join(' · ')||undefined,
   paused:p.phase==='paused'||p.phase==='stored',
   phase:p.phase==='stored'?'Paid inputs stored at cache':phase==='collecting'?'Collecting parked paid inputs':phase==='unloading'?'Physically unloading at cache':p.phase==='paused'?(recovery?'Dirty vessel awaiting cleanup':'Paused'):recovery&&phase==='working'?'Cleaning held vessel':phase==='working'&&p.curds?.foodReadyAt!==undefined?'Sanitizing held curd tools':phase==='working'&&brewing?(brewing.stage==='malt'?'Preparing grain for sprouting':'Preparing grain brew'):phase==='curing'?(p.charcoal?'No adult occupied while clamp chars and cools':brewing?brewingLabel:p.curds?'Draining cultured curd':p.dairy?'Fermenting in held vessel':'Drying in current weather'):phase==='ready'?'Ready for physical pickup':phase==='carrying'?'Carrying paid inputs':phase==='returning'?'Delivering finished batch':'Working',
   reason:p.blockedReason||(phase==='ready'?(u?'The pickup adult is walking to the finished batch':'Waiting for an adult to collect the finished batch'):phase==='curing'?(p.charcoal?'No adult occupied while clamp chars and cools':brewing?(brewing.stage==='malt'?'Grain sprouts while the vessel and batch slot remain held':'Fermentation continues while the vessel and batch slot remain held'):p.curds?'Loaded curd drains while the vessels and cloth remain held':p.dairy?'Fermentation and aging continue without occupying an adult':'Weather exposure continues without occupying an adult'):u?.workReason||'Waiting for the assigned maker'),
   canUnload:!!u&&['carrying','returning','unloading'].includes(phase)&&(!recovery||phase==='returning'),canPause:!['paused','stored'].includes(p.phase)&&(!!u||exposed),
  });
 }

 // Local store (buildingTraits.ts): paid inputs staged at the bench and finished goods waiting for a carrier, against the site's capacity.
 const cap=localStoreCapacity(b);let inputsHeld=0,outputsWaiting=0;
 for(const p of g.state.production?.projects||[]){if(p.team!==b.team||p.workplace!==b.id||p.phase==='complete'||p.phase==='lost')continue;const r=PRODUCTION_RECIPES[p.recipe],ph=p.phase==='paused'?p.resumePhase:p.phase;
  if(['working','curing'].includes(ph))inputsHeld+=Object.values(r.inputs).reduce((n,v)=>n+(v||0),0);else if(['ready','returning'].includes(ph))outputsWaiting+=Object.values(r.outputs).reduce((n,v)=>n+(v||0),0);}
 const buf=buildingStoreReport(g,b);inputsHeld+=buf.inputsHeld;outputsWaiting+=buf.outputsHeld;
 return{benches,benchesReserved:Math.min(benches,benchQueue.length),benchWaiting:Math.max(0,benchQueue.length-benches),slots,slotsReserved:occupied,jobs,
  localStore:{inputsHeld,inputsCapacity:cap.inputs,outputsWaiting,outputsCapacity:cap.outputs,tier:tierOf(b),stockedInputs:buf.inputs,stockedOutputs:buf.outputs,cue:buf.cue}};
}
/** All actions use existing paid-work commands; reporting never calls these. */
export function controlCraftSiteJob(g:Game,b:Building,job:CraftSiteJob,action:'pause'|'resume'|'unload'){
 if(b.team!==0||b.hp<=0)return false;const u=g.state.units.find(u=>u.id===job.actorId&&u.team===0&&u.hp>0);
 if(job.kind==='garment-repair')return false; // Uses its own owner-scoped repair command.
 if(job.kind==='helper')return action==='unload'?false:!u?false:action==='pause'?pausePracticalHelper(g,u):resumePracticalHelper(g,u.id).accepted;
 if(job.kind==='production')return action==='unload'?unloadProductionProject(g,job.projectId!):action==='pause'?pauseProductionProject(g,job.projectId!):resumeProduction(g,job.projectId!);
 if(action==='unload')return false;
 if(action==='pause'){if(!u||u.order!=='hold')return false;const work=job.kind==='weapon'?u.weaponWork:job.kind==='tool'?u.farmToolWork:job.kind==='copper'?u.copperStudy:u.haulageWork;if(!work||work.paused||work.workplace!==b.id)return false;g.interruptMission(u);u.order='hold';u.node=null;u.target=null;u.workReason='Paid crafting paused';return true;}
 const fail=(reason:string)=>{g.banner(reason,4);g.onSfx('invalid');return false;};
 if(job.kind==='haulage'){const ok=job.projectId!==undefined?resumeHaulageProject(g,job.projectId,undefined,b.id):!!u&&resumeHaulageWork(g,u,b.id,'direct');return ok||fail(g.state.haulageProjects?.find(p=>p.id===job.projectId)?.blockedReason||'Could not resume: no capable worker can reach this crafting bench');}
 if(job.kind==='weapon')return !!u&&resumeWeaponWork(g,u,b.id)||(!u?fail('The maker is gone; start the weapon again'):false);
 if(job.kind==='tool')return !!u&&resumeFarmToolWork(g,u,b.id)||(!u?fail('The maker is gone; start the tool work again'):false);
 return beginCopperStudy(g,b.id);
}
