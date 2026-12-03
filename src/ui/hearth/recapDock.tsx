import {useEffect,useRef,useSyncExternalStore} from 'react';
import {ScrollText} from 'lucide-react';
import {DockSlot} from './HandleDock';
import {publishRecap,clearRecap,recapNotes,subscribeRecap,expireRecap,type RecapNote} from './recapStore';
export {RECAP_TTL_MS,type RecapNote} from './recapStore';

/** UI5 / BT10-2: the "Previously", "While you were away", "Loaded" and "Older save" notes used to float at left:88 top:92 over the Realm..Riding
 *  handle row. They now share one compact handle in the handle dock (one handle, one panel in the dock's own column, never over another handle),
 *  and each note clears itself after RECAP_TTL_MS so a recap from minutes ago never sits there stale. Presentation only; the store is module state, not game state. */
/** For a card component: publish `note` (or clear it when null) and expire it after its ttl. The component renders nothing itself in the hearth HUD. */
export function useRecapNote(note:RecapNote|null){
 const key=note?JSON.stringify([note.id,note.heading,note.tally,note.lines,note.detail]):'',latest=useRef(note);latest.current=note;
 useEffect(()=>{
  const n=latest.current;if(!n)return;
  publishRecap(n);
  const stop=expireRecap({...n,dismiss:()=>latest.current?.dismiss()});
  return()=>{stop();clearRecap(n.id);};
 },[key]);
}
const useNotes=()=>useSyncExternalStore(subscribeRecap,recapNotes,()=>[] as readonly RecapNote[]);
/** Mount once inside <HandleDock>. */
export function RecapDockCards(){
 const list=useNotes();
 if(!list.length)return null;
 const first=list[list.length-1],label=list.length>1?`Notes ${list.length}`:first.label;
 return <DockSlot id="recap" order={7} label={label} icon={<ScrollText size={24}/>} badge={list.length} ariaLabel={`${label}. Open`} title="Notes since you last looked">
  <div className="hw-yearcard hw-recap" role="status" aria-label="Recap" data-recap-card>
   {list.map(n=><section key={n.id} aria-label={n.heading} data-recap-note={n.id}>
    <h3>{n.heading}</h3>
    {n.tally&&<p className="hw-prev-tally">{n.tally}</p>}
    {n.lines&&n.lines.length>0&&<ul>{n.lines.map((l,i)=><li key={i}>{l}</li>)}</ul>}
    {n.detail&&n.detail.items.length>0&&<details><summary>{n.detail.summary}</summary><ul>{n.detail.items.map((l,i)=><li key={i}>{l}</li>)}</ul></details>}
    <div className="hw-yearcard-actions"><button type="button" className="min-h-11 px-2" aria-label={'Dismiss '+n.heading.toLowerCase()} onClick={()=>{n.dismiss();clearRecap(n.id);}}>Dismiss</button></div>
   </section>)}
  </div>
 </DockSlot>;
}
