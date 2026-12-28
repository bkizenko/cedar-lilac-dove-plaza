import{methodRecordTitle}from'../game/methodRecordRules';
import{methodRecords}from'../game/methodRecords';
import{CHARCOAL_RULES}from'../game/charcoal';
import{Hammer,Pause,Play,Package,ChevronDown}from'lucide-react';
import{GameTooltip}from'./GameTooltip';
import{craftingWorkplaceRate}from'../game/crafting';
import{FOOD_NAMES}from'../game/pantry';
import{ITEM_NAMES,PRODUCTION_RECIPES,productionOutputs,productionFoodOutputs,productionRecovery,type ItemKind}from'../game/production';
import{useEffect,useRef,useState}from'react';import type{Engine}from'../game/engine';import{craftSiteReport,type CraftSiteJob}from'../game/craftSiteReport';
import type{EngineDispatchCommand}from'../game/engineDispatch';
export function CraftSiteQueue({engine}:{engine:Engine}){
 const[,setRevision]=useState(0),[feedback,setFeedback]=useState<{text:string;buildingId:number;expires:number}|null>(null),g=engine.game,b=g.state.selBld,report=b?craftSiteReport(g,b):null;
 const mounted=useRef(true),latestRequest=useRef(0),epoch=engine.dispatchEpoch;
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;latestRequest.current++;};},[engine]);
 if(!b||!report||!report.benches&&!report.slots&&!report.jobs.length)return null;
 const batches = (g.state.production?.projects ?? []).filter(project => {
  const phase = project.phase === 'paused' ? project.resumePhase : project.phase;
  return project.workplace === b.id && project.team === b.team &&
    (phase === 'curing' || phase === 'ready');
 });
 const send=async(command:EngineDispatchCommand)=>{
  if(engine.disposed||engine.dispatchEpoch!==epoch)return;
  const request=++latestRequest.current,buildingId=b.id;
  const current=()=>mounted.current&&!engine.disposed&&engine.dispatchEpoch===epoch&&latestRequest.current===request;
  try{const result=await engine.dispatch(command);if(!current()||result.epoch!==engine.dispatchEpoch)return;setFeedback({text:result.reason,buildingId,expires:Date.now()+4000});setRevision(n=>n+1);engine.pushHud();}
  catch(error){if(current())setFeedback({text:error instanceof Error?error.message:'The workplace request could not be completed',buildingId,expires:Date.now()+4000});}
 };
 const run=(job:CraftSiteJob,action:'unload'|'pause'|'resume'=job.paused?'resume':'pause')=>{
  if(job.kind==='armor-repair'){if(action==='unload'||job.actorId===null)return;return send({kind:'armor-repair-control',unitId:job.actorId,action});}
  if(job.kind==='garment-repair'){if(action==='unload'||job.actorId===null)return;return send({kind:'garment-repair-control',unitId:job.actorId,action});}
  return send({kind:'craft-site-control',buildingId:b.id,jobKind:job.kind,projectId:job.projectId,actorId:job.actorId,action});
 };
 return<section className="mt-2 space-y-2 text-xs" aria-label="Selected workplace queue">{!!report.jobs.length&&<h3 className="font-semibold">Work queue · {report.jobs.length}</h3>}
 {!!batches.length&&<details>
  <summary>Workshop inventory</summary>
  {batches.length ? <ul className="space-y-1">{batches.map(project => {
   const recipe = PRODUCTION_RECIPES[project.recipe];
   const phase = project.phase === 'paused' ? project.resumePhase : project.phase;
   const goods = Object.entries(phase === 'ready' ? productionOutputs(project) : recipe.inputs)
    .filter(([, quantity]) => quantity > 0)
    .map(([kind, quantity]) => project.brewing&&kind==='pottery'?(phase==='ready'?'Same held vessel returned':'One held vessel'):`${quantity} ${ITEM_NAMES[kind as ItemKind]}`);
   if (phase === 'ready') for(const[k,n]of Object.entries(productionFoodOutputs(project)))if(n)goods.push(`${Number(n.toFixed(2))} ${FOOD_NAMES[k as keyof typeof FOOD_NAMES]}`);
   if (phase === 'curing') {
    if (project.charcoal) goods.push(`${project.charcoal.woodLogs} logs`);
    if (project.brewing&&recipe.grain>0) goods.push(`${recipe.grain} grain`);
    for (const [kind, quantity] of Object.entries(recipe.foodInputs)) {
     if (quantity > 0) goods.push(`${quantity} ${FOOD_NAMES[kind as keyof typeof FOOD_NAMES]}`);
    }
   }
   return <li key={project.id}>{goods.join(' · ') || recipe.name} · {phase === 'ready' ? 'awaiting pickup' : project.charcoal ? `covered clamp · ${project.charcoal.carbonizeSeconds<CHARCOAL_RULES.carbonizeSeconds?'charring':'cooling'} · charring ${project.charcoal.carbonizeSeconds.toFixed(1)}/${CHARCOAL_RULES.carbonizeSeconds}s · cooling ${project.charcoal.coolingSeconds.toFixed(1)}/${CHARCOAL_RULES.coolingSeconds}s` : project.brewing ? (project.brewing.stage==='malt'?'sprouting grain · vessel and slot held':'fermenting grain brew · vessel and slot held') : project.curds ? 'draining cultured curd' : project.dairy ? 'fermenting in held vessel' : 'drying'}</li>;
  })}</ul> : <p className="text-parchment-dim">No passive batches or goods awaiting pickup.</p>}
 </details>}
 {(report.benches>0||report.slotsReserved>0)&&<GameTooltip title="Workplace capacity" description="Benches are shared. Loaded, passive and ready batches reserve slots; returning batches release them."><p tabIndex={0} className="text-parchment-dim">{[...(report.benches>0?[`${report.benchesReserved} / ${report.benches} benches${report.benchWaiting?` · ${report.benchWaiting} waiting`:''}`]:[]),...(report.slots>0?[`${report.slotsReserved} / ${report.slots} batch slots`]:[]),...(craftingWorkplaceRate(b)>1?[`+${Math.round((craftingWorkplaceRate(b)-1)*100)}% equipment work`]:[])].join(' · ')}</p></GameTooltip>}
 {report.localStore.inputsHeld+report.localStore.outputsWaiting>0&&<GameTooltip title="Local store" description="Goods kept at this workplace: paid inputs staged at the bench and finished goods waiting for a carrier. Bigger buildings hold more."><p tabIndex={0} className="text-parchment-dim">{`Local store · inputs ${report.localStore.inputsHeld}/${report.localStore.inputsCapacity} · output ${report.localStore.outputsWaiting}/${report.localStore.outputsCapacity}${report.localStore.tier!=='small'?` · ${report.localStore.tier} building`:''}${report.localStore.cue==='full'?' · STOCK FULL: waiting for a carrier':report.localStore.cue==='starved'?' · STARVED: inputs missing':''}`}</p></GameTooltip>}
 {(()=>{const list=(o:Partial<Record<ItemKind,number>>)=>Object.entries(o).filter(([,n])=>(n||0)>0).map(([k,n])=>`${n} ${ITEM_NAMES[k as ItemKind]}`).join(' · ');const i=list(report.localStore.stockedInputs),o=list(report.localStore.stockedOutputs);return(i||o)?<p className="text-parchment-dim" aria-label="Stock held at this workplace">{i&&`At bench: ${i}`}{i&&o&&' · '}{o&&`Awaiting carrier: ${o}`}</p>:null;})()}
 <div className="grid gap-2" style={{gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,170px),1fr))'}}>{report.jobs.map(job=>{
 const copper=job.kind==='copper'?g.state.units.find(u=>u.id===job.actorId)?.copperStudy:undefined,copperUnpaid=copper?.version===1&&!copper.paid;
 const phase=copper?.version===1?(copper.paused?'Paused · ':'')+(copper.phase==='loading'?'Awaiting materials at storage · unpaid':copper.phase==='carrying'?'Carrying paid materials to bench':'Testing copper at bench'):job.phase,reason=copperUnpaid&&copper?.paused?'Unpaid trial paused; no materials withdrawn':copper?g.state.units.find(u=>u.id===job.actorId)?.workReason||job.reason:job.reason;
 const project=job.kind==='production'?g.state.production?.projects.find(p=>p.id===job.projectId):undefined,recordWork=project?.methodRecordWork,recorded=recordWork?.kind==='author'?recordWork.source.recipe:recordWork?methodRecords(g).find(r=>r.id===recordWork.recordId)?.source.recipe:undefined;
 const label=recorded?(recordWork?.kind==='author'?`Fire an incised ${methodRecordTitle(recorded).toLowerCase()} method record`:recordWork?.kind==='study'?`Study a physical ${methodRecordTitle(recorded).toLowerCase()} method record`:`${job.label} · recorded ${methodRecordTitle(recorded).toLowerCase()} method`):job.label;
 const percent=Math.min(100,Math.floor(job.progress/Math.max(.001,job.required)*100));
 return <article className="min-w-0 space-y-1 rounded-md border border-parchment/15 p-2" key={job.id} aria-label={label}>
  <div className="flex items-start gap-2"><Hammer size={16} className="mt-0.5 shrink-0 text-bronze" aria-hidden="true"/><strong className="min-w-0 flex-1 font-medium">{label}</strong><span className="text-parchment-dim">{percent}%</span></div>
  <GameTooltip title={phase} description={`${job.actor} · ${reason}`}><span tabIndex={0} className="block max-w-full truncate text-parchment-dim">{phase}</span></GameTooltip>
  <progress className="h-1.5 w-full" aria-label={`${label} work progress`} value={Math.min(job.required,job.progress)} max={job.required}/>
  <p className="truncate text-parchment-dim">{job.actor}</p>
  <div className="flex flex-wrap items-center gap-2">
   {(job.paused||job.canPause)&&<GameTooltip title={copperUnpaid?(job.paused?'Resume trial':'Pause trial'):job.paused?'Resume paid work':'Pause paid work'} description={copperUnpaid?'No inputs withdrawn; resume the journey to storage.':job.kind==='armor-repair'?'Same armor remains carried with its paid repair progress. Pausing releases the tailor slot and hands.':job.kind==='garment-repair'?'Original garment and paid repair progress stay with the owner. Pausing releases the tailor slot and hands.':'Paid materials and completed work remain with this batch.'}><button type="button" aria-label={copperUnpaid?(job.paused?'Resume trial':'Pause trial'):job.paused?'Resume paid work':'Pause paid work'} className="flex items-center gap-1 rounded border border-bronze/40 px-2 py-1" disabled={!!g.state.ended} onClick={()=>run(job)}>{job.paused?<Play size={11} aria-hidden="true"/>:<Pause size={11} aria-hidden="true"/>}{job.paused?'Resume':'Pause'}</button></GameTooltip>}
   {job.kind==='armor-repair'&&job.actorId!==null&&<button type="button" aria-label="Cancel armor repair" title="Same armor stays carried; paid cloth and cordage are not refunded" className="rounded border border-bronze/40 px-2 py-1" disabled={!!g.state.ended} onClick={()=>send({kind:'armor-repair-control',unitId:job.actorId!,action:'cancel'})}>Cancel repair</button>}
   {job.kind==='garment-repair'&&job.actorId!==null&&<button type="button" aria-label="Cancel garment repair" title="Return the original garment unchanged; paid patch and cordage are not refunded" className="rounded border border-bronze/40 px-2 py-1" disabled={!!g.state.ended} onClick={()=>send({kind:'garment-repair-control',unitId:job.actorId!,action:'cancel'})}>Cancel repair</button>}
   {job.canUnload&&<GameTooltip title="Unload batch at cache" description="Carry the paid inputs to storage and free this worker. The same paid batch can be resumed later."><button type="button" aria-label="Unload batch at cache" className="flex items-center gap-1 rounded border border-bronze/40 px-2 py-1" disabled={!!g.state.ended} onClick={()=>run(job,'unload')}><Package size={11} aria-hidden="true"/>Store batch</button></GameTooltip>}
   {job.kind==='production'&&g.state.production?.projects.some(p=>p.id===job.projectId&&productionRecovery(p)&&p.phase==='paused')&&<button type="button" className="rounded border border-bronze/40 px-2 py-1" onClick={()=>send({kind:'dairy-clean',projectId:job.projectId!})}>{g.state.production?.projects.some(p=>p.id===job.projectId&&p.curds)?'Clean and recover tools':'Clean and recover vessel'}</button>}
   {job.kind==='production'&&g.state.production?.projects.some(p=>p.id===job.projectId&&(p.dairy||p.curds||p.brewing))&&<button type="button" className="rounded border border-bronze/40 px-2 py-1" onClick={()=>send({kind:'dairy-discard',projectId:job.projectId!})}>{g.state.production?.projects.some(p=>p.id===job.projectId&&productionRecovery(p))?(g.state.production?.projects.some(p=>p.id===job.projectId&&p.curds)?'Discard tools permanently':'Discard vessel permanently'):(g.state.production?.projects.some(p=>p.id===job.projectId&&p.curds)?'Discard curd batch; keep tools for cleaning':g.state.production?.projects.some(p=>p.id===job.projectId&&p.brewing)?'Discard grain batch; keep vessel for cleaning':'Discard milk; keep vessel for cleaning')}</button>}
  </div>
  <details><summary className="flex cursor-pointer items-center gap-1 text-parchment-dim"><ChevronDown size={11} aria-hidden="true"/>Details</summary><div className="mt-1 space-y-1">
   <p>{job.progress.toFixed(1)} / {job.required} {job.progressUnit||'work seconds'}</p><p>{reason}</p>{job.details&&<p>{job.details}</p>}
   {job.cacheLocation&&<><p>{job.cacheLocation.name}{job.cacheLocation.contents&&` · ${job.cacheLocation.contents}`}</p><button type="button" className="rounded border border-bronze/40 px-2 py-1" onClick={()=>{const cache=job.cacheLocation!;engine.focusMinimap(cache.x,cache.z);engine.canvas?.focus();}}>Show cache on map</button></>}
  </div></details>
 </article>;
 })}</div>

 {feedback&&Date.now()<feedback.expires&&feedback.buildingId===b.id&&<p role="status">{feedback.text}</p>}
 </section>;
}
