import {useEffect,useRef,useState} from 'react';
import type {Engine} from '../../game/engine';
import {foundHearth} from '../../game/settlements/foundingCard';
import {suggestSite} from '../../game/settlements/volunteers';
import {SPECIALITY_IDS,SPECIALITY_LABELS,type SpecialityId} from '../../game/settlements/speciality';
import {foundingView,FOUNDING_VIEW_RULES,type FoundingView} from '../../game/settlements/view';
import type {Charter} from '../../game/settlements/schema';

type Pt={x:number;z:number};
/** Where the card reads: the placement cursor while a hall is being placed, else the suggested site beside the capital. */
function spotOf(engine:Engine):{spot:Pt|null;cursor:boolean}{
 const g=engine.game;
 if(g.state.placing==='townhall')return{spot:{x:engine.ghostPos.x,z:engine.ghostPos.z},cursor:true};
 const cap=g.state.buildings.find(b=>b.id===g.state.settlements?.capital)??g.state.buildings.find(b=>b.team===0&&b.type==='townhall');
 const s=cap?suggestSite(g,cap):undefined;return{spot:s?{x:s.x,z:s.z}:null,cursor:false};
}
/** The founding card: why here, what each charter will cost to hold, the party, a suggested speciality. Throttled: it measures every motive. */
export function FoundingCard({engine,onDone}:{engine:Engine;onDone:()=>void}){
 const [view,setView]=useState<FoundingView|null>(null),[cursor,setCursor]=useState(false),[spec,setSpec]=useState<SpecialityId|''>(''),[msg,setMsg]=useState('');
 const last=useRef<Pt|null>(null);
 useEffect(()=>{
  const tick=()=>{
   const {spot,cursor:c}=spotOf(engine);setCursor(c);if(!spot){setView(null);return;}
   const l=last.current;if(l&&Math.hypot(l.x-spot.x,l.z-spot.z)<FOUNDING_VIEW_RULES.moveMeters)return;
   last.current=spot;try{setView(foundingView(engine.game,spot,{origin:engine.view?.look}));}catch{setView(null);}
  };
  tick();const id=globalThis.setInterval(tick,FOUNDING_VIEW_RULES.refreshMs);return()=>globalThis.clearInterval(id);
 },[engine]);
 if(!view)return <section className="hw-hl-found" aria-label="Found a hearth"><small>No open ground is known yet. Explore further, or pick a spot yourself.</small>
  <button type="button" onClick={()=>{engine.setPlacing('townhall');engine.pushHud();}}>Pick a spot</button><button type="button" onClick={onDone}>Close</button></section>;
 const found=(c:Charter)=>{
  const r=foundHearth(engine.game,view.spot,c,c==='daughter'?{}:spec?{speciality:spec}:{});
  setMsg(r.reason);if(r.ok){engine.setPlacing(null);last.current=null;engine.pushHud();onDone();}else engine.pushHud();
 };
 return <section className="hw-hl-found" aria-label="Found a hearth">
  <h4>Found a hearth {cursor?'at the cursor':'at the suggested site'}</h4>
  <small>{view.where.text} from your view{view.routeLine?`. ${view.routeLine}`:''}</small>
  <h5>Why here</h5>
  {view.why.length?view.why.map(m=><p key={m.code} className="hw-hl-line"><b>{m.code} {m.name}</b> <span>{m.percent}%</span><small>{m.cause}</small></p>):<small>{view.none??'No pressing reason to settle here.'}</small>}
  {view.frontier.map(t=><p key={t} className="hw-hl-line">{t}</p>)}
  {view.stakes.length>0&&<ul className="hw-hl-list">{view.stakes.map(t=><li key={t}>{t}</li>)}</ul>}
  <h5>What it will cost to hold</h5>
  <div className="hw-hl-charters">{view.charters.map(c=><div key={c.charter} className={'hw-hl-charter'+(c.recommended?' is-rec':'')}>
   <b>{c.label}{c.recommended&&<em> · steadiest</em>}</b>
   <span className={'hw-hl-pill b-'+(c.band??'none')}>{c.allegiance===null?'No allegiance':`Allegiance ${c.allegiance}${c.stageLabel&&c.stage!=='loyal'?` (${c.stageLabel})`:''}`}</span>
   <small>{c.control}</small><small>{c.summary}</small>{c.warn&&<small className="hw-hl-warn">{c.warn}</small>}
   <button type="button" disabled={!!view.issue||view.party.people===0} title={view.issue??undefined} onClick={()=>found(c.charter)}>Found as {c.label.toLowerCase()}</button>
  </div>)}</div>
  <p className="hw-hl-line">{view.party.note}</p>
  <label className="hw-hl-row">Speciality <select aria-label="Speciality for the new hall" value={spec||view.speciality.id} onChange={e=>setSpec(e.target.value as SpecialityId)}>
   {SPECIALITY_IDS.map(id=><option key={id} value={id}>{SPECIALITY_LABELS[id]}{id===view.speciality.id?' (suggested)':''}</option>)}</select></label>
  {view.issue&&<small className="hw-hl-warn">{view.issue}</small>}
  {msg&&<small role="status">{msg}</small>}
  <div className="hw-hl-row">{!cursor&&<button type="button" onClick={()=>{engine.setPlacing('townhall');engine.pushHud();}}>Choose another spot</button>}<button type="button" onClick={()=>{if(cursor)engine.setPlacing(null);onDone();}}>Close</button></div>
 </section>;
}
