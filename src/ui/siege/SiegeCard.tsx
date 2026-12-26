import {every,stopEvery} from '@/game/restClock';
import {useEffect,useState} from 'react';
import {Castle} from 'lucide-react';
import {DockSlot} from '../hearth/HandleDock';
import type {Engine} from '../../game/engine';
import {siegeCardModel,siegeDeployIssue,costText,type SiegeCardModel} from './siegeModel';
import './siege.css';

/** Riding and siege card: riders (mount, dismount, saddle), siege devices (build with cost and crew, deploy, recall), device state and
 *  damage, breach log, quest strongholds with what a siege would face. A button that cannot work says why beside it.
 *  Renders nothing (no handle at all) when the game keeps no state.siege. "Look there" is hidden in first person. */
function read(engine:Engine|null):SiegeCardModel|null{try{return engine?.game?siegeCardModel(engine.game,!!engine.firstPerson?.active):null;}catch{return null;}}
const pct=(n:number)=>`${Math.round(n*100)}%`;
export function SiegeCard({engine}:{engine:Engine|null}){
 const [m,setM]=useState<SiegeCardModel|null>(()=>read(engine));
 const [target,setTarget]=useState<number|undefined>(undefined),[note,setNote]=useState('');
 useEffect(()=>{const id=every(()=>setM(read(engine)),1000);setM(read(engine));return()=>stopEvery(id);},[engine]);
 if(!m||!engine?.game)return null;
 const g=engine.game,v=m.view,fp=!!engine.firstPerson?.active;
 const refresh=()=>{setM(read(engine));engine.pushHud();};
 const send=async(command:Parameters<Engine['dispatch']>[0])=>{const r=await engine.dispatch(command);setNote(r.reason??'');refresh();};
 const look=(x:number,z:number)=>{engine.focusMinimap(x,z);engine.pushHud();};
 const tgt=target!==undefined&&m.targets.some(t=>t.id===target)?target:m.targets[0]?.id;
 const live=v.devices.filter(d=>d.phase!=='broken');
 const badge=v.incoming.length||v.riders.length+live.length;
 return <DockSlot id="siege" order={6} label="Riding and siege" icon={<Castle size={24}/>} badge={badge} ariaLabel="Show riders and siege devices" title="Riders, saddles, siege devices and strongholds"><div className="hw-siege">
  {v.incoming.length>0&&<div className="hw-siege-row is-warn" role="alert"><b>Siege engines are coming</b>{v.incoming.map(i=><small key={i.id}>{i.name} of another society, {i.metres} m from your building</small>)}</div>}
  <h4>Riders</h4>
  {v.riders.map(r=><div key={r.id} className="hw-siege-row"><b>{r.name}</b><small>{r.saddle?'Saddled':'Bareback'} · skill {pct(r.mastery)} · horse {pct(r.horse)}</small>
   <div className="hw-siege-actions"><button type="button" onClick={()=>send({kind:'siege-order',action:'dismount',unitId:r.id})}>Dismount</button></div></div>)}
  {v.candidates.map(c=><div key={c.id} className="hw-siege-row"><b>{c.name}</b><small>Keeps a horse</small>
   <div className="hw-siege-actions"><button type="button" disabled={!!c.issue} onClick={()=>send({kind:'siege-order',action:'mount',unitId:c.id})}>Mount</button>{c.issue&&<span className="hw-siege-why">{c.issue}</span>}</div></div>)}
  {!v.riders.length&&!v.candidates.length&&<small>Nobody keeps a horse yet. A working horse can be ridden once riding is known.</small>}
  <div className="hw-siege-row"><b>Saddles</b><small>{v.saddles} in store{v.saddleWork?` · ${v.saddleWork} being made`:''} · each takes {v.saddle.cost.leather} leather, {v.saddle.cost.cordage} cordage, {v.saddle.cost.wood} timber</small>
   <div className="hw-siege-actions"><button type="button" disabled={!!v.saddle.issue} onClick={()=>send({kind:'siege-order',action:'saddle',...(v.workshop!==null?{workplaceId:v.workshop}:{})})}>Make a saddle</button>{v.saddle.issue&&<span className="hw-siege-why">{v.saddle.issue}</span>}</div></div>
  <h4>Siege devices</h4>
  {v.devices.map(d=>{const why=d.phase==='ready'?siegeDeployIssue(g,d.id,tgt,m.selected):null;
   return <div key={d.id} className="hw-siege-row"><b>{d.name}</b>
    {d.phase==='building'?<><div className="hw-siege-bar" role="progressbar" aria-valuenow={Math.round(d.progress*100)} aria-valuemin={0} aria-valuemax={100}><i style={{width:pct(d.progress)}}/></div><small>Being built {pct(d.progress)}</small></>
     :<small>{d.phase==='ready'?'Ready':d.phase==='moving'?'On its way':d.phase==='engaged'?'At work':'Wrecked'} · <span className={'hw-siege-state is-'+d.state}>{d.state}</span> (margin {d.margin.toFixed(2)}) · damage {pct(d.damage)} · crew {d.crew}/{d.crewMin}-{d.crewMax}</small>}
    {d.blocked&&<small className="hw-siege-why">{d.blocked}</small>}
    <div className="hw-siege-actions">
     {d.phase==='ready'&&<>{m.targets.length>0&&<select aria-label="Target" value={tgt} onChange={e=>setTarget(Number(e.target.value))}>{m.targets.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select>}
      <button type="button" disabled={!!why} onClick={()=>send({kind:'siege-order',action:'deploy',deviceId:d.id,targetId:tgt})}>Send with selected people</button>{why&&<span className="hw-siege-why">{why}</span>}</>}
     {(d.phase==='moving'||d.phase==='engaged')&&<button type="button" onClick={()=>send({kind:'siege-order',action:'recall',deviceId:d.id})}>Recall</button>}
    </div></div>;})}
  {v.builds.filter(b=>b.shown).map(b=><div key={b.kind} className="hw-siege-row"><b>{b.name}</b><small>{b.note}. {b.against}</small><small>Cost {costText(b.cost)} · crew {b.crewMin}-{b.crewMax}</small>
   <div className="hw-siege-actions"><button type="button" disabled={!!b.issue} onClick={()=>send({kind:'siege-order',action:'build',deviceKind:b.kind,...(v.workshop!==null?{workplaceId:v.workshop}:{})})}>Build</button>{b.issue&&<span className="hw-siege-why">{b.issue}</span>}</div></div>)}
  {note&&<small role="status">{note}</small>}
  {v.advice.length>0&&<><h4>Strongholds</h4>{v.advice.map(a=><div key={a.questId} className="hw-siege-row"><b>{a.title}</b>
   <small>{a.garrison} armed defenders · {a.walls} walls{a.cult?' · a violent cult keeps it':''}</small>
   <small>{a.gates.map(x=>`${x.kind} ${x.open?'known':'not known'}`).join(' · ')}</small>
   {!fp&&<div className="hw-siege-actions"><button type="button" onClick={()=>look(a.x,a.z)}>Look there</button></div>}</div>)}</>}
  {v.breachLog.length>0&&<><h4>Breaches ({v.breaches})</h4>{v.breachLog.map(b=><div key={b.id} className="hw-siege-row"><small>{b.type==='gate'?'Gate':'Wall'} broken by a {b.by} · {Math.round(b.at/60)} min in</small>
   {!fp&&<div className="hw-siege-actions"><button type="button" onClick={()=>look(b.x,b.z)}>Look there</button></div>}</div>)}</>}
  {v.log.length>0&&<><h4>Recent</h4>{v.log.map((e,i)=><small key={i}>{e.text}</small>)}</>}
 </div></DockSlot>;
}
