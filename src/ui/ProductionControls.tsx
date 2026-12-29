import {isClothingShelter,matchesWorkplace} from '../game/workplaceTypes';
import {PrepareHides} from './PrepareHides';
import {ClothingCard} from './ClothingCard';
import {EraCard} from './EraCard';import {eraCards} from '../game/eras/shared/core';
import {serviceLine} from '../game/ages/runtime';
import {choicesFor} from '../game/eras/choices';
import {coloniesOf} from '../game/eras/solar/colony';
import {worldOf} from '../game/eras/solar/system';
import {AGE_SERVICES,isAgeService} from '../game/ages/table';
import {HAULAGE} from '../game/haulage';
import {craftBenefit,equipmentBenefit} from '../game/craftBenefits';
import {equipmentAt} from '../game/equipmentOrders';
import {DraftCartControls} from './DraftCartControls';
import {productionFuelLabel} from '../game/mealFuel';
import {ARMOR_REPAIR_RULES} from '../game/armorRepair';
import {craftSiteReport,type CraftSiteJob} from '../game/craftSiteReport';
import {ArmorControls} from './ArmorControls';
import {BREWING_RULES} from '../game/brewing';
import {garmentRepairRemainingWork,GARMENT_REPAIR_RULES,GARMENT_PATCH} from '../game/garmentRepair';
import{Fish,Wheat,Flame,Shirt,Package,Leaf,Scissors,Clock}from'lucide-react';
import{GameDisclosure}from'./GameDisclosure';import{GameTooltip}from'./GameTooltip';import type{Unit}from'../game/types';
import{fibreReport,FIBRE_RULES}from'../game/fibre';
import{POTTERY_RULES}from'../game/pottery';
import{useEffect,useMemo,useRef,useState}from'react';import type{Engine}from'../game/engine';
import {type Plan,stockForOrder,canWaitForBatch} from '../game/batchOrders';
import{ITEM_NAMES,PRODUCTION_RECIPES,recipeFoodOutputs,productionStatus,productionSlots,productionWorkSeconds,clothingWarmth,type ProductionRecipe,type ItemKind}from'../game/production';import{ambientTemperature,localAirTemperature}from'../game/survivalNeeds';import{TEXTILE_RULES}from'../game/textiles';import{clothingGuide,HIDE_USES}from'../game/clothingGuide';import{isPregnant,pregnancyNote}from'../game/healthRisk';import{FOOD_NOURISHMENT,FOOD_NAMES}from'../game/pantry';import type{FoodKind}from'../game/types';import{craftingBenches}from'../game/crafting';import{personName}from'../game/people';import{CraftSiteQueue}from'./CraftSiteQueue';
import type{EngineDispatchCommand}from'../game/engineDispatch';
import{useOwnerReadModels}from'./useOwnerReadModels';
export function ProductionControls({engine}:{engine:Engine}){
 const[feedback,setFeedback]=useState(''),[revision,setRevision]=useState(0),g=engine.game,b=g.state.selBld,window=Math.floor(performance.now()/500),status=productionStatus(g),people=g.selectedUnits().filter(u=>u.team===0&&u.hp>0&&!u.prisoner);
 const recipeQuery=b&&b.team===0&&g.finished(b)?{kind:'recipe-issues' as const,workplaceId:b.id}:null,read=useOwnerReadModels(engine,recipeQuery?[recipeQuery]:[]),recipeAvailability=read(recipeQuery);
 const recipes=useMemo(()=>b&&b.team===0&&g.finished(b)?(Object.entries(PRODUCTION_RECIPES)as[ProductionRecipe,typeof PRODUCTION_RECIPES[ProductionRecipe]][]).filter(([,r])=>matchesWorkplace(b.type,r.workplace)).map(([id,r])=>({id,...r,issue:recipeAvailability.model?.issues.find(row=>row.recipe===id)?.issue??recipeAvailability.issue??(recipeAvailability.model?.issues.some(row=>row.recipe===id)?null:'Actual recipe availability is unavailable'),seconds:productionWorkSeconds(id,b)})):[],[g,g.state,g.world,b,window,revision,recipeAvailability.model,recipeAvailability.issue]);
 const mounted=useRef(true),latestRequest=useRef(0),epoch=engine.dispatchEpoch;
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;latestRequest.current++;};},[engine]);
 const craftSite=!!b&&b.team===0&&g.finished(b)&&!!(craftingBenches(b)||productionSlots(b));const gear=b&&b.team===0&&g.finished(b)?equipmentAt(g,b):[];
 const jobs=craftSite&&b?craftSiteReport(g,b)?.jobs??[]:[],recipeOf=(id?:number)=>g.state.production?.projects.find(p=>p.id===id)?.recipe;
 const serviceNote=b&&b.team===0&&g.finished(b)?serviceLine(g,b):null;
 const choices=b&&b.team===0?choicesFor(g,b):[];
 const ruins=b&&b.team===0&&b.type==='townhall'&&g.finished(b)?g.state.ruins?.sites.filter(s=>s.kind==='village'&&s.team===0).sort((a,c)=>Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(c.x-b.x,c.z-b.z)):[];
 const eras=!!b&&b.team===0&&eraCards(g,b).length>0;
 if(!eras&&!recipes.length&&!people.length&&!craftSite&&!gear.length&&!ruins?.length&&!serviceNote&&!choices.length&&!(g.state.away&&b?.team===0&&b.type==='townhall'))return null;
 const run=async(command:EngineDispatchCommand)=>{
  if(engine.disposed||engine.dispatchEpoch!==epoch)return;
  const request=++latestRequest.current,selection={selectedUnitIds:g.selectedUnits().map(u=>u.id),selectedBuildingId:b?.id,selectedBoatId:g.selectedBoat??undefined};
  const current=()=>mounted.current&&!engine.disposed&&engine.dispatchEpoch===epoch&&latestRequest.current===request;
  try{const result=await engine.dispatch(command,selection);if(!current()||result.epoch!==engine.dispatchEpoch)return;setFeedback(result.reason);setRevision(n=>n+1);engine.pushHud();}
  catch(error){if(current())setFeedback(error instanceof Error?error.message:'The production request could not be completed');}
 },button='min-h-11 rounded-md border border-bronze/40 px-3 py-2 text-left text-sm disabled:opacity-50';
 return<section className="mt-3 space-y-2" aria-label="Physical production">
 {serviceNote&&<p role="status" className="text-xs text-parchment-dim">{serviceNote}</p>}
 {eras&&b&&<EraCard engine={engine} building={b} run={run}/>}
 {!!choices.length&&<div className="flex flex-wrap gap-2" aria-label="Decide">{choices.map(c=><button key={c.id} type="button" className={button} disabled={!!c.blocked||!!g.state.ended} title={c.blocked??undefined} onClick={()=>run({kind:'settlement-decision',option:c.id})}>{c.label}{c.blocked&&<small className="block">{c.blocked}</small>}</button>)}</div>}
 {b&&b.team===0&&g.finished(b)&&<OtherWorlds engine={engine} port={b} button={button}/>}
 {b?.type==='butcher'&&<PrepareHides engine={engine} key={b.id} yard={b}/>}
 {b?.team===0&&isClothingShelter(b.type)&&g.finished(b)&&<ClothingCard engine={engine} tailor={b} availability={recipes} withWardrobeAction/>}
 {!!ruins?.length&&b&&<details><summary>Clear debris · {ruins.length}</summary><small>Clearing removes buried finds.</small>{ruins.map(s=><button key={s.id} className={button} onClick={()=>run({kind:'clear-debris',buildingId:b.id,ruinId:s.id})}>Clear {s.was} · {Math.round(Math.hypot(s.x-b.x,s.z-b.z))} m</button>)}</details>}
 {!!people.length&&<><ArmorControls engine={engine} people={people} run={run}/><DraftCartControls engine={engine} people={people} run={run}/><ArmorRepairPersonControls engine={engine} people={people} run={run} button={button}/></>}{craftSite&&<CraftSiteQueue engine={engine}/>}{(!!recipes.length||gear.length>0)&&<>
 <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-medium">Make</h3></div>
 <div key={b?.id} className="hw-recipes" aria-label="Workplace recipes">
 {gear.map(r=>{
  const all=g.state.equipmentOrders?.filter(o=>o.site===b!.id&&o.kind===r.kind)??[],q=all.filter(o=>!o.repeat),steady=all.find(o=>o.repeat);
  const sled=r.kind==='cart'&&!g.state.units.some(u=>u.team===0&&u.hp>0&&(u.haulage==='sled'||u.haulageWork?.kind==='sled'))?HAULAGE.sled:null;
  const wood=r.wood+(sled?.wood??0),stone=r.stone+(sled?.stone??0);
  const cost=[wood&&wood+' logs',stone&&stone+' stone',r.copper&&r.copper+' copper',r.iron&&(r.ironInputs?'Forge from '+r.ironInputs:r.iron+' iron')].filter(Boolean).join(' · ');
  return <CraftRow work={jobs.filter(j=>j.kind!=='production'&&j.label.toLowerCase().includes(r.name.toLowerCase().replace(/^(make|build) /,'')))} maximum={40} key={r.kind} benefit={equipmentBenefit(r.kind)} name={r.name} cost={cost} seconds={r.seconds+(sled?.seconds??0)} help={r.kind==='cart'?'Automatically makes or upgrades a sled and arranges practice deliveries.':r.issue||r.name} locked={!!r.issue&&r.kind!=='cart'} count={q.length} status={q[0]?.reason} running={steady?.reason} continuous={!!steady} toggleContinuous={()=>run({kind:'equipment-order',item:r.kind,workplaceId:b!.id,repeat:!steady})}
   many={n=>{void (async()=>{for(let i=0;i<Math.min(n,40);i++)await run({kind:'equipment-order',item:r.kind,workplaceId:b!.id});})();}}
   order={cancel=>run({kind:'equipment-order',item:r.kind,workplaceId:b!.id,cancel})}/>;
 })}
 {recipes.map(r=>{
 const orders=g.state.batchOrders?.filter(o=>o.site===b!.id&&o.recipe===r.id)??[];
 const queued=orders.filter(o=>!o.plan).length,plan=orders.find(o=>o.plan)?.plan;
 const locked=!!r.issue&&!canWaitForBatch(r.issue);
 const brewingStage=r.id==='sproutGrain'?'malt':r.id==='brewSmallBeer'?'smallBeer':r.id==='brewBeer'?'beer':null,brewing=brewingStage?BREWING_RULES.stages[brewingStage]:null,firing=!!r.outputs.pottery&&r.preservation!=='brewing';
 const inputs=[...(r.grain?[`${r.grain} grain`]:[]),...Object.entries(r.foodInputs).map(([k,n])=>`${n} ${FOOD_NAMES[k as FoodKind]}`),...Object.entries(r.inputs).map(([k,n])=>`${n} ${ITEM_NAMES[k as ItemKind]}`),...(r.stone?[`${r.stone} stone`]:[]),...(r.wood?[productionFuelLabel(r.id,r.wood)]:[]),...(r.water?[`${r.water} L water`]:[])],outputs=[...Object.entries(r.outputs).filter(([k])=>!brewing||k!=='pottery').map(([k,n])=>`${n} ${ITEM_NAMES[k as ItemKind]}`),...Object.entries(recipeFoodOutputs(r)).filter(([,n])=>(n||0)>0).map(([kind,n])=>`${n} ${FOOD_NAMES[kind as FoodKind]}`),...(brewing?['Same held vessel returned']:[])];
 const result=firing?'up to 4 fired vessels; failed units become potsherds':outputs.join(' + ')||(isAgeService(r.id)?AGE_SERVICES[r.id].gives:''),exposure=brewing?` + ${brewing.exposureSeconds} effective ${brewingStage==='malt'?'sprouting':'fermentation'} seconds; vessel and slot held, maker released; pickup returns the same vessel`:r.preservation==='air'||r.preservation==='clay'?` + ${r.exposureSeconds} dry-equivalent seconds of actual weather exposure; physical pickup afterward`:r.preservation==='smoke'?' · staffed smoking with paid fuel':r.preservation==='curds'?` + ${r.exposureSeconds}s actual cloth drainage + 10s staffed tool sanitation; two real vessels and one cloth held and returned; curd and whey split the same three nourishment units`:r.preservation==='dairy'?` + ${r.exposureSeconds} effective fermentation seconds; vessel and slot held, maker released; physical pickup returns the same vessel; milk still ages`:'',help=`${r.wood?productionFuelLabel(r.id,r.wood,true)+' · ':''}${inputs.join(' + ')} → ${result} · ${brewing?.preparationSeconds??r.seconds}s base work${exposure}${r.foodKind==='bread'?` · ${Math.round(((FOOD_NOURISHMENT.bread??1)-1)*100)}% extra meal nourishment`:''}${r.issue?` · ${r.issue}`:''}`;
 const shortName=r.name.replace(/^Make /i,'');
 const flint=g.state.flint===1?0:r.inputs.flint??0;
 const batches=Math.ceil(Math.max(0,flint-(g.tribe(0).items?.flint??0))/(PRODUCTION_RECIPES.knapFlint.outputs.flint||1));
 const cost=inputs.map(v=>batches&&v.includes('flint nodules')?batches*(PRODUCTION_RECIPES.knapFlint.stone||0)+' stone':v).join(' · ');
 const amount=firing?'Up to 4':outputs.length===1?parseFloat(outputs[0]):1;
 return <CraftRow work={jobs.filter(j=>j.kind==='production'&&recipeOf(j.projectId)===r.id)} key={r.id} benefit={craftBenefit(r.outputs)} name={shortName+(amount&&amount!==1?' ×'+amount:'')} cost={cost} seconds={(brewing?.preparationSeconds??r.seconds)+(brewing?.exposureSeconds??r.exposureSeconds??0)+batches*PRODUCTION_RECIPES.knapFlint.workSeconds}
  help={help} continuous={plan?.mode==='continuous'} toggleContinuous={()=>run({kind:'begin-production',recipe:r.id,workplaceId:b!.id,plan:plan?.mode==='continuous'?null:{mode:'continuous',amount:1,priority:1}})} controls={<PlanControl key={b!.id+'-'+r.id} plan={plan} reserve={stockForOrder(g,r.id)!==null} save={plan=>run({kind:'begin-production',recipe:r.id,workplaceId:b!.id,plan})}/>} locked={locked} count={queued} many={n=>run({kind:'begin-production',recipe:r.id,workplaceId:b!.id,plan:{mode:'batches',amount:Math.max(1,Math.ceil(n/(typeof amount==='number'&&amount>0?amount:firing?4:1))),priority:1}})} order={cancelQueued=>run({kind:'begin-production',recipe:r.id,workplaceId:b!.id,cancelQueued})}/>;
 })}</div></>}

 {!!people.length&&<GameDisclosure label="Fibre"><FibrePersonControls engine={engine} people={people} run={run} button={button}/></GameDisclosure>}
 {!!people.length&&<GameDisclosure label="Pottery"><PotteryPersonControls engine={engine} people={people} run={run} button={button}/></GameDisclosure>}
 {!!people.length&&<GameDisclosure label="Clothing"><ClothingPersonControls engine={engine} people={people} run={run} button={button}/></GameDisclosure>}{feedback&&<p role="status" className="text-xs text-parchment-dim">{feedback}</p>}</section>;
}

