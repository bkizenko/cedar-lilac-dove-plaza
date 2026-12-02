import {useEffect,useRef,useState} from 'react';
import type {Engine} from '@/game/engine';
import {answerInvasionDemand,demandPreview,pendingDemand} from '@/game/rivalInvasion';
/** BF4: a rival's ultimatum is the one decision that can cost lives a few minutes later, so it cannot be a line in a side panel.
 * When a demand arrives a modal opens, the game pauses while it is open, and both choices show their consequence. "Think it over"
 * closes the modal (the game runs again) but leaves a persistent red strip with the countdown and an Answer button until the demand is
 * answered or lapses. */
export function UltimatumDialog({engine,tick}:{engine:Engine|null;tick?:unknown}){
 const ref=useRef<HTMLDialogElement>(null),pausedByUs=useRef(false),shown=useRef<number|null>(null);
 const [dismissed,setDismissed]=useState<number|null>(null),[note,setNote]=useState('');
 const g=engine?.game,c=g&&!engine.disposed?pendingDemand(g):undefined,p=c&&g?demandPreview(g,c.team):null;
 // BT4-9: a rival's ultimatum waits (as the strip) while a neighbour meeting is open, then raises its modal when the meeting closes; two modals never stack.
 const meeting=typeof document!=='undefined'&&!!document.querySelector('dialog.encounter-dialog[open]');
 const open=!!c&&!!p&&dismissed!==c.id&&(!meeting||!!ref.current?.open);
 const resume=()=>{if(pausedByUs.current&&engine){pausedByUs.current=false;engine.setPaused(false);}};
 useEffect(()=>{
  const d=ref.current;if(!d||!engine)return;
  if(open){if(!d.open)d.showModal();if(shown.current!==c!.id){shown.current=c!.id;if(!engine.game.state.paused){pausedByUs.current=true;engine.setPaused(true);}}}
  else{if(d.open)d.close();resume();}
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[open,c?.id]);
 useEffect(()=>()=>{if(pausedByUs.current&&engine&&!engine.disposed)engine.setPaused(false);},[engine]);
 if(!engine||!g||!c||!p)return null;
 const answer=(pay:boolean)=>{const r=answerInvasionDemand(g,c.team,pay);if(!r.accepted){setNote(r.reason);g.banner(r.reason,5);}else setNote('');resume();engine.pushHud();engine.canvas.focus();};
 const mins=Math.floor(p.secondsLeft/60),secs=String(p.secondsLeft%60).padStart(2,'0');
 return <>
  <dialog ref={ref} className="play-guide ultimatum-dialog" aria-labelledby="ultimatum-title" data-ultimatum onCancel={e=>{e.preventDefault();setDismissed(c.id);}}>
   <h2 id="ultimatum-title" style={{color:'#f1b0a0'}}>{p.rival} sends an ultimatum</h2>
   <p>Hand over <b>{p.food} food</b> and <b>{p.wood} logs</b>, or face war. You hold {p.holdFood} food and {p.holdWood} logs. {mins}:{secs} left to answer; no answer counts as a refusal.</p>
   <div style={{display:'grid',gap:'.6rem',margin:'.7rem 0'}}>
    <section><b>Pay</b><p>The goods leave your stores now. {p.rival} withdraws and keeps the peace for about {p.truceMinutes} minutes.{p.canPay?'':' Your stores cannot cover it.'}</p>
     <button type="button" disabled={!p.canPay} onClick={()=>answer(true)}>Pay {p.food} food and {p.wood} logs</button></section>
    <section><b>Refuse</b><p>{p.rival} declares war. Their host (about {p.hostEstimate} fighters) marches in about {p.prepMinutes} {p.prepMinutes===1?'minute':'minutes'}; you have {p.defenders} armed {p.defenders===1?'adult':'adults'}. People die in a lost fight, and the hall can burn or be taken.</p>
     <button type="button" onClick={()=>answer(false)}>Refuse and prepare for war</button></section>
   </div>
   {note&&<p role="status">{note}</p>}
   <button type="button" onClick={()=>setDismissed(c.id)}>Think it over (the clock keeps running)</button>
  </dialog>
  {!open&&<div role="alert" data-ultimatum-strip className="hw-ult-strip">
   <div className="flex flex-wrap items-center gap-3 rounded-md border border-red-400/70 bg-red-950/90 px-3 py-2 text-sm text-red-100 shadow-lg">
    <span>{p.rival} demands {p.food} food and {p.wood} logs, or war. {mins}:{secs} left.</span>
    {meeting?<span>Finish the meeting to answer.</span>:<button type="button" className="rounded border border-red-300/70 px-2 py-1" onClick={()=>setDismissed(null)}>Answer now</button>}
   </div></div>}
 </>;
}
