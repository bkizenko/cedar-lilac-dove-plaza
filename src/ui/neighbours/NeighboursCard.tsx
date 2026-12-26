import {every,stopEvery} from '@/game/restClock';
import {useEffect,useState} from 'react';
import {Trees} from 'lucide-react';
import {DockSlot} from '../hearth/HandleDock';
import type {Engine} from '../../game/engine';
import {neighboursView,answerRequest,woodlandAct,type NeighboursView} from '../../game/neighbours/index';
import '../quests/quests.css';

/** Neighbours card (NB1): requests from rival societies, woodland residents on explored ground, ruins already surveyed.
 *  Renders nothing when the game keeps no neighbour records (state.neighbours absent). Locked answers show their stated cause. */
function read(engine:Engine|null):NeighboursView|null{try{return engine?.game?neighboursView(engine.game):null;}catch{return null;}}
const where=(w:{meters:number;compass:string})=>`${w.meters} m ${w.compass}`;
export function NeighboursCard({engine}:{engine:Engine|null}){
 const [view,setView]=useState<NeighboursView|null>(()=>read(engine));
 const [said,setSaid]=useState('');
 useEffect(()=>{const id=every(()=>setView(read(engine)),1000);setView(read(engine));return()=>stopEvery(id);},[engine]);
 if(!view||!engine)return null;
 const refresh=(msg:string)=>{setSaid(msg);setView(read(engine));engine.pushHud();};
 const fp=!!engine.firstPerson?.active;
 const badge=view.requests.filter(r=>r.status==='open').length;
 return <DockSlot id="neighbours" order={3} label="Neighbours" icon={<Trees size={24}/>} badge={badge} ariaLabel="Show neighbours" title="Neighbour requests, woodland folk and ruins"><div className="hw-quest">
  {said&&<small role="status">{said}</small>}
  <h4>Requests</h4>
  {view.requests.length?view.requests.map(q=><div key={q.id} className="hw-quest-row">
   <b>{q.title}</b><p>{q.text}</p><small aria-label={`Bearing: ${where(q.where)}`}>{where(q.where)}</small>
   {q.status==='accepted'?<small>You gave your word. It stands until it is done.</small>:<div className="hw-quest-actions">{q.options.map(o=>
    <button key={o.id} type="button" disabled={!!o.blocked} title={o.blocked??o.note} aria-label={o.blocked?`${o.label}. Locked: ${o.blocked}`:`${o.label}. ${o.note}`} onClick={()=>refresh(answerRequest(engine.game,q.id,o.id).reason)}>{o.label}</button>)}
    {q.options.filter(o=>o.blocked).slice(0,1).map(o=><small key="why">{o.blocked}</small>)}</div>}
  </div>):<small>No one is asking anything of you. Neighbours you have met ask in time.</small>}
  {view.woodland.length>0&&<><h4>Woodland folk</h4>{view.woodland.map(w=><div key={w.id} className="hw-quest-row">
   <b>{w.name}</b><small>{w.label}, {w.size} {w.size===1?'person':'people'} · {w.hostile?'hostile':w.status==='friend'?'friendly':'wary'} · {where(w.where)}</small>
   <div className="hw-quest-actions">
    {!fp&&<button type="button" onClick={()=>{engine.focusMinimap(w.where.x,w.where.z);engine.pushHud();}}>Look there</button>}
    {w.options.map(o=><button key={o.id} type="button" disabled={!!o.blocked} title={o.blocked??o.note} aria-label={o.blocked?`${o.label}. Locked: ${o.blocked}`:`${o.label}. ${o.note}`} onClick={()=>refresh(woodlandAct(engine.game,w.id,o.id).reason)}>{o.label}</button>)}
   </div></div>)}</>}
  {view.ruins.length>0&&<><h4>Ruins</h4>{view.ruins.map(r=><div key={r.id} className="hw-quest-row">
   <b>{r.label}</b><small>{r.left} finds left{r.revisit?', some within reach now':''} · seen {r.visits}x{r.hint?' · a method hinted':''}</small>
   {!fp&&<div className="hw-quest-actions"><button type="button" onClick={()=>{engine.focusMinimap(r.x,r.z);engine.pushHud();}}>Look there</button></div>}</div>)}</>}
  {view.recent.length>0&&<><h4>Recent</h4>{view.recent.map(q=><div key={q.id} className={'hw-quest-row is-'+(q.status==='done'?'done':'lapsed')}><b>{q.title}</b><small>{q.status==='done'?'Answered':q.status==='refused'?'Turned down':'Unanswered'}</small></div>)}</>}
 </div></DockSlot>;
}
