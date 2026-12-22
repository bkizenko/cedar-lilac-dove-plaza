import {useEffect,useState} from 'react';
import type {Engine} from '../../game/engine';

import {scoutedAlternatives,suggestSite,type ScoutedSite} from '../../game/settlements/volunteers';
import {hallRequirements} from '../../game/settlements/foundingCard';
import {SPECIALITY_IDS,SPECIALITY_LABELS,type SpecialityId} from '../../game/settlements/speciality';
import {foundingView,FOUNDING_VIEW_RULES,type FoundingView} from '../../game/settlements/view';
import type {Charter} from '../../game/settlements/schema';

type Pt={x:number;z:number};
/** Opening a shortlist is the only action which surveys alternative sites.
 * Looking at a clearing never selects it or changes a charter. */
export function SiteAlternatives({engine,hall,current,manual,onChoose}:{engine:Engine;hall:number;current?:Pt;manual:boolean;onChoose:(site?:ScoutedSite)=>void}){
 const [options,setOptions]=useState<ScoutedSite[]>();
 const choose=(site?:ScoutedSite)=>{setOptions(undefined);onChoose(site);};
 return <>
  <div className="hw-hl-actions">
   <button type="button" aria-expanded={!!options} onClick={()=>setOptions(options?undefined:scoutedAlternatives(engine.game,hall,current))}>{options?'Hide sites':'Other sites'}</button>
   {manual&&<button type="button" onClick={()=>choose()}>Auto site</button>}
  </div>
  {options?.length===0&&<small>No other scouted site has a clear route. Explore farther out.</small>}
  {options?.map(site=><div className="hw-hl-card" key={site.name}>
   <b>{site.name} · {site.where}</b><small>{site.why}</small>
   <small>{hallRequirements(engine.game,site).bill}</small>
   <div className="hw-hl-actions">
    <button type="button" onClick={()=>choose(site)}>Choose {site.name}</button>
    {!engine.firstPerson?.active&&<button type="button" onClick={()=>{engine.focusMinimap(site.x,site.z);engine.pushHud();}}>Look there</button>}
   </div>
  </div>)}
 </>;
}
export function FoundingCard({engine,onDone}:{engine:Engine;onDone:()=>void}){
 const [view,setView]=useState<FoundingView|null>(null),[spec,setSpec]=useState<SpecialityId|''>(''),[msg,setMsg]=useState('');
 const [chosen,setChosen]=useState<ScoutedSite>(),[site,setSite]=useState<ScoutedSite>();
 const g=engine.game;
 const cap=g.state.buildings.find(b=>b.id===g.state.settlements?.capital)??g.state.buildings.find(b=>b.team===0&&b.type==='townhall');
 useEffect(()=>{
  let surveyAfter=0;
  const tick=()=>{
   if(g.state.time<surveyAfter)return;
   surveyAfter=g.state.time+30;
   const spot=chosen??(cap?suggestSite(g,cap):undefined);
   setSite(spot);setView(spot?foundingView(g,spot,{origin:cap}):null);
  };
  tick();const id=globalThis.setInterval(tick,FOUNDING_VIEW_RULES.refreshMs);return()=>globalThis.clearInterval(id);
 },[g,cap,chosen]);
 const alternatives=cap&&<SiteAlternatives engine={engine} hall={cap.id} current={site} manual={!!chosen} onChoose={spot=>{setMsg('');setChosen(spot);}}/>;
 if(!view||!site)return <section className="hw-hl-found" aria-label="Found a hearth"><small>No suitable site yet. Explore or send scouts.</small>
  {alternatives}<button type="button" onClick={onDone}>Close</button></section>;
 const found=async(c:Charter)=>{
  const r=await engine.dispatch({kind:'found-town',x:view.spot.x,z:view.spot.z,charter:c,speciality:c==='daughter'?undefined:spec||undefined});
  setMsg(r.reason);if(r.accepted){engine.pushHud();onDone();}else engine.pushHud();
 };
 return <section className="hw-hl-found" aria-label="Found a hearth">
  <h4>{site.name}</h4>
  <small>{site.where} · {hallRequirements(g,site).bill}</small>
  <div className="hw-hl-charters">{view.charters.map(c=><button key={c.charter} type="button"
   className={c.recommended?'hw-primary':''} disabled={!!view.issue||view.party.people===0} title={c.warn??view.issue??c.control}
   onClick={()=>found(c.charter)}>
   {c.charter==='colony'?'Colony · direct rule':c.charter==='daughter'?'Daughter city · independent':c.charter==='outpost'?'Outpost · frontier':'Town · self-governed'}
  </button>)}</div>
  <details><summary>Site & charter details</summary>
   <small>{site.why}</small>{view.routeLine&&<small>{view.routeLine}</small>}
   {view.why.map(m=><p key={m.code} className="hw-hl-line">{m.name} · {m.percent}%<small>{m.cause}</small></p>)}
   {view.frontier.map(t=><small key={t}>{t}</small>)}
   {view.stakes.map(t=><small key={t}>{t}</small>)}
   {view.charters.map(c=><p key={c.charter} className="hw-hl-line"><b>{c.label}</b> · {c.allegiance===null?'Independent':c.allegiance+' allegiance'}<small>{c.summary}</small>{c.warn&&<small className="hw-hl-warn">{c.warn}</small>}</p>)}
   <small>{view.party.note}</small>
   <label className="hw-hl-row">Speciality <select aria-label="Speciality for the new hall" value={spec} onChange={e=>setSpec(e.target.value as SpecialityId)}>
   <option value="">General</option>{SPECIALITY_IDS.map(id=><option key={id} value={id}>{SPECIALITY_LABELS[id]}{id===view.speciality.id?' (suggested)':''}</option>)}</select></label>
  </details>
  {alternatives}
  {view.issue&&<small className="hw-hl-warn">{view.issue}</small>}
  {msg&&<small role="status">{msg}</small>}
  <button type="button" onClick={onDone}>Close</button>
 </section>;
}
