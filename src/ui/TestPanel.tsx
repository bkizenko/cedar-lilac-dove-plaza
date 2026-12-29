import {strengths,type Strength} from '../game/civs/landing';
import{commandExecutionDiagnostics}from'../game/commandExecution';
import {useEscapeClose} from './hearth/escapeStack';
import {useLifecycleAction} from './useLifecycleAction';
import {hasTestLabSave} from '../game/save';
import {VillageSaveButton} from './VillageSaveButton';
import{herdWaterAccounting}from'../game/penWater';
import {supplyAccounting} from '../game/simulationEvents';
import {workAllocationDiagnostics} from '../game/workAllocation';
import {nextLabMapSize,nextFrontierSize} from '../game/frontier';
import {WorldSetup} from './WorldSetup';
import {memo,useEffect,useMemo,useRef,useState} from 'react';
import type {Engine} from '../game/engine';
import type {TestAction} from '../game/testing';
import type {EngineDispatchCommand} from '../game/engineDispatch';
import {terrainMetrics} from '../game/terrainMetrics';
import {commandDiagnostics} from '../game/commandGateway';
import {AGE_NAMES} from '../game/ladder/industry';
import {PROVINCE_PROFILES} from '../game/ecologicalProvinces';
type Game=Engine['game'];
/** Opening the lab must stay cheap. The measurement sections are memoised on their inputs, drawn one tick after the dialog
 *  opens, and the live counters refresh once a second instead of on every HUD push. */
