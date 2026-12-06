import {useState} from 'react';
import type {Engine} from '../game/engine';
import {clearableSelected} from '../game/huntOrder';
import {useLifecycleAction} from './useLifecycleAction';
/** Clear: stop the selected people (orders, targets, hunts) and, separately, drop the whole selection. Sits inside Contact & orders; Escape deselects, Escape twice also clears orders. */
export function SelectionClear({engine}:{engine:Engine}){
 const g=engine.game,action=useLifecycleAction(engine),[feedback,setFeedback]=useState(''),epoch=engine.dispatchEpoch;
 const people=clearableSelected(g);
 if(!people.length&&!g.selectedCritter&&!g.selectedCritters.length)return null;
 const button='min-h-11 w-full rounded-md border border-bronze/40 px-3 text-left disabled:opacity-50';
 return <div className="mt-2" aria-label="Clear">
  {people.length>0&&<button type="button" className={button} disabled={action.busy} onClick={()=>{if(engine.disposed||engine.dispatchEpoch!==epoch)return;void action.run(()=>engine.clearOrdersNow(),reply=>{if(reply.epoch===epoch&&engine.dispatchEpoch===epoch)setFeedback(reply.reason);});}}>
   Clear orders<span className="block text-[11px] text-parchment-dim">{people.length} {people.length===1?'person stops':'people stop'} what they are doing and stand by · Esc Esc</span>
  </button>}
  <button type="button" className={`${button} mt-1`} onClick={()=>engine.clearSelection()}>
   Clear selection<span className="block text-[11px] text-parchment-dim">Deselect everything · Esc</span>
  </button>
  {feedback&&<p className="mt-1 text-[11px] leading-snug" role="status">{feedback}</p>}
 </div>;
}
