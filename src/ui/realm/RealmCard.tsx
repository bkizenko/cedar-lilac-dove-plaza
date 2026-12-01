import {useEffect,useState} from 'react';
import {Crown,X} from 'lucide-react';
import type {Engine} from '../../game/engine';
import {realmView,setPolicyStance,setPolicyPaused,addStandingOrder,setOrderEnabled,removeStandingOrder,dismissReport,ORDER_PRESETS,STEWARD_STANCES,STANCE_LABEL,type RealmView,type Stance} from '../../game/realm/index';
import './realm.css';

/** Minimal Realm panel (P6): steward reports (most severe first), each place's steward and stance, standing orders.
 *  Renders nothing when the game keeps no realm records (state.realm absent). P7 grows this into the realm map and policy editor. */
function read(engine:Engine|null):RealmView|null{try{return engine?.game?realmView(engine.game):null;}catch{return null;}}
export function RealmCard({engine}:{engine:Engine|null}){
 const [view,setView]=useState<RealmView|null>(()=>read(engine));
 const [open,setOpen]=useState(false),[preset,setPreset]=useState(ORDER_PRESETS[0]?.id??'');
 useEffect(()=>{const id=globalThis.setInterval(()=>setView(read(engine)),1000);setView(read(engine));return()=>globalThis.clearInterval(id);},[engine]);
 if(!view||!engine)return null;
 const g=engine.game,refresh=()=>{setView(read(engine));engine.pushHud();};
 const urgent=view.reports.filter(r=>r.severity==='decision'||r.severity==='alarm').length;
 if(!open)return <button type="button" className="hw-realm-handle" onClick={()=>setOpen(true)} aria-label="Show realm reports" title="Stewards, reports and standing orders"><Crown size={24}/><span>Realm</span>{urgent>0&&<i>{urgent}</i>}</button>;
 return <section className="hw-realm" aria-label="Realm">
  <header><h3>Realm</h3><button type="button" className="hw-realm-x" onClick={()=>setOpen(false)} aria-label="Minimise realm panel"><X size={22}/></button></header>
  <h4>Reports</h4>
  {view.reports.length?view.reports.map(r=><button key={r.id} type="button" className={'hw-realm-rep s-'+r.severity} title="Look there (right-click to dismiss)"
    onClick={()=>{engine.focusMinimap(r.x,r.z);engine.pushHud();}} onContextMenu={e=>{e.preventDefault();dismissReport(g,r.id);refresh();}}>
    <b>{r.severity}</b><span>{r.text}</span></button>):<small>Nothing to report.</small>}
  <h4>Stewards</h4>
  {view.places.map(p=><div key={p.key} className="hw-realm-place">
   <div className="hw-realm-row"><b>{p.label}</b><small>{p.steward?`${p.steward} (${p.via}, ${p.competence}%)`:'No steward: standing orders only'}</small></div>
   <div className="hw-realm-row">
    <select aria-label={`Stance for ${p.label}`} value={p.stance} onChange={e=>{setPolicyStance(g,p.scope,e.target.value as Stance);refresh();}}>
     {STEWARD_STANCES.map(s=><option key={s} value={s}>{STANCE_LABEL[s]}</option>)}
    </select>
    <button type="button" onClick={()=>{setPolicyPaused(g,p.scope,!p.paused);refresh();}}>{p.paused?'Hand back':'Take over'}</button>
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
 </section>;
}
