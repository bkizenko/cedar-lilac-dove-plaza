import {useEffect,useRef,useState} from 'react';
import {Swords,Handshake,Shield,Crown} from 'lucide-react';
import type {Engine} from '../../game/engine';
import {useOwnerReadModels} from '../useOwnerReadModels';
import {newWars} from './warPopupModel';
import {peaceOfferIssue} from '@/game/peace';
import './criticalNotice.css';
const QC={kind:'rulers-council'} as const;
/** A big, plain popup the moment a house declares war on us: what it means and the three things to do about it. */
export function WarPopup({engine,onNeighbours,blocked=false,onVisible}:{engine:Engine;onNeighbours:()=>void;blocked?:boolean;onVisible?:(open:boolean)=>void}){
 const council=useOwnerReadModels(engine,[QC])(QC).model?.council,seen=useRef<Set<number>|null>(null),[queue,setQueue]=useState<number[]>([]);
 const hostile=(council?.neighbours??[]).filter(n=>n.hostile).map(n=>n.team);
 const key=hostile.join(',');
 const enabled=!!council?.enabled;
 useEffect(()=>{
  if(!enabled)return;
  const r=newWars(seen.current,hostile);seen.current=r.next;
  if(r.fresh.length)setQueue(q=>[...q,...r.fresh.filter(t=>!q.includes(t))]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[enabled,key]);
 const team=queue[0],n=council?.neighbours.find(x=>x.team===team),open=team!==undefined&&!!n&&!blocked;
 useEffect(()=>{onVisible?.(open);return()=>onVisible?.(false);},[onVisible,open]);
 // Escape dismisses it like any dialog: an undismissable full-screen backdrop swallowed every map click (play-test tour BF1).
 useEffect(()=>{if(!open)return;const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();setQueue(q=>q.slice(1));}};window.addEventListener('keydown',key,true);return()=>window.removeEventListener('keydown',key,true);},[open,team]);
 if(!open||!n||team===undefined)return null;
 const close=()=>setQueue(q=>q.slice(1));
 return <div className="hw-critical-back" role="presentation"><section className="hw-critical-sheet" role="alertdialog" aria-modal="true" aria-label={`${n.name} declares war`}>
  <span className="hw-critical-emblem"><Swords size={104} strokeWidth={1.25}/></span><h1>{n.name} declares war</h1>
  <div className="hw-critical-actions">
   {peaceOfferIssue(engine.game,team)===null?<button type="button" className="hw-primary" onClick={()=>{void engine.dispatch({kind:'propose-peace',team},undefined,{notice:true});close();}}><Handshake size={22}/>Offer peace</button>
    :<small className="hw-warpop-why">{peaceOfferIssue(engine.game,team)}</small>}
   <button type="button" className="hw-btn-wide" onClick={()=>{void engine.dispatch({kind:'defense-horn',empire:true});close();}}><Shield size={22}/>Sound the horn</button>
   <button type="button" className="hw-btn-wide" onClick={()=>{close();onNeighbours();}}><Crown size={22}/>Open neighbours</button>
   <button type="button" className="hw-btn-wide" onClick={close}>Dismiss</button>
  </div>
 </section></div>;
}
