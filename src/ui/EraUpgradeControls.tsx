import {useEffect,useRef,useState} from 'react';
import type {Engine} from '../game/engine';
import type {EngineDispatchCommand} from '../game/engineDispatch';
import type {ExtensionSide} from '../game/extensionFootprints';
import {supportsEraUpgrade,homeStoreys,maxHomeStoreys,buildingHousingPlaces,fabricatedWings} from '../game/buildingFabric';
import {upgradeWorth} from '../game/buildingWorth';
import {yearScaleOf} from '../game/calendarPacing';
import {productionSlots} from '../game/production';
import {dwellingOccupancy} from '../game/settlements/householdHomes';
import {craftingBenches} from '../game/crafting';
import {useOwnerReadModels} from './useOwnerReadModels';
import {GameTooltip} from './GameTooltip';
import {homeLine} from '../game/wealth/view';

/** Selected-building actions use owner admission; no renderer-side payment. */
export function EraUpgradeControls({engine,buildingId}:{engine:Engine;buildingId:number}){
 const [side,setSide]=useState<ExtensionSide>('north'),[busy,setBusy]=useState(false),[feedback,setFeedback]=useState('');
 const mounted=useRef(true),request=useRef(0);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;request.current++;};},[]);
 useEffect(()=>{request.current++;setBusy(false);setFeedback('');},[buildingId,engine.dispatchEpoch]);
 const b=engine.game.state.buildings.find(b=>b.id===buildingId&&b.team===0&&b.hp>0),query=b&&supportsEraUpgrade(b.type)?{kind:'building-fabric' as const,buildingId}:null;
 const read=useOwnerReadModels(engine,query?[query]:[]),facts=read(query),model=facts.model;
 if(!query)return null;
 const home=b?.type==='house',slots=b?Math.max(productionSlots(b),craftingBenches(b)):0,wings=b?fabricatedWings(b):0;
 const living=b&&(b.type==='house'||b.type==='hut'||b.type==='townhall')&&engine.game.state.settlements?dwellingOccupancy(engine.game.state.units,b):null;
 const techLimit=b?maxHomeStoreys(engine.game.tribe(b.team).age):1;
 const floorLimit=b&&engine.game.state.forces&&!b.faced?Math.min(3,techLimit):techLimit;
 const beds=b&&(home||slots>0||wings>0||living)?<p className="text-parchment-dim">{home?`${homeStoreys(b)} / ${Math.max(homeStoreys(b),floorLimit)} floors · ${buildingHousingPlaces(b)} beds${homeStoreys(b)<floorLimit?' · +'+buildingHousingPlaces(b)/homeStoreys(b)+' beds per floor':floorLimit<techLimit?' · Face in stone to build higher':''}`:slots>0?`${slots} work slots`:''}{living?`${home?' · ':''}${living.assigned}/${living.capacity} assigned · ${living.inside} inside now`:''}{wings>0?` · ${wings} wings`:''}</p>:null;
 const family=b&&homeLine(engine.game,b),growthLine=family?<>{beds}<p className="text-parchment-dim">{family}</p></>:beds;
 const run=async(command:EngineDispatchCommand)=>{
  const epoch=engine.dispatchEpoch,serial=++request.current;setBusy(true);setFeedback('');
  const current=()=>mounted.current&&request.current===serial&&engine.dispatchEpoch===epoch&&!engine.disposed;
  try{const result=await engine.dispatch(command);if(!current()||result.epoch!==epoch)return;if(!result.accepted)setFeedback(result.reason);engine.pushHud();}
  catch(error){if(current())setFeedback(error instanceof Error?error.message:'Work could not start');}
  finally{if(current())setBusy(false);}
 };
 const button='min-h-9 rounded-md border border-bronze/40 px-2 text-xs disabled:opacity-40';
 if(model?.work){const work=model.work,percent=Math.max(0,Math.min(100,Math.floor(work.progress/Math.max(1,work.duration)*100)));
  return <section aria-label="Building upgrade" className="space-y-1 text-xs">
   {growthLine}
   <div className="flex items-center justify-between gap-2"><span>{work.mode==='extend'?'Extension':home?'Adding floor':'Rebuild'} · {percent}%</span><button className={button} disabled={busy} onClick={()=>void run({kind:'era-upgrade-pause',buildingId,paused:!work.paused})}>{work.paused?'Resume':'Pause'}</button></div>
   <progress className="h-1 w-full" max={100} value={percent} aria-label="Building upgrade progress"/>
   {(work.blockedReason||feedback)&&<p role="status">{feedback||work.blockedReason}</p>}
  </section>;
 }
 const rebuild=model?.choices.find(c=>c.mode==='rebuild'),extension=model?.choices.find(c=>c.mode==='extend'&&c.side===side);
 const tip=(choice:typeof rebuild)=>choice?.issue||facts.issue||(choice?`${choice.quote.wood} logs · ${choice.quote.stone} stone · ${choice.workSeconds}s work${b?' · '+upgradeWorth(b,choice.mode,yearScaleOf(engine.game.state)):''}`:'Checking availability');
 const worth=b&&rebuild&&!rebuild.issue?upgradeWorth(b,'rebuild',yearScaleOf(engine.game.state)):'';
 return <section aria-label="Building upgrade" className="space-y-1 text-xs">
  {growthLine}
  <div className="flex flex-wrap items-center gap-2">
   <GameTooltip title={home?'Add floor':'Rebuild'} description={tip(rebuild)}><button className={button} disabled={busy||!rebuild||!!rebuild.issue} onClick={()=>void run({kind:'begin-era-upgrade',buildingId,mode:'rebuild'})}>{home?'Add floor':'Rebuild'}</button></GameTooltip>
   <select className="min-h-9 rounded-md border border-bronze/40 bg-transparent px-1" aria-label="Extension side" value={side} onChange={e=>setSide(e.target.value as ExtensionSide)}>{(['north','south','east','west'] as const).map(s=><option key={s} value={s}>{s[0].toUpperCase()+s.slice(1)}</option>)}</select>
   <GameTooltip title="Add wing" description={tip(extension)+(!home&&slots>0?' · +1 work slot':'')}><button className={button} disabled={busy||!extension||!!extension.issue} onClick={()=>void run({kind:'begin-era-upgrade',buildingId,mode:'extend',side})}>Add wing</button></GameTooltip>
  </div>
  {worth&&<p className="text-parchment-dim">{home?'Add floor':'Rebuild'}: {worth}</p>}
  {feedback&&<p role="status">{feedback}</p>}
 </section>;
}
