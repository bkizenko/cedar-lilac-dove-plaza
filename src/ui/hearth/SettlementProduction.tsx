import {useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {Factory,LocateFixed} from 'lucide-react';
import type {Engine} from '@/game/engine';
import type {EngineDispatchCommand} from '@/game/engineDispatch';
import {PRODUCTION_RECIPES,productionRecovery} from '@/game/production';
import {craftSiteReport} from '@/game/craftSiteReport';
import {fieldProductionSummary} from '@/game/productionReport';
import {canWaitForBatch,stockForOrder,type Plan} from '@/game/batchOrders';
import {yearSecondsOf} from '@/game/calendarPacing';
import {settlementSkillCard} from '@/game/settlementSkills';
import {useOwnerReadModels} from '../useOwnerReadModels';
import {bldIcon} from './icons';
import {productionDistricts,taskControl,siteChoices,cancelBatch,type Worksite} from './settlementProductionModel';
import {PrepareHides} from '../PrepareHides';
import {TownExchange} from './TownExchange';
import './settlementProduction.css';

function TownSkills({engine,hallId}:{engine:Engine;hallId:number}){
 const g=engine.game,card=useMemo(()=>settlementSkillCard(g,hallId),[g,g.state,hallId,Math.floor(g.state.time)]);
 if(!card.natural)return null;
 return <details className="hw-production-skills">
  <summary>Local skills · Quick to learn {card.natural}</summary>
  {!card.rows.length&&<p>Deliver the first locally made batch to start building skill.</p>}
  {card.rows.map(r=><div key={r.id}><div><b>{r.label}</b> · {r.word} · {r.batches} {r.batches===1?'batch':'batches'}</div>
   <progress aria-label={r.label+' practice'} value={r.pct} max={100}/>{r.bonus>0&&<strong>+{r.bonus}% speed</strong>}</div>)}
 </details>;
}
/** Nobody knows a hearth by its number in the books: they are counted by kind, and only where there is more than one. */
function siteNames(rows:readonly Worksite[]){const of=new Map<string,Worksite[]>();for(const r of rows){const k=r.district+'|'+r.name;of.set(k,[...of.get(k)??[],r]);}const out=new Map<number,string>();for(const list of of.values())list.sort((a,b)=>a.b.id-b.b.id).forEach((r,i)=>out.set(r.b.id,list.length>1?`${r.name} ${i+1}`:r.name));return out;}
/** Why an order cannot be given: a craft still to be learnt is another matter than a missing log. */
const unlearnt=(why:string|null|undefined)=>!!why&&/must be learned|learned and proven|nobody here can do|not known|Age/.test(why);
type Send=(command:EngineDispatchCommand)=>void;
function Schedule({command,busy,save,reserve}:{command:Extract<EngineDispatchCommand,{kind:'begin-production'}>;busy:boolean;save:Send;reserve:boolean}){
 const [mode,setMode]=useState<Plan['mode']>('batches'),[amount,setAmount]=useState('5'),[priority,setPriority]=useState(1);
 const count=mode==='continuous'?1:Number(amount);
 return <details className="hw-production-plan">
  <summary>Set quantity or repeat</summary>
  <div>
   <label>Order<select value={mode} onChange={e=>setMode(e.target.value as Plan['mode'])}>
    <option value="batches">Make batches</option>{reserve&&<option value="reserve">Keep in empire stock</option>}<option value="continuous">Continuous</option>
   </select></label>
   {mode!=='continuous'&&<label>{mode==='batches'?'Batches':'Target stock'}
    <input type="number" min={1} max={9999} step={1} value={amount} onChange={e=>setAmount(e.target.value)}/>
   </label>}
   <label>Priority<select value={priority} onChange={e=>setPriority(+e.target.value)}>
    <option value={0}>Low</option><option value={1}>Normal</option><option value={2}>High</option>
   </select></label>
   <button type="button" disabled={busy||!Number.isInteger(count)||count<1||count>9999} onClick={()=>save({...command,plan:{mode,amount:count,priority}})}>Set plan</button>
  </div>
 </details>;
}
function SiteWork({engine,site,send,busy}:{engine:Engine;site:Worksite;send:Send;busy:boolean}){
 const g=engine.game,b=site.b,report=craftSiteReport(g,b);
 const [key,choose]=useState('');
 const choices=siteChoices(g,b);
 const query=choices.some(r=>r.recipe)?{kind:'recipe-issues' as const,workplaceId:b.id}:null;
 const read=useOwnerReadModels(engine,query?[query]:[]),check=read(query);
 const whyNot=(r:(typeof choices)[number])=>r.recipe?check.model?.issues.find(row=>row.recipe===r.recipe)?.issue??null:r.issue;
 const now=choices.filter(r=>!whyNot(r)),later=choices.filter(r=>whyNot(r)&&!unlearnt(whyNot(r))),unknown=choices.filter(r=>unlearnt(whyNot(r)));
 const pick=choices.find(r=>r.key===key)??now[0]??later[0]??choices[0];
 const admission=check.model?.issues.find(row=>row.recipe===pick?.recipe);
 const issue=pick?.recipe?(admission?admission.issue:check.issue||'This recipe is unavailable.'):pick?.issue;
 const wait=!!pick?.recipe&&canWaitForBatch(issue);
 const locked=busy||!!issue&&!wait;
 const storage=report?.localStore;
 const capacity=report&&[report.benches&&`${report.benchesReserved} of ${report.benches} benches taken`,report.slots&&`${report.slotsReserved} of ${report.slots} places taken`,
  storage?.outputsWaiting&&`${storage.outputsWaiting} to be carried away`].filter(Boolean).join(' · ');
 return <>
  {!!capacity&&<p>{capacity}</p>}
  {b.type==='butcher'&&<PrepareHides engine={engine} yard={b}/>}
  {report?.jobs.map(j=>{
   const command=taskControl(b.id,j),percent=Math.min(100,Math.max(0,Math.floor(j.progress/Math.max(.001,j.required)*100)));
   return <div className="hw-production-task" key={j.id}>
    <div><b>{j.label}</b> · {j.phase} · {percent}%
     <progress value={percent} max={100} aria-label={j.label+' progress'}/>
     <p>{j.actor}</p>{j.reason&&!j.reason.startsWith(j.label)&&<p>{j.reason}</p>}
    </div>
    {command&&<button disabled={busy} type="button" aria-label={(j.paused?'Resume ':'Pause ')+j.label} onClick={()=>send(command)}>{j.paused?'Resume':'Pause'}</button>}
   </div>;
  })}
  {site.batches.map((o,i)=>{
   const n=o.plan?.amount,label=PRODUCTION_RECIPES[o.recipe].name;
   const note=!o.plan?'Queued':o.plan.mode==='continuous'?'Continuous':o.plan.mode==='reserve'?`Keep ${n} in empire stock`:`${n} batches left`;
   return <div key={`b${i}`} className="hw-production-task"><div><b>{label}</b><p>{note}{o.plan&&' · '+['Low','Normal','High'][o.plan.priority]+' priority'}</p></div>
    <button disabled={busy} type="button" aria-label={`${o.plan?'Stop':'Cancel'} ${label}`} onClick={()=>send(cancelBatch(o))}>{o.plan?'Stop plan':'Cancel'}</button></div>;
  })}
  {site.gear.map((o,i)=>{
   const name=choices.find(r=>r.key===o.kind)?.name??o.kind;
   return <div key={`e${i}`} className="hw-production-task"><div><b>{name}</b><p>{o.repeat?'↻ '+(o.reason||'Keeps going'):o.reason||'Queued'}</p></div>
    <button disabled={busy} type="button" aria-label={'Cancel '+name} onClick={()=>send({kind:'equipment-order',workplaceId:b.id,item:o.kind,cancel:true})}>Cancel</button></div>;
  })}
  {pick&&<div className="hw-production-order">
   <label>New order<select disabled={busy} value={pick.key} onChange={e=>choose(e.target.value)}>
    {([['Can be made now',now],['Something is missing',later],['Not learnt yet',unknown]] as const).map(([label,rows])=>rows.length>0&&<optgroup key={label} label={label}>{rows.map(row=><option key={row.key} value={row.key}>{row.name}</option>)}</optgroup>)}
   </select></label>
   <button className="hw-production-go" type="button" disabled={locked} onClick={()=>send(pick.command)}>{wait?'Queue':'Order'}</button>
   <p>{pick.cost}{pick.result&&<> → {pick.result}</>}{pick.benefit&&<strong> · {pick.benefit}</strong>}</p>
   {issue&&<p>{issue}</p>}
   {pick.command.kind==='begin-production'&&!site.batches.some(o=>o.recipe===pick.recipe&&o.plan)&&
    <Schedule key={pick.key} command={pick.command} busy={locked} save={send} reserve={stockForOrder(g,pick.command.recipe)!==null}/>}
  </div>}
 </>;
}

function Workplace({engine,site,name,onChooseSite,refresh}:{engine:Engine;site:Worksite;name:string;onChooseSite:()=>void;refresh:()=>void}){
 const [feedback,say]=useState(''),[rejected,markRejected]=useState(false),[busy,setBusy]=useState(false),pending=useRef(false),mounted=useRef(true);
 const b=site.b,epoch=engine.dispatchEpoch;
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 const current=()=>mounted.current&&!engine.disposed&&engine.dispatchEpoch===epoch;
 async function send(command:EngineDispatchCommand){
  if(!current()||pending.current)return;
  pending.current=true;setBusy(true);say('');
  try{
   const result=await engine.dispatch(command,{selectedUnitIds:[],selectedBuildingId:b.id});
   if(current()&&result.epoch===epoch){markRejected(!result.accepted);say(result.reason);refresh();}
  }catch{if(current()){markRejected(true);say('The workplace could not update this order.');}}
  finally{pending.current=false;if(current())setBusy(false);}
 }
 return <div className="hw-production-site">
  <div className="hw-production-head">
   <div><h4>{name}</h4><p>{site.district}</p></div>
   {!engine.firstPerson?.active&&<button type="button" onClick={()=>{if(current()){onChooseSite();engine.focusMinimap(b.x,b.z);engine.pushHud();}}}><LocateFixed size={20} aria-hidden="true"/> Locate</button>}
  </div>
  {b.type==='farm'?<p>{fieldProductionSummary(engine.game,b)}</p>:<SiteWork engine={engine} site={site} send={send} busy={busy||!!engine.game.state.ended}/>}
  {feedback&&<p role="status" data-rejected={rejected}>{feedback}</p>}
 </div>;
}

export function SettlementProduction({engine,onChooseSite,children,initialHallId=null,lockedHall=false}:{engine:Engine;onChooseSite:()=>void;children?:ReactNode;initialHallId?:number|null;lockedHall?:boolean}){
 const [hallId,setHallId]=useState<number|null>(initialHallId),[siteId,setSiteId]=useState<number|null>(null);
 const g=engine.game,epoch=engine.dispatchEpoch,[revision,bump]=useState(0);
 const view=useMemo(()=>productionDistricts(g,hallId),[g,g.state,hallId,epoch,revision,g.state.buildings.length,Math.floor(g.state.time*2),g.state.batchOrders?.length,g.state.equipmentOrders?.length,g.state.production?.projects.length]);
 const district=view.districts.find(d=>d.id===hallId);
 useEffect(()=>{if(hallId!==null&&!district){setHallId(null);setSiteId(null);}},[district,hallId]);
 const site=view.rows.find(r=>r.b.id===siteId)??view.rows[0];
 const names=useMemo(()=>siteNames(view.rows),[view]),busySites=view.rows.filter(s=>s.active||s.paused||s.gear.length||s.batches.length),quiet=view.rows.filter(s=>!busySites.includes(s));
 const button=(s:Worksite)=><button key={s.b.id} type="button" aria-pressed={site?.b.id===s.b.id} onClick={()=>setSiteId(s.b.id)}>
  {bldIcon(s.b.type,24)}<span>{names.get(s.b.id)}
   <small>{hallId===null&&view.districts.length>1?s.district+' · ':''}{[s.active&&s.active+' at work',s.paused&&s.paused+' stopped',(s.gear.length+s.batches.length)&&s.gear.length+s.batches.length+' waiting'].filter(Boolean).join(' · ')||'Nothing to do'}</small>
  </span>
 </button>;
 // Keep the open workshop stable when a job starts, pauses or finishes.
 const selected=site?.b.id;
 useEffect(()=>{if(selected!==undefined&&selected!==siteId)setSiteId(selected);},[selected,siteId]);
 return <>
  {!site&&!district&&hallId===null&&children}
  <section className="hw-production" aria-label="Settlement production" hidden={!site&&!district&&!view.history.length}>
   <header><h3><Factory aria-hidden="true" size={24}/> Workplaces</h3>
    {!lockedHall&&<select aria-label="Production area" value={hallId??'empire'} onChange={e=>{setHallId(e.target.value==='empire'?null:+e.target.value);setSiteId(null);}}>
     <option value="empire">All towns</option>
     {view.districts.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}
    </select>}
   </header>
   {view.active+view.queued+view.paused>0&&<div className="hw-production-counts">
    {[[view.active,'At work'],[view.queued,'Waiting'],[view.paused,'Stopped']].filter(([n])=>n).map(([n,label])=><div key={label}><b>{n}</b> {label}</div>)}
   </div>}
   {site?<div className="hw-production-layout">
    <div className="hw-production-sites" role="group" aria-label="Workplaces">
     {busySites.map(button)}
     {busySites.length&&quiet.length>3?<details open={quiet.some(s=>s.b.id===siteId)||undefined}><summary>Nothing to do · {quiet.length}</summary>{quiet.map(button)}</details>:quiet.map(button)}
    </div>
    <Workplace key={`${epoch}-${site.b.id}`} engine={engine} site={site} name={names.get(site.b.id)??site.name} onChooseSite={onChooseSite} refresh={()=>bump(r=>r+1)}/>
   </div>:<p>Finish a hearth, workshop or field to begin production here.</p>}
   {view.history.length>0&&<details>
    <summary>Made lately · {view.history.length}</summary>
    <ol>{view.history.map(({site:s,project:p})=><li key={p.id}>
     {p.finished!==undefined&&<b>Y{Math.floor(p.finished/yearSecondsOf(g.state))+1} · </b>}
     {productionRecovery(p)?'Recovered tools after spoilage':PRODUCTION_RECIPES[p.recipe].name} · {names.get(s.b.id)??s.name}{hallId===null?' · '+s.district:''}
    </li>)}</ol>
   </details>}
   {district&&<TownSkills engine={engine} hallId={district.id}/>}
  </section>
  {district?<TownExchange key={district.id} engine={engine} hallId={district.id} onLocate={onChooseSite}/>:hallId===null&&!!site&&children}
 </>;
}
