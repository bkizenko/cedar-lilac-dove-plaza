import {useEffect,useState} from 'react';
import {Wind} from 'lucide-react';
import {DockSlot} from '../hearth/HandleDock';
import type {Engine} from '../../game/engine';
import {queueRoadSurfacing} from '../../game/forces/index';
import {queueReinforce} from '../../game/forces/buildings';
import {forcesCardModel,ratingWord,type ForcesCardModel} from './forcesModel';
import './forces.css';

/** Forces panel (F7): weather, wind and ground readout; structures that are strained or worse, worst first, each with its
 *  cause and remedy; bridge state and load rating; beaten routes you can surface. Mounted in the shared dock; renders nothing
 *  (no handle at all) when the game has no state.forces. */
function read(engine:Engine|null):ForcesCardModel|null{try{return engine?.game?forcesCardModel(engine.game):null;}catch{return null;}}
export function ForcesCard({engine}:{engine:Engine|null}){
 const [m,setM]=useState<ForcesCardModel|null>(()=>read(engine));
 const [note,setNote]=useState('');
 const [ov,setOv]=useState(()=>engine?.forcesOverlays()??{stress:false,routes:false});
 useEffect(()=>{const id=globalThis.setInterval(()=>setM(read(engine)),1000);setM(read(engine));return()=>globalThis.clearInterval(id);},[engine]);
 if(!m||!engine?.game)return null;
 const g=engine.game,fp=!!engine.firstPerson?.active,refresh=()=>{setM(read(engine));engine.pushHud();};
 const look=(x:number,z:number)=>{engine.focusMinimap(x,z);engine.pushHud();};
 const c=m.conditions;
 return <DockSlot id="forces" order={5} label="Forces" icon={<Wind size={24}/>} badge={m.badge} ariaLabel="Show weather, load and structure readouts" title="Wind, ground, structures, bridges and roads"><div className="hw-forces">
  <div className="hw-forces-cond" role="group" aria-label="Conditions">
   <span><small>Weather</small><b>{c.weather}</b></span><span><small>Wind</small><b className={c.gale?'t-bad':''}>{c.wind}</b></span><span><small>Ground</small><b className={c.saturated?'t-bad':''}>{c.wetWord}</b></span>
  </div>
  {c.notes.map((n,i)=><p key={i} className="hw-forces-note">{n}</p>)}
  {note&&<p className="hw-forces-note" role="status">{note}</p>}
  <div className="hw-forces-overlays" role="group" aria-label="Map overlays">
   {(['stress','routes'] as const).map(k=><button key={k} type="button" aria-pressed={ov[k]} onClick={()=>{engine.setForcesOverlay(k,!ov[k]);setOv(engine.forcesOverlays());}}>{k==='stress'?'Stress map':'Route grades'}</button>)}
  </div>
  <h4>Structures</h4>
  {m.structures.length?m.structures.map(r=><div key={r.id} className={'hw-forces-row s-'+r.state}>
   <div className="hw-forces-head"><b>{r.word}</b><span>{r.name}{r.countdown!==null&&<small> · about {Math.ceil(r.countdown/60)} min left</small>}</span></div>
   <small>{r.cause}</small><small className="hw-forces-fix">{r.remedy}</small>
   <span className="hw-forces-acts">
    {!fp&&<button type="button" onClick={()=>look(r.x,r.z)}>Look there</button>}
    {r.state!=='collapsed'&&<button type="button" disabled={!r.canReinforce} title={r.reinforceIssue??'Reinforce'} onClick={()=>{setNote(queueReinforce(g,r.id,undefined,0).reason);refresh();}}>Reinforce</button>}
   </span>
   {r.state!=='collapsed'&&r.reinforceIssue&&<small>{r.reinforceIssue}</small>}
  </div>):<small>Every building stands sound.</small>}
  {m.bridges.length>0&&<><h4>Bridges</h4>{m.bridges.map(r=><div key={r.id} className={'hw-forces-row s-'+r.state}>
   <div className="hw-forces-head"><b>{r.word}</b><span>{r.name}<small> · carries {ratingWord(r.rating)}</small></span></div>
   <small>{r.cause}</small><small className="hw-forces-fix">{r.remedy}</small>
   {r.freeboard!==null&&<small>{r.freeboard>=0?`Deck ${r.freeboard} m above flood water`:`Deck ${-r.freeboard} m under flood water`}</small>}
   {!fp&&<span className="hw-forces-acts"><button type="button" onClick={()=>look(r.x,r.z)}>Look there</button></span>}
  </div>)}</>}
  {m.roads.length>0&&<><h4>Roads</h4>{m.roads.map(r=><div key={r.id} className={'hw-forces-row r-'+r.status}>
   <div className="hw-forces-head"><b>{r.status==='surfaced'?'Surfaced':r.status==='surfacing'?'Surfacing':'Beaten route'}</b><span>{r.metres} m<small> · {r.trips} trips</small></span></div>
   {r.status==='surfacing'&&r.progress!==null&&<span className="hw-forces-bar" aria-label={`Surfacing ${Math.round(r.progress*100)} percent`}><i style={{width:`${Math.round(r.progress*100)}%`}}/></span>}
   {r.status==='surfaced'&&<small>Carts keep their pace here in any weather.</small>}
   {(r.status==='open'||r.status==='locked')&&<small>{r.cost}, {r.work}s of work. Carts ignore mud on it.</small>}
   {r.issue&&<small className="hw-forces-fix">{r.issue}</small>}
   <span className="hw-forces-acts">
    {!fp&&<button type="button" onClick={()=>look(r.x,r.z)}>Look there</button>}
    {(r.status==='open'||r.status==='locked')&&<button type="button" disabled={!r.canOrder} onClick={()=>{setNote(queueRoadSurfacing(g,0,r.id).reason);refresh();}}>Surface road</button>}
   </span>
  </div>)}</>}
 </div></DockSlot>;
}
