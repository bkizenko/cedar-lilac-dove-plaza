import {useMemo,useState} from 'react';
import {LocateFixed} from 'lucide-react';
import {personName} from '@/game/people';
import {townLoads} from './townLoads';
import type {Engine} from '@/game/engine';
import {ITEM_NAMES} from '@/game/production';
import {FOOD_NAMES} from '@/game/pantry';
import {exchangeHalls,foodExports,materialExports,townFoodGood,type TownGood} from '@/game/townExchange';
import './townExchange.css';

export function TownExchange({engine,hallId,onLocate}:{engine:Engine;hallId:number;onLocate?:()=>void}){
 const g=engine.game,halls=exchangeHalls(g),hall=halls.find(h=>h.id===hallId),route=hall?.townTrade;
 const destinations=halls.filter(h=>h!==hall),imports=halls.filter(h=>h.townTrade?.to===hallId);
 const label=(good:TownGood|'wood'|'stone')=>good==='wood'?'logs':good==='stone'?'stone':townFoodGood(good)?FOOD_NAMES[good]:ITEM_NAMES[good];
 const frame=Math.floor(performance.now()/1000);
 const {moving,receipts}=useMemo(()=>townLoads(g,hallId,halls),[g,hallId,engine.dispatchEpoch,frame]);
 const importsNow=moving.filter(r=>r.to===hallId).length;
 const name=(id:number)=>g.state.communities?.find(c=>c.team===0&&c.hall===id)?.name??'Hall '+id;
 const [good,pick]=useState<TownGood>(route?.good??'pottery');
 const [draft,select]=useState(route?.to);
 const to=destinations.find(h=>h.id===draft)?.id??destinations[0]?.id;
 const [msg,say]=useState(''),[busy,block]=useState(false);
 if(!hall||!g.state.settlements||(!destinations.length&&!route&&!receipts.length))return null;
 function load(row:typeof moving[number]){
  const person=row.who!==undefined?g.state.units.find(u=>u.team===0&&u.hp>0&&u.id===row.who):undefined;
  const text=row.to===hallId?'from '+name(row.from):'to '+name(row.to);
  return <div key={row.key} className="hw-town-load">
   <span>{row.receipt?'Delivered':row.paused?'Paused':'On the way'} · {row.quantity} {label(row.good)} {text}
    {person&&<small>{row.receipt?'Fitted to ':'Carried by '}{personName(person)}</small>}
   </span>
   {person&&onLocate&&!engine.firstPerson?.active&&<button type="button" aria-label={'Locate '+personName(person)} onClick={()=>{
    const live=engine.game.state.units.find(u=>u.id===person.id&&u.team===0&&u.hp>0);
    if(!live){say('This resident has left the village.');return;}
    onLocate();engine.focusMinimap(live.x,live.z);engine.pushHud();
   }}><LocateFixed size={17} aria-hidden="true"/> Locate</button>}
  </div>;
 }
 async function send(id:number|null){
  if(busy||engine.disposed)return;
  const epoch=engine.dispatchEpoch;
  block(true);
  try{
   const result=await engine.dispatch({kind:'town-export',from:hallId,to:id,good},{selectedUnitIds:[]},{notice:false});
   if(!engine.disposed&&epoch===engine.dispatchEpoch)say(result.reason);
  }catch{say('The route could not be changed.');}finally{block(false);}
 }
 return <section className="hw-exchange">
  <h3>Trade between towns{moving.length>0&&<> · {importsNow} in · {moving.length-importsNow} out</>}</h3>
  {moving.map(load)}
  {receipts.length>0&&<details><summary>Recent deliveries</summary>{receipts.map(load)}</details>}
  <details>
  <summary>Export orders · {imports.length} in · {route?1:0} out</summary>
  {imports.map(h=><p key={h.id}>{name(h.id)} → {h.townTrade!.delivered} {label(h.townTrade!.good)} received</p>)}
  {route&&<p>{label(route.good)} → {name(route.to)} · {halls.some(h=>h.id===route.to)?route.delivered+' delivered':'Destination lost'}</p>}
  <div>
   <select aria-label="Goods to export" value={good} onChange={e=>pick(e.target.value as TownGood)}>
    <optgroup label="Food">{foodExports.map(k=><option key={k} value={k}>{label(k)}</option>)}</optgroup>
    <optgroup label="Materials">{materialExports.map(k=><option key={k} value={k}>{label(k)}</option>)}</optgroup>
   </select>
   <select aria-label="Importing town" value={to} onChange={e=>select(Number(e.target.value))}>
    {destinations.map(h=><option key={h.id} value={h.id}>{name(h.id)} · {Math.round(Math.hypot(h.x-hall.x,h.z-hall.z))} m</option>)}
   </select>
   <button type="button" disabled={busy||!destinations.some(d=>d.id===to)} onClick={()=>send(to)}>{route?'Change export':'Set export'}</button>
   {route&&<button type="button" disabled={busy} onClick={()=>send(null)}>Stop</button>}
  </div>
  <p>Carriers deliver new batches to shared stores.</p>
  </details>
  {msg&&<p role="status">{msg}</p>}
 </section>;
}
