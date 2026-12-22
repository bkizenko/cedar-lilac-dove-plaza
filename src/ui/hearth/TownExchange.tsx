import {useState} from 'react';
import type {Engine} from '@/game/engine';
import {ITEM_NAMES} from '@/game/production';
import {exchangeHalls,exportsForTown,type TownGood} from '@/game/townExchange';
import './townExchange.css';

export function TownExchange({engine,hallId}:{engine:Engine;hallId:number}){
 const g=engine.game,halls=exchangeHalls(g),hall=halls.find(h=>h.id===hallId),route=hall?.townTrade;
 const destinations=halls.filter(h=>h!==hall),imports=halls.filter(h=>h.townTrade?.to===hallId);
 const name=(id:number)=>g.state.communities?.find(c=>c.hall===id)?.name??'Hall '+id;
 const [good,pick]=useState<TownGood>(route?.good??'pottery');
 const [to,select]=useState(route?.to??destinations[0]?.id);
 const [msg,say]=useState(''),[busy,block]=useState(false);
 if(!hall||!g.state.settlements||(!destinations.length&&!route))return null;
 async function send(id:number|null){
  if(busy||engine.disposed)return;
  const epoch=engine.dispatchEpoch;
  block(true);
  try{
   const result=await engine.dispatch({kind:'town-export',from:hallId,to:id,good},{selectedUnitIds:[]},{notice:false});
   if(!engine.disposed&&epoch===engine.dispatchEpoch)say(result.reason);
  }catch{say('The route could not be changed.');}finally{block(false);}
 }
 return <details className="hw-exchange">
  <summary>Trade between towns · {imports.length} in · {route?1:0} out</summary>
  {imports.map(h=><p key={h.id}>{name(h.id)} → {h.townTrade!.delivered} {ITEM_NAMES[h.townTrade!.good]} received</p>)}
  {route&&<p>{ITEM_NAMES[route.good]} → {name(route.to)} · {halls.some(h=>h.id===route.to)?route.delivered+' delivered':'Destination lost'}</p>}
  <div>
   <select aria-label="Goods to export" value={good} onChange={e=>pick(e.target.value as TownGood)}>
    {exportsForTown.map(k=><option key={k} value={k}>{ITEM_NAMES[k]}</option>)}
   </select>
   <select aria-label="Importing town" value={to} onChange={e=>select(Number(e.target.value))}>
    {destinations.map(h=><option key={h.id} value={h.id}>{name(h.id)} · {Math.round(Math.hypot(h.x-hall.x,h.z-hall.z))} m</option>)}
   </select>
   <button type="button" disabled={busy||!destinations.some(d=>d.id===to)} onClick={()=>send(to)}>{route?'Change export':'Set export'}</button>
   {route&&<button type="button" disabled={busy} onClick={()=>send(null)}>Stop</button>}
  </div>
  <p>{name(hallId)} sends newly made goods by hand. Both towns share your stores.</p>
  {msg&&<p role="status">{msg}</p>}
 </details>;
}