/** The one step no command can take: leaving this map for another. */
function OtherWorlds({engine,port,button}:{engine:Engine;port:{type:string};button:string}){
 const g=engine.game,[note,setNote]=useState('');const go=async(way:()=>Promise<string>)=>{setNote('On the way…');const said=await way();setNote(said);engine.pushHud();};
 if(g.state.away)return port.type==='townhall'?<div><button type="button" className={button} onClick={()=>void go(()=>engine.returnHome())}>Go back to the old world</button>{note&&<small className="block">{note}</small>}</div>:null;
 const towns=port.type==='spaceport'?coloniesOf(g,0).filter(c=>c.people>=1&&!worldOf(g.state.seed,c.world).afloat):[];if(!towns.length)return null;
 return <div className="flex flex-wrap gap-2">{towns.map(c=><button key={c.id} type="button" className={button} onClick={()=>void go(()=>engine.goToWorld(c.id))}>Go to {c.name}<small className="block">This world waits for you</small></button>)}{note&&<small className="block">{note}</small>}</div>;
}
type PersonControlsProps={engine:Engine;people:Unit[];run:(command:EngineDispatchCommand)=>Promise<void>;button:string};
function FibrePersonControls({engine,people,run,button}:PersonControlsProps){const g=engine.game,fibre=fibreReport(g),queries=people.map(u=>({kind:'fibre-issues' as const,unitId:u.id,patchIds:fibre.patches.map(p=>p.id).slice(0,128)})),read=useOwnerReadModels(engine,queries);return <section aria-label="Plant fibre and owned baskets" className="space-y-2"><GameTooltip title="Fibre and baskets" description={`Four harvested fibre consumes one standing timber unit. Equipped baskets carry 50% more gathered food or eight fibre, without stacking with boats or haulage. They wear after ${FIBRE_RULES.basketLoadedDeliveries} loaded deliveries.`}><span className="text-xs text-parchment-dim">Gather fibre and equip a carrying basket.</span></GameTooltip>{people.map(u=><div className="space-y-1" key={u.id}><button type="button" className={button} onClick={()=>run({kind:'survey-fibre',unitId:u.id})}>Inspect fibre near {personName(u)}</button>{fibre.patches.map(p=>{const availability=read({kind:'fibre-issues',unitId:u.id,patchIds:fibre.patches.map(p=>p.id).slice(0,128)}),row=availability.model?.issues.find(row=>row.patchId===p.id),issue=row?row.issue:availability.issue||'Actual source availability is unavailable';return<div key={p.id}><button type="button" className={button} disabled={!!issue} onClick={()=>run({kind:'gather-fibre',unitId:u.id,patchId:p.id})}>{u.fibreWork?.loaded?'Return actual carried fibre':'Harvest and carry fibre'} · source#{p.id} ({p.remaining.toFixed(1)}/{p.capacity})</button>{issue&&<p className="text-xs">{issue}</p>}</div>})}{!!u.fibreWork?.loaded&&<button type="button" className={button} onClick={()=>run({kind:'return-fibre',unitId:u.id})}>Return fibre load to cache</button>}<p className="text-xs">{u.basket?`Owned basket · ${Math.round(u.basket.condition*100)}% condition · ${u.basket.origin?.style||'origin unrecorded'}`:'No owned carrying basket'}</p>{!u.basket&&<button type="button" className={button} disabled={fibre.storedBaskets<1} title={fibre.storedBaskets<1?'No woven basket in the stores yet. Weave one first.':undefined} onClick={()=>run({kind:'equip-basket',unitId:u.id})}>Collect woven basket ({fibre.storedBaskets} stored)</button>}</div>)}</section>;}
function PotteryPersonControls({engine,people,run,button}:PersonControlsProps){const g=engine.game,status=productionStatus(g),deposits=g.state.clay?.deposits.filter(d=>d.surveyedBy.includes(0))||[],queries=people.map(u=>({kind:'clay-issues' as const,unitId:u.id,depositIds:deposits.map(d=>d.id).slice(0,128)})),read=useOwnerReadModels(engine,queries);return <section aria-label="Clay and water vessels" className="space-y-2"><GameTooltip title="Clay and water vessels" description={`Survey actual low freshwater banks for finite clay. An equipped fired vessel carries 32 L with 16 seconds filling work (24 L / 12 seconds without one), lasting ${POTTERY_RULES.jarTrips} delivered trips.`}><span className="text-xs text-parchment-dim">Move an adult within {POTTERY_RULES.surveyRadius} m of a low, explored freshwater bank, then survey for clay.</span></GameTooltip>{people.map(u=><div key={u.id} className="space-y-1"><button type="button" className={button} onClick={()=>run({kind:'survey-clay',unitId:u.id})}>Survey clay near {personName(u)}</button>{deposits.map(d=>{const availability=read({kind:'clay-issues',unitId:u.id,depositIds:deposits.map(d=>d.id).slice(0,128)}),row=availability.model?.issues.find(row=>row.depositId===d.id),issue=row?row.issue:availability.issue||'Actual bank availability is unavailable';return<div key={d.id}><button type="button" className={button} disabled={!!issue} onClick={()=>run({kind:'gather-clay',unitId:u.id,depositId:d.id})}>{u.clayWork?.depositId===d.id?'Resume clay delivery/work':'Dig and carry 4 clay'} · bank#{d.id} ({d.remaining}/{d.initial})</button>{issue&&<p className="text-xs">{issue}</p>}</div>})}<p className="text-xs">{u.waterVessel?`Owned fired water vessel · ${u.waterVessel.tripsRemaining} trips left · ${u.waterVessel.origin?.style||'origin unrecorded'}`:'No fired water vessel equipped'}</p>{!u.waterVessel&&<button type="button" className={button} disabled={(status.items.pottery||0)<1} title={(status.items.pottery||0)<1?'No fired water vessel in the stores yet. Fire pottery first.':undefined} onClick={()=>run({kind:'equip-water-vessel',unitId:u.id})}>Collect fired water vessel ({status.items.pottery||0} stored)</button>}</div>)}</section>;}
const clothingChoices=[['lightClothes','light clothes','Light bast cloth offers little cold protection and a low warm-weather work burden.'],['skinClothes','skin clothes','Skin clothes provide warmth, with a moderate fatigue burden during hot work.'],['leatherClothes','leather clothes','Leather clothes provide strong insulation, with a heavier fatigue burden during hot work.'],['woolCoat','wool coat','A wool coat uses actual woven wool or felt. Warm in cold weather, heavier during hot work.'],['hideCoat','lined hide coat',`A lined hide coat adds up to ${TEXTILE_RULES.hideCoatWarmthCelsius}°C of insulation and is tiring during hot work.`]]as const;
function ClothingPersonControls({engine,people,run,button}:PersonControlsProps){
 const g=engine.game,status=productionStatus(g),ambient=ambientTemperature(g),workplaceId=g.state.selBld&&isClothingShelter(g.state.selBld.type)?g.state.selBld.id:undefined,queries=people.map(u=>({kind:'garment-repair-issues' as const,unitId:u.id,...(workplaceId!==undefined?{workplaceId}:{})})),read=useOwnerReadModels(engine,queries);
 const guide=clothingGuide(g,0);
 return <><details className="mb-2 text-xs" aria-label="Clothing guide">
   <summary>Hide clothing · {guide.hides.raw} raw hides · {guide.hides.dried} dried skins</summary>
   <p>Two raw hides or two dried skins make a tunic. Village → Craft → Hide clothing can outfit everyone.</p>
   {guide.allocation?.lines.map(l=><p key={l} data-hide-allocation>{l}</p>)}
   <p>{HIDE_USES.slice(1).join(' · ')}</p>
  </details>{people.map(u=><div key={u.id} className="text-xs">
  <p>{personName(u)} · {u.garment&&u.garment.condition>0?`${ITEM_NAMES[u.garment.item]} ${Math.round(u.garment.condition*100)}% condition${(u.garment.wetness||0)>.05?` · ${Math.round((u.garment.wetness||0)*100)}% wet`:''}`:'No serviceable garment'}</p>
  {(isPregnant(g,u)||u.sickUntil)&&<p className="text-bronze-bright">{isPregnant(g,u)?`Expecting a child · due in ${Math.max(1,Math.ceil(((u.pregnantUntil??0)-g.state.time)/60))} min · ${pregnancyNote(g,u)}`:'Ill — recovering'}</p>}
  <p className="text-parchment-dim">{Math.round(localAirTemperature(g,u.x,u.z,ambient))}°C here{!u.garment&&localAirTemperature(g,u.x,u.z,ambient)>TEXTILE_RULES.heatThresholdCelsius&&' · bare skin is fine in this heat'}{u.garment&&u.garment.condition>0&&` · +${Number(clothingWarmth(u).toFixed(1))}°C from worn clothing`}</p>
  {u.garmentRepair?<div className="space-y-1 rounded border border-parchment/15 p-2">
   <p>Repairing {ITEM_NAMES[u.garmentRepair.garment.item]} · {u.garmentRepair.phase==='paused'?'paused':u.garmentRepair.phase==='traveling'?'walking to tailor':'working'}</p>
   <progress aria-label={`${personName(u)} garment repair progress`} max={u.garmentRepair.progress+garmentRepairRemainingWork(u)} value={u.garmentRepair.progress} className="h-1.5 w-full"/>
   <p className="text-parchment-dim">Original garment held · no warmth from this garment · materials paid once</p>
   <div className="flex flex-wrap gap-2"><button type="button" className={button} disabled={!!g.state.ended} onClick={()=>run({kind:'garment-repair-control',unitId:u.id,action:u.garmentRepair!.phase==='paused'?'resume':'pause'})}>{u.garmentRepair.phase==='paused'?'Resume repair':'Pause repair'}</button><GameTooltip title="Cancel repair" description="Return the original garment unchanged. Paid patch and cordage are not refunded."><button type="button" className={button} disabled={!!g.state.ended} onClick={()=>run({kind:'garment-repair-control',unitId:u.id,action:'cancel'})}>Cancel repair</button></GameTooltip></div>
  </div>:<div className="flex flex-wrap gap-2">{(['worn','spare'] as const).map(slot=>{
   const garment=slot==='worn'?u.garment:u.spareGarment;if(!garment)return null;
   const availability=read({kind:'garment-repair-issues',unitId:u.id,...(workplaceId!==undefined?{workplaceId}:{})}),issue=availability.model?availability.model[slot]:availability.issue||'Actual repair availability is unavailable';
   return <GameTooltip key={slot} title={`Repair ${slot} garment`} description={`${issue?issue+' · ':''}${GARMENT_REPAIR_RULES.patchUnits} ${ITEM_NAMES[GARMENT_PATCH[garment.item]]} patch + ${GARMENT_REPAIR_RULES.cordageUnits} cordage · ${GARMENT_REPAIR_RULES.workSeconds}s base work at a tailor · restore the same garment to ${Math.round(GARMENT_REPAIR_RULES.targetCondition*100)}% · held garment gives no warmth`}><button type="button" className={button} disabled={!!issue||!!g.state.ended} onClick={()=>run({kind:'garment-repair',unitId:u.id,slot,...(workplaceId!==undefined?{workplaceId}:{})})}>Repair {slot}<span className="block text-xs text-parchment-dim">{ITEM_NAMES[garment.item]} · {Math.round(garment.condition*100)}%</span></button></GameTooltip>;
  })}</div>}
  {u.spareGarment&&<GameTooltip title="Change clothing" description="Change only at a real camp or store. Both garments keep their condition; the carried spare adds load."><button className={button} disabled={u.spareGarment.condition<=0||!!u.garmentRepair} title={u.garmentRepair?'Finish or cancel the garment repair first.':u.spareGarment.condition<=0?'The spare garment is worn out.':undefined} onClick={()=>run({kind:'swap-clothing',unitId:u.id})}>Change into {ITEM_NAMES[u.spareGarment.item]} ({Math.round(u.spareGarment.condition*100)}%)</button></GameTooltip>}
  {(!u.garment||u.garment.condition<=0||!u.spareGarment||u.spareGarment.condition<=0)&&<div className="flex flex-wrap gap-2">{clothingChoices.map(([item,label,description])=><GameTooltip key={item} title={ITEM_NAMES[item]} description={description+' Take one delivered garment at the cache; a serviceable old garment becomes your single carried spare. Worn-out clothing is discarded.'}><button className={button} disabled={(status.items[item]||0)<1||!!u.garmentRepair} title={u.garmentRepair?'Finish or cancel the garment repair first.':(status.items[item]||0)<1?`No ${label.toLowerCase()} in the stores yet.`:undefined} onClick={()=>run({kind:'equip-clothing',unitId:u.id,item})}>Wear {label} ({status.items[item]||0})</button></GameTooltip>)}</div>}
 </div>)}</>;
}

function ArmorRepairPersonControls({engine,people,run,button}:PersonControlsProps){
 const g=engine.game,workplaceId=g.state.selBld&&isClothingShelter(g.state.selBld.type)?g.state.selBld.id:undefined,queries=people.map(u=>({kind:'armor-repair-issue' as const,unitId:u.id,...(workplaceId!==undefined?{workplaceId}:{})})),read=useOwnerReadModels(engine,queries);
 return <div className="space-y-1 text-xs" aria-label="Armor repair">{people.map(u=>{
  const repair=u.armorRepair,asset=repair?g.state.armor?.assets.find(a=>a.team===u.team&&a.id===repair.armorId):g.state.armor?.assets.find(a=>a.team===u.team&&a.holder.kind==='unit'&&a.holder.id===u.id)||g.state.armor?.assets.find(a=>a.team===u.team&&a.id===u.armorCargoId&&a.holder.kind==='carried'&&a.holder.id===u.id);
  if(!asset&&!repair)return null;
  const availability=read({kind:'armor-repair-issue',unitId:u.id,...(workplaceId!==undefined?{workplaceId}:{})}),issue=availability.model?availability.model.issue:availability.issue||'Actual repair availability is unavailable';
  if(repair)return <div key={u.id} className="space-y-1 rounded border border-parchment/15 p-2">
   <p>{personName(u)} · Armor repair · {repair.phase==='paused'?'paused':repair.phase==='traveling'?'walking to tailor':'working'}</p>
   <progress aria-label={`${personName(u)} armor repair progress`} max={ARMOR_REPAIR_RULES.workSeconds} value={repair.progress} className="h-1.5 w-full"/>
   <p className="text-parchment-dim">Same armor carried · no worn protection · cloth and cordage paid once</p>
   {u.workReason&&<p className="text-parchment-dim">{u.workReason}</p>}
   <div className="flex flex-wrap gap-2"><button type="button" className={button} disabled={!!g.state.ended} onClick={()=>run({kind:'armor-repair-control',unitId:u.id,action:repair.phase==='paused'?'resume':'pause'})}>{repair.phase==='paused'?'Resume repair':'Pause repair'}</button><GameTooltip title="Cancel armor repair" description="Same armor stays carried. Paid cloth and cordage are not refunded; wearing it again requires normal equipment handling."><button type="button" className={button} disabled={!!g.state.ended} onClick={()=>run({kind:'armor-repair-control',unitId:u.id,action:'cancel'})}>Cancel repair</button></GameTooltip></div>
  </div>;
  if(!asset||asset.condition>=1)return null;
  return <GameTooltip key={u.id} title="Repair armor" description={`${issue?issue+' · ':''}${ARMOR_REPAIR_RULES.cloth} cloth + ${ARMOR_REPAIR_RULES.cordage} cordage · ${ARMOR_REPAIR_RULES.workSeconds}s base work at a tailor · restore the same armor to ${Math.round(ARMOR_REPAIR_RULES.targetCondition*100)}% · carried throughout, no worn protection`}><button type="button" className={button} disabled={!!issue||!!g.state.ended} onClick={()=>run({kind:'armor-repair',unitId:u.id,...(workplaceId!==undefined?{workplaceId}:{})})}>Repair armor · {Math.round(asset.condition*100)}%{people.length>1&&<span className="block text-xs text-parchment-dim">{personName(u)}</span>}</button></GameTooltip>;
 })}</div>;
}

function PlanControl({plan,reserve,save}:{plan?:Plan;reserve:boolean;save:(p:Plan|null)=>void}){
 const [mode,setMode]=useState<Plan['mode']>(plan?.mode??'batches'),[amount,setAmount]=useState(String(plan?.amount??10)),[priority,setPriority]=useState(plan?.priority??1);
 return <details className="hw-plan"><summary>{!plan?'Repeat or keep in stock':(plan.mode==='reserve'?'Keep '+plan.amount:plan.mode==='continuous'?'Continuous':plan.amount+' batches left')+' · '+['Low','Normal','High'][plan.priority]}</summary>
 <select aria-label="Production mode" value={mode} onChange={e=>setMode(e.target.value as Plan['mode'])}><option value="batches">Make batches</option>{reserve&&<option value="reserve">Keep in stock</option>}<option value="continuous">Continuous</option></select>
 {mode!=='continuous'&&<input type="number" aria-label={mode==='reserve'?'Minimum stock':'Batch count'} min={1} max={9999} value={amount} onChange={e=>setAmount(e.target.value)}/>}
 <select aria-label="Priority" value={priority} onChange={e=>setPriority(Number(e.target.value))}><option value="2">High</option><option value="1">Normal</option><option value="0">Low</option></select>
 <button type="button" disabled={mode!=='continuous'&&(!Number.isInteger(+amount)||+amount<1||+amount>9999)} onClick={()=>save({mode,amount:mode==='continuous'?1:+amount,priority})}>Set</button>
 {plan&&<button type="button" onClick={()=>save(null)}>Stop</button>}</details>;
}
/** How far it has come: on the very button it was ordered with. Several makers at once are counted, and the one farthest on is shown. */
function WorkBar({work}:{work:CraftSiteJob[]}){
 if(!work.length)return null;const j=[...work].sort((a,b)=>Number(a.paused)-Number(b.paused)||b.progress/b.required-a.progress/a.required)[0],pct=Math.max(0,Math.min(100,Math.floor(j.progress/Math.max(.001,j.required)*100)));
 return <span className="hw-workbar" data-idle={j.paused||pct===0||undefined} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={j.label}><i style={{transform:`scaleX(${pct/100})`}}/><em>{j.paused?'Paused':pct===0?j.phase:pct+'%'}{work.length>1?` · ${work.length} at work`:''}</em></span>;
}
function CraftRow({work=[],running,maximum=999,name,cost,benefit,seconds,help,locked,count,status,order,many,controls,continuous,toggleContinuous}:{work?:CraftSiteJob[];/** why the steady making waits */running?:string;maximum?:number;/** make this many */many?:(n:number)=>void;continuous?:boolean;toggleContinuous?:()=>void;benefit:string;controls?:React.ReactNode;name:string;cost:string;seconds:number;help:string;locked:boolean;count:number;status?:string;order:(cancel:boolean)=>void}){
 const [n,setN]=useState(1),set=(v:number)=>setN(Math.max(1,Math.min(maximum,Math.floor(v)||1)));
 return <article className="hw-recipe" style={continuous?{outline:"2px solid #e3af57",borderRadius:10}:undefined} onContextMenu={toggleContinuous?e=>{e.preventDefault();toggleContinuous();}:undefined}>
  <GameTooltip title={name} description={help}><span tabIndex={locked?0:undefined}>
   <button type="button" disabled={locked} onClick={()=>{if(many&&n>1)many(n);else order(false);setN(1);}} aria-label={'Make '+(n>1?n+' ':'')+name+(benefit?' · '+benefit:'')}>
    <strong>{name}{continuous?" ↻":""}</strong><span>{Math.ceil(seconds)}s</span>{benefit&&<small className="hw-benefit">{benefit}</small>}<small>{cost}</small><WorkBar work={work}/>
   </button></span></GameTooltip>
  {many&&!locked&&<div className="hw-many"><button type="button" aria-label={'Fewer '+name} disabled={n<=1} onClick={()=>set(n-1)}>−</button><input type="number" aria-label={'How many '+name} min={1} max={maximum} value={n} onChange={e=>set(Number(e.target.value))}/><button type="button" aria-label={'More '+name} disabled={n>=maximum} onClick={()=>set(n+1)}>+</button><button type="button" className="hw-make" onClick={()=>{if(n>1)many(n);else order(false);setN(1);}}>Make {n}</button></div>}
  {toggleContinuous&&(!locked||continuous)&&<button type="button" className="hw-steady" aria-pressed={!!continuous} aria-label={(continuous?'Stop making ':'Keep making ')+name} onClick={toggleContinuous}>{continuous?`↻ ${running||'Keeps going'} · Stop`:'↻ Keep making'}</button>}
  {controls}
  {count>0&&<button type="button" className="hw-cancel-order" onClick={()=>order(true)} aria-label={'Cancel one '+name+' order'}>{status||'Queued'} ×{count} · Cancel</button>}
 </article>;
}
