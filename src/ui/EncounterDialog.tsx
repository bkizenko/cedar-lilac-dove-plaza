import {useEffect,useRef} from 'react';
import type {Engine} from '@/game/engine';
import {answerEncounter} from '@/game/encounters';
import {FirstContact} from './hearth/FirstContact';
import {LeaderScreen,meetingModel} from './LeaderScreen';
/** The meeting: a leader screen (animated leader over their people's land, their line, a few replies). Every verb of the old
 * ledger stays one tap away under More options. Escape still means "observe". */
export function EncounterDialog({engine}:{engine:Engine|null}){
 const ref=useRef<HTMLDialogElement>(null),encounter=engine?.game.state.encounter;
 useEffect(()=>{if(encounter)ref.current?.showModal();else ref.current?.close();return()=>ref.current?.close();},[encounter]);
 if(!engine||!encounter)return null;
 const model=meetingModel(engine);
 const close=()=>{engine.canvas.focus();engine.pushHud();};
 return <dialog ref={ref} className="play-guide encounter-dialog fc ls-dialog" aria-labelledby="ls-name" onCancel={e=>{e.preventDefault();answerEncounter(engine.game,'observe');close();}}>
  {model?<LeaderScreen key={`${encounter.person}:${encounter.stranger}`} engine={engine} model={model} onClose={close} more={<FirstContact engine={engine} compact/>}/>
   :<FirstContact key={`${encounter.person}:${encounter.stranger}`} engine={engine}/>}
 </dialog>;
}
