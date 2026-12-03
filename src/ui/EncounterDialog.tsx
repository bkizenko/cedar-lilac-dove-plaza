import {useEffect,useRef} from 'react';
import type {Engine} from '@/game/engine';
import {answerEncounter} from '@/game/encounters';
import {FirstContact} from './hearth/FirstContact';
import {LeaderScreen,meetingModel} from './LeaderScreen';
/** The meeting: a leader screen (animated leader over their people's land, their line, a few replies). Every verb of the old
 * ledger stays one tap away under More options. Escape still means "observe". */
export function EncounterDialog({engine}:{engine:Engine|null}){
 const ref=useRef<HTMLDialogElement>(null),encounter=engine?.game.state.encounter;
 // UI4 / BT9-8: on a tablet or desktop screen the meeting is always a compact non-modal card docked at the right edge, so Pause, speed, Build, Village, Ages,
 // Council and People stay reachable (a paused game must still let the player change speed). Only a phone keeps the full-screen modal.
 const phone=typeof matchMedia==='function'&&matchMedia('(max-width:760px)').matches;
 const running=!!encounter&&!phone;
 useEffect(()=>{const d=ref.current;if(!d)return;if(!encounter){d.close();return;}if(d.open)d.close();if(running)d.show();else d.showModal();return()=>d.close();},[encounter,running]);
 if(!engine||!encounter)return null;
 const model=meetingModel(engine);
 const close=()=>{engine.canvas.focus();engine.pushHud();};
 return <dialog ref={ref} className={`play-guide encounter-dialog fc ls-dialog${running?' encounter-docked':''}`} aria-labelledby="ls-name" onCancel={e=>{e.preventDefault();answerEncounter(engine.game,'observe');close();}}>
  {model?<LeaderScreen key={`${encounter.person}:${encounter.stranger}`} engine={engine} model={model} onClose={close} more={<FirstContact engine={engine} compact/>}/>
   :<FirstContact key={`${encounter.person}:${encounter.stranger}`} engine={engine}/>}
 </dialog>;
}
