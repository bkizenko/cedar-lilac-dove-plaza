import {every,stopEvery} from '@/game/restClock';
import {useEffect,useState} from 'react';
import {Crown,X} from 'lucide-react';
import {DockSlot} from '../hearth/HandleDock';
import {whereOf} from '../../game/settlements/view';
import {waitingParties} from '../../game/settlements/volunteers';

import type {Engine} from '../../game/engine';
import {realmView,setPolicyStance,setPolicyPaused,addStandingOrder,setOrderEnabled,removeStandingOrder,dismissReport,ORDER_PRESETS,STEWARD_STANCES,STANCE_LABEL,type RealmView,type Stance} from '../../game/realm/index';
import './realm.css';

/** Minimal Realm panel (P6): steward reports (most severe first), each place's steward and stance, standing orders.
 *  Renders nothing when the game keeps no realm records (state.realm absent). P7 grows this into the realm map and policy editor. */
function read(engine:Engine|null):RealmView|null{try{return engine?.game?realmView(engine.game):null;}catch{return null;}}
export function RealmCard({engine}:{engine:Engine|null}){
 const [view,setView]=useState<RealmView|null>(()=>read(engine));
 const [preset,setPreset]=useState(ORDER_PRESETS[0]?.id??''),[msg,setMsg]=useState('');
 useEffect(()=>{const id=every(()=>setView(read(engine)),1000);setView(read(engine));return()=>stopEvery(id);},[engine]);
 if(!view||!engine)return null;
 const g=engine.game,refresh=()=>{setView(read(engine));engine.pushHud();};
 // The Halls badge already counts these. Mirror its legacy-save filter even
 // while paused, before the first council review retires overlapping petitions.
 const waiting=new Set(waitingParties(g).map(p=>p.reportId));
 const partyReport=(r:RealmView['reports'][number])=>r.options?.[0]?.id.startsWith('settlements-party:');
 const reports=view.reports.filter(r=>!partyReport(r)||waiting.has(r.id));
 const urgent=reports.filter(r=>r.severity==='alarm'||r.severity==='decision'&&!partyReport(r)).length;
 const fp=!!engine.firstPerson?.active,l=engine.view?.look,from=l&&Number.isFinite(l.x)&&Number.isFinite(l.z)?{x:l.x,z:l.z}:null;
 return <DockSlot id="realm" order={1} label="Realm" icon={<Crown size={24}/>} badge={urgent} ariaLabel="Show realm reports" title="Stewards, reports and standing orders"><div className="hw-realm">
  <h4>Reports</h4>
  {msg&&<small role="status">{msg}</small>}
  {reports.length?reports.map(r=>{const at=from?whereOf(from,r).text:'';
   // BT3-9: a decision with answers is answered here, with its countdown, instead of only a Look there jump.
   if(r.options?.length)return <div key={r.id} className={'hw-realm-rep s-'+r.severity}><b>{r.severity}</b><span>{r.text}{at&&<small> · {at}</small>}{r.expiresIn!==undefined&&<small> · answer within {r.expiresIn} s, silence refuses</small>}</span>
    <span className="hw-realm-answers">{r.options.map(o=><button key={o.id} type="button" onClick={async()=>{const res=await engine.dispatch({kind:'settlement-decision',option:o.id});setMsg(res.reason);refresh();}}>{o.label}</button>)}
     {!fp&&<button type="button" onClick={()=>{engine.focusMinimap(r.x,r.z);engine.pushHud();}}>Look there</button>}</span></div>;
   return fp
   ?<div key={r.id} className={'hw-realm-rep s-'+r.severity}><b>{r.severity}</b><span>{r.text}{at&&<small> · {at}</small>}</span><button type="button" onClick={()=>{dismissReport(g,r.id);refresh();}}>Dismiss</button></div>
   :<button key={r.id} type="button" className={'hw-realm-rep s-'+r.severity} title="Look there (right-click to dismiss)"
    onClick={()=>{engine.focusMinimap(r.x,r.z);engine.pushHud();}} onContextMenu={e=>{e.preventDefault();dismissReport(g,r.id);refresh();}}>
    <b>{r.severity}</b><span>{r.text}{at&&<small> · {at}</small>}</span></button>;}):<small>Nothing to report.</small>}
  <h4>Stewards</h4>
  {view.places.map(p=><div key={p.key} className="hw-realm-place">
   <div className="hw-realm-row"><b>{p.label}</b><small>{p.steward?`${p.steward} (${p.via}, ${p.competence}%)`:'No steward: standing orders only'}</small></div>
   <div className="hw-realm-row">
    <select aria-label={`Stance for ${p.label}`} value={p.stance} onChange={e=>{setPolicyStance(g,p.scope,e.target.value as Stance);refresh();}}>
     {STEWARD_STANCES.map(s=><option key={s} value={s}>{STANCE_LABEL[s]}</option>)}
    </select>
    <button type="button" onClick={async()=>{
     if(p.scope.kind==='village'&&g.state.settlements?.halls.some(h=>h.hall===(p.scope.kind==='village'?p.scope.hallId:-1))){
      const result=await engine.dispatch({kind:'town-auto',hall:p.scope.hallId,enabled:p.paused});setMsg(result.reason);
     }else setPolicyPaused(g,p.scope,!p.paused);
     refresh();
    }}>{p.paused?'Hand back':'Take over'}</button>
   </div>
  </div>)}
  {view.stewardPlaces===0&&<small>Your government appoints no stewards; a hall's governor serves as its steward.</small>}
  <h4>Standing orders</h4>
  <div className="hw-realm-orders">
   {view.orders.map(o=><div key={o.id} className={'hw-realm-order'+(o.enabled?'':' is-off')}>
    <span>{o.text}{o.fired>0&&<small> · fired {o.fired}</small>}</span>
    <span className="hw-realm-row"><button type="button" onClick={()=>{setOrderEnabled(g,o.id,!o.enabled);refresh();}}>{o.enabled?'Pause':'Resume'}</button>
     <button type="button" aria-label="Remove order" onClick={()=>{removeStandingOrder(g,o.id);refresh();}}><X size={18}/></button></span>
   </div>)}
   <div className="hw-realm-row">
    <select aria-label="Choose a standing order" value={preset} onChange={e=>setPreset(e.target.value)}>{ORDER_PRESETS.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select>
    <button type="button" onClick={()=>{const p=ORDER_PRESETS.find(x=>x.id===preset);if(p){addStandingOrder(g,{kind:'realm'},p.when,p.then,p.cooldownSeconds);refresh();}}}>Add</button>
   </div>
  </div>
 </div></DockSlot>;
}