const LandscapeSections=memo(function LandscapeSections({g}:{g:Game;world:Game["world"]}){
 const terrain=useMemo(()=>terrainMetrics(g.world),[g.world]),scenery=g.world.scenery;
 return <>
 <fieldset><legend>Landscape measurements</legend>
 <p>Seed {g.state.seed} · generation {g.state.worldgenVersion??1}</p>
 <p>Land {Math.round(terrain.landFraction*100)}% · gentle ground {Math.round(terrain.gentleFraction*100)}% · rolling terrain {Math.round(terrain.rollingFraction*100)}%</p>
 {scenery?<><p>Starting beauty {scenery.player.score.toFixed(1)}/100 · suitable-site average {scenery.mean.toFixed(1)} · percentile {Math.round(scenery.playerPercentile*100)}</p>
 <p>Water {Math.round(scenery.player.water*100)} · relief {Math.round(scenery.player.relief*100)} · outlook {Math.round(scenery.player.outlook*100)} · contrast {Math.round(scenery.player.contrast*100)}</p>
 <p>All dry terrain: {scenery.dryLandMean.toFixed(1)}/100 across {scenery.dryLandSampleCount} samples · target {scenery.playerAboveAverage?'met':'unavailable on this seed'}</p>
 <p>{scenery.candidateCount} suitable sites · beauty range {scenery.minimum.toFixed(1)}–{scenery.maximum.toFixed(1)}. Higher scores reflect more varied landscape composition.</p></>:<p>Scenery measurements are available in new worlds. This village retains its original terrain.</p>}
 </fieldset>
 {g.world.landscape&&<fieldset><legend>Landscape composition</legend><p>{g.world.landscape.substantialLandmassCount} substantial landmasses · {g.world.landscape.dramaticRegionCount} dramatic regions</p><p>{g.world.landscape.regions.map((r,i)=>`Region ${i+1}: ${r.designedReliefMeters.toFixed(0)} m designed relief, ${r.drainageLengthMeters.toFixed(0)} m drainage${r.dramatic?', dramatic':''}`).join(' · ')}</p></fieldset>}
 {g.world.variety&&<fieldset><legend>Land and settlement survey</legend><p>{g.world.variety.mode.replaceAll('-',' ')} · {(g.world.variety.largestLandmassShare*100).toFixed(0)}% of land in the largest region · {g.world.variety.edgeContactMeters.toFixed(0)} m of dry map edges · {g.world.variety.dryCornerCount} dry corners</p>{g.world.variety.landmasses.filter(p=>p.areaSquareMeters>=18000).map((p,i)=><p key={p.id}>Landmass {i+1}: {(p.areaSquareMeters/1000000).toFixed(2)} km² · {p.townSites.length} surveyed town sites · {p.startingTownCount} starting camps</p>)}</fieldset>}
 {g.world.ecology&&<fieldset><legend>Biomes and geographical features</legend>{g.world.ecology.metrics.regions.map(p=><p key={p.kind}>{PROVINCE_PROFILES[p.kind].name}: {(p.largestConnectedAreaSquareMeters/10000).toFixed(1)} connected hectares · mean elevation {p.meanElevationMeters.toFixed(0)} m</p>)}<p>Physical features: {[...new Set((g.world.features??[]).map(f=>f.kind.replaceAll('-',' ')))].join(', ')}.</p><p>{g.world.rivers.length} river courses · {g.world.waterBodies?.filter(b=>b.kind==='lake').length??0} lakes · {g.world.waterfalls?.length??0} waterfalls</p></fieldset>}
 </>;
});
function Diagnostics({g}:{g:Game}){
 const [tick,setTick]=useState(0);
 useEffect(()=>{const id=globalThis.setInterval(()=>setTick(n=>n+1),1000);return()=>globalThis.clearInterval(id);},[]);
 // eslint-disable-next-line react-hooks/exhaustive-deps
 const {execution,commands,jobs,supplies,herdWater}=useMemo(()=>({execution:commandExecutionDiagnostics(g),commands:commandDiagnostics(g),jobs:workAllocationDiagnostics(g),supplies:supplyAccounting(g),herdWater:herdWaterAccounting(g)}),[g,tick]);
 return <>
 <fieldset><legend>Supply accounting</legend><p>Food received {supplies.foodReceived.toFixed(1)} · eaten {supplies.foodConsumed.toFixed(1)} · spoiled {supplies.foodSpoiled.toFixed(1)}</p><p>Cargo delivered: {Object.entries(supplies.cargoDelivered).map(([kind,n])=>`${kind} ${n.toFixed(1)}`).join(' · ')}</p><p>Measured since accounting began. Food receipt and cargo delivery can describe the same goods; do not add those totals together.</p></fieldset>
 {g.state.survivalVersion===1&&<fieldset><legend>Herd water accounting</legend><p>Communal transfer: −{herdWater.withdrawn.toFixed(2)} L fetched + {herdWater.returned.toFixed(2)} L returned = {herdWater.communalNetTransferLiters.toFixed(2)} L net stock change.</p><p>Herd: {herdWater.stored.toFixed(2)} L stored · {herdWater.carried.toFixed(2)} L carried · {herdWater.consumed.toFixed(2)} L drunk · {herdWater.lost.toFixed(2)} L lost · balance error {herdWater.balanceErrorLiters.toFixed(6)} L.</p><p>These are physical transfers, separate from resident drinking and fresh water collected. An absolute communal-water error requires a recorded opening stock and all other carried mission water; it is not inferred here.</p></fieldset>}
 <fieldset><legend>Job ownership</legend><p>{jobs.activeJobs} active tree jobs · {jobs.ownershipConflicts} ownership conflicts · {jobs.reservations.failures} reservation failures</p><p>Tree gathering uses atomic worker and workplace claims. Other job families are still being migrated.</p></fieldset>
 <fieldset><legend>Command measurements</legend><p>Eligibility: {commands.attempted} assessed · {commands.accepted} eligible · {commands.rejected} refused. Eligibility is not execution.</p>
 <p>Actual dispatch: {execution.issued} issued · {execution.completed} completed milestones · {execution.active} tracked. {execution.blockedCommandSeconds.toFixed(2)} blocked command-seconds · {execution.waitingCommandSeconds.toFixed(2)} normal waiting command-seconds; simultaneous commands are counted separately.</p>
 <p>Ownership requests: {execution.ownership.attempted} · {execution.ownership.succeeded} explicit handovers succeeded · {execution.ownership.denied} denied · {execution.ownership.unexpectedDisplacements} unexpected executor replacements. Reservation failures: {execution.ownership.reservationFailures}.</p>
 {Object.entries(execution.blockedByReason).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([reason,seconds])=><p key={reason}>{reason.replaceAll('_',' ')}: {seconds.toFixed(2)} simulation seconds</p>)}
 {Object.entries(execution.waitingByReason).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([reason,seconds])=><p key={reason}>{reason.replaceAll('_',' ')}: {seconds.toFixed(2)} normal waiting seconds</p>)}
 {execution.recent.slice(-5).reverse().map(o=><p key={o.id}>Resident {o.actorId} · {o.kind} · {o.status}: execution {o.executionLatencySeconds===null?'not observed':`${o.executionLatencySeconds.toFixed(3)} s after issue`} · useful work {o.firstUsefulAt===null?'not observed':`${(o.firstUsefulAt-o.issuedAt).toFixed(3)} s`} · {o.blockedCommandSeconds.toFixed(2)} s blocked{ o.completion?` · ${o.completion.replaceAll('_',' ')}`:''}</p>)}
 <p>{execution.resetPolicy} Motion, useful work and completion are distinct. Gathering completes one delivered-load milestone, not a lifetime job. Ordinary resource work, new structures and paid production are supported. Fields, planting, hunting, store tending and other domain commands are untraced. Latest128 traces retained.</p></fieldset>
 </>;
}
/** Frame meter: real numbers from the running renderer, refreshed once a second. Read-only; nothing here changes the game or a setting. */
function FrameMeter({engine}:{engine:Engine}){
 const [,setTick]=useState(0);
 useEffect(()=>{const id=globalThis.setInterval(()=>setTick(n=>n+1),1000);return()=>globalThis.clearInterval(id);},[]);
 const f=engine.profile.presentation.report(240),r=engine.view.renderReport(),fps=f.fps;
 return <fieldset><legend>Frame meter</legend>
 <p>{f.samples?`${fps.toFixed(1)} FPS · median ${f.medianMs.toFixed(1)} ms · p95 ${f.p95Ms.toFixed(1)} ms · p99 ${f.p99Ms.toFixed(1)} ms · ${f.samples} draws`:'Collecting frames…'}</p>
 <p>{r.calls} draw calls · {r.triangles.toLocaleString()} triangles</p>
 <p>Render scale {(r.renderScale*100).toFixed(0)}% · pixel ratio {r.pixelRatio.toFixed(2)}{r.groundTotal?` · ground drawn ${(100*r.groundDrawn/r.groundTotal).toFixed(0)}% (explored only)`:''}</p>
 <p>Smooth is a median near 16.7 ms on a 60 Hz screen. Render scale drops by itself when the median stays over 20 ms and returns when frames recover.</p>
 </fieldset>;
}
function Deferred({children}:{children:React.ReactNode}){
 const [on,setOn]=useState(false);
 useEffect(()=>{const id=globalThis.setTimeout(()=>setOn(true),0);return()=>globalThis.clearTimeout(id);},[]);
 return on?<>{children}</>:null;
}
export const TestPanel=memo(TestPanelBody,(a,b)=>a.engine===b.engine);
function TestPanelBody({engine,close}:{engine:Engine;close:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),[,refresh]=useState(0);
 useEscapeClose(close);
 useEffect(()=>{dialog.current?.showModal();return()=>dialog.current?.close();},[]);
 const [saveStatus,setSaveStatus]=useState("");
 const [strength,setStrength]=useState<Strength>('Random'),[count,setCount]=useState(1),[landing,setLanding]=useState(''),[busy,setBusy]=useState(false);
 const lifecycle=useLifecycleAction(engine);
 const g=engine.game;
 const send=async(command:EngineDispatchCommand)=>{
  setBusy(true);
  try{
   const result=await engine.dispatch(command);
   setSaveStatus(result.reason);
   if(result.accepted&&command.kind==='world-age')engine.view.rebuild(engine.game);
   if(result.accepted&&command.kind==='world-action'&&command.action==='ferry'){
    const b=engine.game.state.selBld;if(b){engine.view.look.x=b.x;engine.view.look.z=b.z;}
   }
   engine.pushHud();refresh(n=>n+1);
  }catch{setSaveStatus('Could not update village');}finally{setBusy(false);}
 };
 const legacy=(automatic:boolean)=>void lifecycle.run(async()=>{
  if(!engine.game.testMode&&!await engine.startTestSession())return 'Could not secure your village';
  return engine.loadTestSession(automatic);
 },message=>{setSaveStatus(message);refresh(n=>n+1);});
 return <dialog ref={dialog} className="play-guide test-panel" onCancel={close}>
 <header><div><h2>Test lab</h2></div><button onClick={close} aria-label="Close test lab">×</button></header>
 <fieldset disabled={busy||lifecycle.busy}>
 <p className="test-notice">{g.testMode?"Legacy save":"Changes apply to this village. Save first to keep a copy."}</p>
 <fieldset className="test-ages"><legend>Age</legend><div className="test-actions">
 <button disabled={busy||g.tribe(0).age<=0} onClick={()=>void send({kind:'world-age',age:g.tribe(0).age-1})}>◀ Back one age</button>
 <select aria-label="Age" value={g.tribe(0).age} onChange={e=>void send({kind:'world-age',age:Number(e.target.value)})}>{AGE_NAMES.map((a,i)=><option key={a} value={i}>{a}</option>)}</select>
 <button disabled={busy||g.tribe(0).age>=10} onClick={()=>void send({kind:'world-age',age:g.tribe(0).age+1})}>Next age ▶</button>
 <button disabled={busy} onClick={()=>void send({kind:'world-action',action:'town'})}>Build this age's town</button></div>
 {saveStatus&&<p role="status">{saveStatus}</p>}</fieldset>
 <fieldset><legend>Land civilizations</legend><div className="test-actions">
 <select aria-label="Strength" value={strength} onChange={e=>setStrength(e.target.value as Strength)}>{strengths.map(s=><option key={s}>{s}</option>)}</select>
 <select aria-label="Civilizations" value={count} onChange={e=>setCount(+e.target.value)}>{[1,2,3,4,5,6,7,8].map(n=><option key={n} value={n}>{n}</option>)}</select>
 <button disabled={busy} onClick={async()=>{setBusy(true);try{const r=await engine.dispatch({kind:'world-civs',strength,count});setLanding(r.reason);engine.pushHud();}catch{setLanding('Landing failed')}finally{setBusy(false)}}}>Land now</button></div>
 <p role="status">{landing}</p>
 {g.state.civs?.records.map(r=><small key={r.team}>{g.tribe(r.team)?.name} · {r.phase} · {g.popNow(r.team)} people<br/></small>)}
 </fieldset>
 <fieldset><legend>Village saves and map size</legend>
 <p>Autosaves keep your manual save intact.</p>
 <div className="test-actions">
 <VillageSaveButton engine={engine} onResult={setSaveStatus}/>
 {hasTestLabSave()&&<button onClick={()=>legacy(false)}>Open legacy save</button>}
 {hasTestLabSave(undefined,true)&&<button onClick={()=>legacy(true)}>Open legacy autosave</button>}
 <button disabled={lifecycle.busy||!nextFrontierSize(g.state)} title={g.state.labCropFrom?"Return to your original village to expand the map":undefined} onClick={()=>void lifecycle.run(()=>engine.expandMap(),message=>{setSaveStatus(message);refresh(n=>n+1);})}>Expand map</button>
 <button disabled={lifecycle.busy||!nextLabMapSize(g.state)} title="Keep the central terrain and all occupied settlements" onClick={()=>void lifecycle.run(()=>engine.shrinkMap(),message=>{setSaveStatus(message);refresh(n=>n+1);})}>Shrink map</button>
 </div>
 {(saveStatus||lifecycle.error)&&<p role="status">{lifecycle.error||saveStatus}</p>}
 </fieldset>
 <Deferred><WorldSetup engine={engine}/><LandscapeSections g={g} world={g.world}/></Deferred>
 <fieldset><legend>World</legend><label><input type="checkbox" checked={g.revealMap} onChange={e=>void send({kind:'world-reveal',enabled:e.target.checked})}/> Reveal the whole map</label>
 <label>Weather<select value={g.state.weather} onChange={e=>void send({kind:'world-weather',weather:e.target.value as typeof g.state.weather})}>{['clear','rain','storm','mist','golden','frost','drought','flood'].map(w=><option key={w}>{w}</option>)}</select></label>
 <label>Scheduled raids<select value={g.state.conflict} onChange={e=>void send({kind:'world-conflict',conflict:e.target.value as typeof g.state.conflict})}>{['quiet','balanced','dangerous'].map(w=><option key={w}>{w}</option>)}</select></label></fieldset>
 <FrameMeter engine={engine}/>
 <Deferred><Diagnostics g={g}/></Deferred>
 <fieldset><legend>Village</legend><div className="test-actions">{([['supplies','Add supplies & seeds'],['weapons','Add weapons'],['heal','Heal & rest people'],['cultivation','Unlock crops'],['finish','Complete construction'],['raid','Land a sea raid'],['transport','Try canoe & pack goat'],['ferry','Try passenger ferry']] as [TestAction,string][]).map(([action,label])=><button key={action} onClick={()=>void send({kind:'world-action',action})}>{label}</button>)}</div></fieldset>
 <fieldset><legend>Relations</legend>{g.state.tribes.filter(t=>t.id!==0&&t.id!==3&&t.alive).map(t=><div className="test-relation" key={t.id}><span>{t.name}</span><button aria-pressed={t.hostile} onClick={()=>void send({kind:'world-relations',team:t.id,hostile:true})}>War</button><button aria-pressed={!t.hostile} onClick={()=>void send({kind:'world-relations',team:t.id,hostile:false})}>Peace</button></div>)}</fieldset>
 {g.testMode&&<> <button className="test-primary" disabled={lifecycle.busy} onClick={()=>void lifecycle.run(()=>engine.promoteTestSession(),message=>{setSaveStatus(message);if(!engine.game.testMode)close();})}>Make this a campaign</button>
 <button disabled={lifecycle.busy} onClick={()=>void lifecycle.run(()=>engine.endTestSession(),close)}>Return to my village</button>
 </>}</fieldset>
 </dialog>;
}
