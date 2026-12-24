import {useEffect,useRef,useState} from 'react';
import {Flag,ShieldAlert} from 'lucide-react';
import type {Engine} from '@/game/engine';
import {choiceLabels,optionId} from '@/game/settlements/decisions';
import {TERM_DEFS} from '@/game/settlements/terms';

/** A rare change in sovereignty deserves an interruption, not a hidden badge. */
export function SettlementIndependenceDialog({engine,tick:_tick}:{engine:Engine|null;tick?:unknown}){
 const ref=useRef<HTMLDialogElement>(null),pausedByUs=useRef(false);
 const [seen,setSeen]=useState<string[]>([]),[note,setNote]=useState('');
 const g=engine?.game,s=g?.state,now=s?.time??0;
 const pending=s?.settlements?.halls.find(h=>h.stage==='breakaway'&&h.allegiance===0&&h.decision&&h.decision.expiresAt>now&&!seen.includes('claim:'+h.hall+':'+h.decision.expiresAt));
 const lost=s?.settlements?.departed?.slice().reverse().find(h=>(h.how==='expired'||h.how==='coerceFailed')&&now-h.at<900&&!seen.includes('lost:'+h.hall+':'+h.at));
 const active=pending??lost,key=pending?'claim:'+pending.hall+':'+pending.decision!.expiresAt:lost?'lost:'+lost.hall+':'+lost.at:'';
 const otherModal=typeof document!=='undefined'&&Array.from(document.querySelectorAll<HTMLDialogElement>('dialog[open]')).some(d=>d!==ref.current);
 const open=!!active&&!!engine&&(!otherModal||!!ref.current?.open);
 const resume=()=>{if(pausedByUs.current&&engine&&!engine.disposed){pausedByUs.current=false;engine.setPaused(false);}};
 useEffect(()=>{
  const d=ref.current;if(!d||!engine){resume();return;}
  if(open){if(!d.open)d.showModal();if(!engine.game.state.paused){engine.setPaused(true);pausedByUs.current=true;}}
  else{if(d.open)d.close();resume();}
 },[open,key,engine]);
 useEffect(()=>()=>resume(),[engine]);
 if(!engine||!g||!s||!active)return null;
 const name=s.communities?.find(c=>c.hall===active.hall)?.name??(lost?s.tribes[lost.team]?.name:undefined)??'A town';
 const grievance=pending?.terms.filter(t=>t.value<0).sort((a,b)=>a.value-b.value)[0];
 const acknowledge=()=>{setSeen(a=>[...a.slice(-63),key]);setNote('');resume();engine.canvas.focus();};
 const hall=s.buildings.find(b=>b.id===active.hall);
 return <dialog ref={ref} className="play-guide ultimatum-dialog" data-settlement-independence aria-labelledby="independence-title" onCancel={e=>{e.preventDefault();acknowledge();}}>
   <div style={{display:'flex',justifyContent:'center',margin:'0 0 12px',color:'#efb58a'}}>{pending?<ShieldAlert size={50}/>:<Flag size={50}/>}</div>
   <h2 id="independence-title" style={{textAlign:'center',color:'#f1b0a0'}}>{name} {pending?'claims independence':'has left your realm'}</h2>
   {pending?<><p style={{textAlign:'center'}}><b>0 loyalty</b> · {grievance?TERM_DEFS[grievance.id].label:'Political crisis'} · {Math.ceil((pending.decision!.expiresAt-now)/60)} min to answer</p>
   <div style={{display:'grid',gap:8,margin:'16px 0'}}>{choiceLabels(g,'breakaway').map(o=><button key={o.id} type="button" onClick={async()=>{
    const r=await engine.dispatch({kind:'settlement-decision',option:optionId(pending.hall,o.id)});
    if(r.accepted)acknowledge();else setNote(r.reason);
   }}>{o.label}</button>)}</div>{note&&<p role="status">{note}</p>}
   <button type="button" onClick={acknowledge}>Decide later</button></>:
   <><p style={{textAlign:'center'}}>It is now a separate society.</p><div style={{display:'flex',gap:8,justifyContent:'center'}}>{hall&&!engine.firstPerson?.active&&<button type="button" onClick={()=>{engine.focusMinimap(hall.x,hall.z);acknowledge();}}>View town</button>}<button type="button" onClick={acknowledge}>Continue</button></div></>}
 </dialog>;
}
