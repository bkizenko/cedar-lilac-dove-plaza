import {useEffect,useMemo,useRef,useState} from 'react';
import {BookOpen,Compass,MapPin,ShieldAlert,X,Sunrise} from 'lucide-react';
import type {Engine} from '@/game/engine';
import {previewFind} from '@/game/explorationFinds';
import {readMoments,startFeed,updateFeed,type Moment} from './momentFeed';
import {useFold} from './fold';
import {IconBtn} from './kit';
import './moments.css';
import './criticalNotice.css';
import {useEscapeClose} from './escapeStack';
const labels={discovery:'Field notes',major:'A day to remember',urgent:'Urgent news',ordinary:'Village chronicle'};
const icons={discovery:Compass,major:Sunrise,urgent:ShieldAlert,ordinary:BookOpen};

export function FieldNoteActions({engine,m,onDone}:{engine:Engine;m:Moment;onDone?:()=>void}){
 const [busy,setBusy]=useState(false),[feedback,setFeedback]=useState('');
 const g=engine.game;
 // Only open notes search for a reachable worker, at most once per game second.
 // Every click revalidates against the authoritative simulation before assignment.
 const preview=useMemo(()=>m.find?previewFind(g,m.find):null,[g,g.state,m.find,m.find?.queuedAt,Math.floor(g.state.time),busy]);
 const send=async()=>{
  if(!m.find||busy)return;
  const epoch=engine.sessionEpoch;
  setBusy(true);
  try{
   const result=await engine.dispatch({kind:'visit-find',id:m.find.id},{selectedUnitIds:[]},{notice:false});
   if(epoch!==engine.sessionEpoch)return;
   setFeedback(result.accepted?'':result.reason);
   if(result.accepted){engine.presentationNotice(result.reason,4);onDone?.();}
  }catch{setFeedback('Could not send the order. Check that the village is still open.');}
  finally{setBusy(false);}
 };
 return <>
  {m.point&&preview?.look!==false&&!engine.firstPerson?.active&&<button type="button" className="hw-ctl-s" onClick={()=>{engine.focusMinimap(m.point!.x,m.point!.z);engine.pushHud();}}><MapPin size={17}/>Look there</button>}
  {preview?.action&&<button type="button" className="hw-ctl-s hw-follow" disabled={busy} title="An idle worker goes first. Routine gathering can pause. If everyone is busy, the village will send someone later." onClick={()=>void send()}>{preview.action}</button>}
  {(preview?.reason||feedback)&&<small role="status">{preview?.reason||feedback}</small>}
 </>;
}
function noteBody(m:Moment){
 // Older saves describe a fixed age gate even in worlds that learn through practice.
 return m.find?.kind==='iron'?m.body.replace(' Ironworking is needed to mine here.',''):m.body;
}
function ChronicleEntry({engine,m}:{engine:Engine;m:Moment}){
 const [open,setOpen]=useState(false);
 return <details onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>{m.title} <small>{Math.max(0,Math.floor((engine.game.state.time-m.at)/60))} min ago</small></summary>
  <p>{noteBody(m)}</p>{open&&<div className="hw-jr-row"><FieldNoteActions engine={engine} m={m}/></div>}
 </details>;
}
export function FieldChronicle({engine}:{engine:Engine}){
 const rows=readMoments(engine.game);
 const [limit,setLimit]=useState(5);
 if(!rows.length)return null;
 return <div className="hw-field-log">
  <h4>Village chronicle</h4>
  {rows.slice(0,limit).map(m=><ChronicleEntry key={m.id} engine={engine} m={m}/>)}
  {rows.length>limit&&<button type="button" className="hw-ctl-s" onClick={()=>setLimit(n=>n+10)}>Earlier entries</button>}
 </div>;
}
export function MomentCard({engine,blocked,openPanel,craft}:{engine:Engine;blocked:boolean;openPanel:(p:'halls'|'realm')=>void;craft:()=>void}){
 const news=useFold('notes');
 const epoch=engine.sessionEpoch,seed=engine.game.state.seed;
 const [feed,setFeed]=useState(()=>startFeed(readMoments(engine.game,false),engine.game.state.time));
 const visible=!blocked&&(!news.collapsed||feed.queue[0]?.kind==='urgent');
 const hold=useRef(false),spoken=useRef(new Set<string>());
 useEffect(()=>{
  let last=performance.now();
  const timer=window.setInterval(()=>{
   const now=performance.now(),dt=(now-last)/1000;last=now;
   if(document.hidden)return;
   const rows=readMoments(engine.game,false),t=engine.game.state.time;
   setFeed(old=>updateFeed(old,rows,t,Math.min(1,dt),hold.current||old.queue[0]?.kind==='urgent',visible));
  },500);
  return ()=>window.clearInterval(timer);
 },[engine,epoch,seed,visible]);
 const top=feed.queue[0],m=top?.expires!==undefined&&top.expires<=engine.game.state.time?undefined:top;
 useEffect(()=>{
  hold.current=false;
  if(!visible||!m||spoken.current.has(m.id))return;
  spoken.current.add(m.id);
  if(spoken.current.size>128)spoken.current.delete(spoken.current.values().next().value!);
  if(!m.silent)engine.audio?.playMoment?.(m.kind,engine.game.tribe(0)?.age);
 },[engine,visible,m?.id]);
 const dismiss=()=>setFeed(f=>f.queue[0]?.id!==m?.id?f:{...f,queue:[],remaining:0});
 useEscapeClose(dismiss,visible&&m?.kind==='urgent');
 if(!visible||!m)return null;
 const Icon=icons[m.kind];
 if(m.kind==='urgent')return <div className="hw-critical-back" role="presentation"><section className="hw-critical-sheet" role="alertdialog" aria-modal="true" aria-label={m.title}><button type="button" className="hw-critical-dismiss" aria-label="Dismiss news" onClick={dismiss}><X size={28}/></button><span className="hw-critical-emblem"><Icon size={104} strokeWidth={1.25}/></span><h1>{m.title}</h1><p>{noteBody(m)}</p><div className="hw-moment-actions"><FieldNoteActions engine={engine} m={m} onDone={dismiss}/>{m.panel&&<button type="button" className="hw-primary" onClick={()=>{dismiss();openPanel(m.panel!);}}>Open {m.panel==='halls'?'Halls':'Realm'}</button>}</div></section></div>;
 return <article key={m.id} className={'hw-moment is-'+m.kind} aria-label={labels[m.kind]} onMouseEnter={()=>hold.current=true} onMouseLeave={()=>hold.current=false} onFocus={()=>hold.current=true} onBlur={()=>hold.current=false}>
  <div className="hw-stamp"><Icon size={33}/></div>
  <div className="hw-moment-main">
   <div role="status"><small>{labels[m.kind]}</small>
    <h3>{m.title}</h3><p>{noteBody(m)}</p></div>
   <div className="hw-moment-actions">
    <FieldNoteActions engine={engine} m={m} onDone={dismiss}/>
    {m.craft&&<button type="button" className="hw-ctl-s" onClick={()=>{dismiss();craft();}}>Craft goods</button>}
    {m.panel&&<button type="button" className="hw-ctl-s hw-follow" onClick={()=>{dismiss();openPanel(m.panel!);}}>Open {m.panel==='halls'?'Halls':'Realm'}{m.expires!==undefined?' · '+Math.ceil(Math.max(0,m.expires-feed.time))+'s':''}</button>}
   </div>
  </div>
  <IconBtn small label="Dismiss news" tip="Find past discoveries under Journeys → Journal" onClick={dismiss}><X size={18}/></IconBtn>
 </article>;
}
