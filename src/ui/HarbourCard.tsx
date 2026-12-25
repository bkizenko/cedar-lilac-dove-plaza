import {useState} from 'react';
import type {Engine} from '../game/engine';
import {PORT_WORK_IDS,PORT_WORK_SPECS} from '../game/navalClasses';
import {navalState,portRecord} from '../game/navalPorts';
import {harbourOf} from '../game/sea/harbour';
import {nextPart} from '../game/sea/planner';
const shelter=(n:number)=>n>=.7?'well sheltered':n>=.4?'some shelter':'open to storms';
/** The harbour in one look: how many boats, how deep, how fast goods move, and one button that builds the best next part. */
export function HarbourCard({engine,dock}:{engine:Engine;dock:number}){
 const g=engine.game,[answer,setAnswer]=useState(''),d=g.state.buildings.find(b=>b.id===dock);if(!d)return null;
 const h=harbourOf(g,d),going=navalState(g)?.projects.find(p=>p.dockId===dock),next=going?null:nextPart(g,d),built=portRecord(g,dock)?.works??{},spec=next&&PORT_WORK_SPECS[next.work];
 const improve=()=>void engine.dispatch({kind:'naval-order',action:'improve',dockId:dock}).then(r=>{setAnswer(r.accepted?'':r.reason);engine.pushHud();}).catch(()=>setAnswer('Try again'));
 const facts:[string,string][]=[['Boats',`${h.lying} of ${h.berths} places`],['Water',`ships up to ${h.draft.toFixed(1)} m deep${h.silt>=.15?', mud is filling it':''}`],['Loading',h.handling>1?`${h.handling.toFixed(1)} times a bare landing`:'by hand'],['Shelter',shelter(h.shelter)]];
 return <section className="boat-card" aria-label="Harbour">
  <div className="boat-status"><strong>{h.name}</strong><span>{PORT_WORK_IDS.filter(w=>built[w]&&w!=='dredge').map(w=>w==='berths'?`${3*(built[w]!.n??1)} more berths`:PORT_WORK_SPECS[w].name.toLowerCase()).join(', ')||'nothing built yet'}</span></div>
  <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-sm">{facts.map(([k,v])=><div key={k} className="contents"><dt className="text-parchment-dim">{k}</dt><dd>{v}</dd></div>)}</dl>
  {going&&going.phase==='building'?<p role="status">{PORT_WORK_SPECS[going.work].name}: {Math.floor(going.progress/PORT_WORK_SPECS[going.work].workSeconds*100)}% built</p>
   :going?<button type="button" onClick={improve}><strong>Go on with the {PORT_WORK_SPECS[going.work].name.toLowerCase()}</strong><span>Already paid for</span></button>
   :spec?<button type="button" onClick={improve}><strong>Build: {spec.name.toLowerCase()}</strong><span>{next!.why} · {spec.wood} logs{spec.stone?`, ${spec.stone} stone`:''}{spec.cordage?`, ${spec.cordage} cord`:''}</span></button>
   :<p>Nothing more can be built here yet.</p>}
  {answer&&<small role="status">{answer}</small>}
 </section>;
}
