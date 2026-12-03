import {useEffect,useRef} from 'react';
import type {Engine} from '@/game/engine';
import {answerEncounter} from '@/game/encounters';
import {FirstContact} from './hearth/FirstContact';
import {LeaderScreen,meetingModel} from './LeaderScreen';
/** The meeting: a leader screen (animated leader over their people's land, their line, a few replies). Every verb of the old
 * ledger stays one tap away under More options. Escape still means "observe". */
/** From this viewport width the docked meeting sits left of the notes column instead of under its chips. */
export const MEET_BESIDE_NOTES=1240;
export function EncounterDialog({engine}:{engine:Engine|null}){
 const ref=useRef<HTMLDialogElement>(null),encounter=engine?.game.state.encounter;
 // UI4 / BT9-8: on a tablet or desktop screen the meeting is always a compact non-modal card docked at the right edge, so Pause, speed, Build, Village, Ages,
 // Council and People stay reachable (a paused game must still let the player change speed). Only a phone keeps the full-screen modal.
 const phone=typeof matchMedia==='function'&&matchMedia('(max-width:760px)').matches;
 const running=!!encounter&&!phone;
 useEffect(()=>{const d=ref.current;if(!d)return;if(!encounter){d.close();return;}if(d.open)d.close();if(running)d.show();else d.showModal();return()=>d.close();},[encounter,running]);
 // UI5 / BT10-6: below 1240 px the notes column (Alerts toggle, first chip rows) and the card share the right edge, so the card starts under the chip rows
 // and stops above the minimap; the replies stay pinned at the bottom of the card (CSS) so "Part as friends" never needs an inner scroll to find.
 useEffect(()=>{
  const d=ref.current;if(!running||!d)return;
  // PLAY2 / BT11b-7: the card also stops above every corner control it sits over horizontally (Explorers, the Map card): it used to cover ~4.5k px2 of each.
  const floorOf=(top:number)=>{const me=d.getBoundingClientRect();let floor=window.innerHeight-(window.innerWidth<=1100?360:340);
   document.querySelectorAll<HTMLElement>('.hw-map-wrap,[data-meet-floor]').forEach(k=>{const r=k.getBoundingClientRect();if(r.height>0&&r.top>top&&r.left<me.right&&r.right>me.left)floor=Math.min(floor,r.top-8);});return floor;};
  const fit=()=>{const w=window.innerWidth;let top=92;
   if(w<MEET_BESIDE_NOTES){const kids=document.querySelectorAll<HTMLElement>('.hw-notes>*:not(.hw-note)');let bottom=0;kids.forEach(k=>{const r=k.getBoundingClientRect();if(r.height>0&&r.bottom>bottom)bottom=r.bottom;});
    top=Math.max(92,Math.ceil(bottom)+8);d.style.setProperty('--meet-top',`${top}px`);}else d.style.removeProperty('--meet-top');
   d.style.setProperty('--meet-max',`${Math.max(200,Math.floor(floorOf(top)-top))}px`);};
  fit();const t=window.setInterval(fit,400);window.addEventListener('resize',fit);return()=>{window.clearInterval(t);window.removeEventListener('resize',fit);};
 },[running,encounter]);
 if(!engine||!encounter)return null;
 const model=meetingModel(engine);
 const close=()=>{engine.canvas.focus();engine.pushHud();};
 return <dialog ref={ref} className={`play-guide encounter-dialog fc ls-dialog${running?' encounter-docked':''}`} aria-labelledby="ls-name" onCancel={e=>{e.preventDefault();answerEncounter(engine.game,'observe');close();}}>
  {model?<LeaderScreen key={`${encounter.person}:${encounter.stranger}`} engine={engine} model={model} onClose={close} more={<FirstContact engine={engine} compact/>}/>
   :<FirstContact key={`${encounter.person}:${encounter.stranger}`} engine={engine}/>}
 </dialog>;
}
