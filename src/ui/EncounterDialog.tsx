import {useEffect,useRef} from 'react';
import type {Engine} from '@/game/engine';
import {answerEncounter} from '@/game/encounters';
import {FirstContact} from './hearth/FirstContact';
import {LeaderScreen,meetingModel} from './LeaderScreen';
import {useEscapeClose} from './hearth/escapeStack';
import {meetingSizes,placeMeeting,fixedHeight,SHRINK,OBSTACLE_SELECTORS,type Obstacle,type Rect} from './meetingPlace';
/** The meeting: a leader screen (animated leader over their people's land, their line, a few replies). Every verb of the old
 * ledger stays one tap away under More options. Escape still means "observe". */
export function EncounterDialog({engine}:{engine:Engine|null}){
 const ref=useRef<HTMLDialogElement>(null),encounter=engine?.game.state.encounter;
 // UI4 / BT9-8: on a tablet or desktop screen the meeting is always a compact non-modal card docked at the right edge, so Pause, speed, Build, Village, Ages,
 // Council and People stay reachable (a paused game must still let the player change speed). Only a phone keeps the full-screen modal.
 const phone=typeof matchMedia==='function'&&matchMedia('(max-width:760px)').matches;
 const running=!!encounter&&!phone;
 useEffect(()=>{const d=ref.current;if(!d)return;if(!encounter){d.close();return;}if(d.open)d.close();if(running)d.show();else d.showModal();return()=>d.close();},[encounter,running]);
 // UI6 / BT12-3: the card is compact (two-line speech with a "more" expander, replies pinned, 38 px reply pills) and is placed by meetingPlace() among the measured rects
 // of every HUD control: it never covers Pause/speed, Build/Village/Ages/Council/People, Explorers, the Map, the Alerts column or the handle dock (the .hw-map-wrap and
 // [data-meet-floor] controls are in the tier-1 list), may use the space left of the notes column, and stays inside the viewport. If the content is taller than the rect
 // the speech scrolls; the replies never do.
 useEffect(()=>{
  const d=ref.current;if(!running||!d)return;
  let sig='',kept:Rect|null=null;
  const read=():Obstacle[]=>{const out:Obstacle[]=[];for(const {tier,css} of OBSTACLE_SELECTORS)document.querySelectorAll<HTMLElement>(css).forEach(k=>{if(d.contains(k))return;const r=k.getBoundingClientRect();if(r.width>0&&r.height>0)out.push({x:r.left,y:r.top,w:r.width,h:r.height,tier});});return out;};
  const fit=(force?:boolean)=>{
   const view={w:window.innerWidth,h:window.innerHeight},obs=read();
   const next=[view.w,view.h,d.textContent?.length||0,d.querySelectorAll('button').length,...obs.map(o=>`${o.tier}${Math.round(o.x)},${Math.round(o.y)},${Math.round(o.w)},${Math.round(o.h)}`)].join('|');
   if(!force&&next===sig)return;sig=next;
   // The card's real height is measured (width set, max-height lifted); the floor is that height minus what the speech/sub-panel can give up, so the replies always fit.
   const st=d.style,natural=(w:number)=>{st.width=`${w}px`;st.maxHeight='none';return d.getBoundingClientRect().height;},
    floor=(w:number)=>{const total=natural(w),regions:{h:number;min:number}[]=[];for(const {css,min} of SHRINK){const el=d.querySelector<HTMLElement>(css);if(el)regions.push({h:Math.max(el.offsetHeight,el.scrollHeight),min});}return fixedHeight(total,regions);};
   const sizes=meetingSizes(view.w,natural,floor),p=placeMeeting(view,obs,sizes,kept);kept=p.ok?{x:p.x,y:p.y,w:p.w,h:p.h}:null;
   st.left=`${Math.round(p.x)}px`;st.top=`${Math.round(p.y)}px`;st.right='auto';st.width=`${p.w}px`;st.maxHeight=`${Math.round(p.h)}px`;st.setProperty('--meet-max',`${Math.round(p.h)}px`);
  };
  fit(true);const t=window.setInterval(fit,400);const onResize=()=>fit(true);window.addEventListener('resize',onResize);return()=>{window.clearInterval(t);window.removeEventListener('resize',onResize);};
 },[running,encounter]);
 // Escape means "observe" (a non-modal dialog gets no native cancel event, so it is also on the shared Escape stack).
 const dismiss=()=>{if(!engine)return;answerEncounter(engine.game,'observe');engine.canvas.focus();engine.pushHud();};
 useEscapeClose(dismiss,running);
 if(!engine||!encounter)return null;
 const model=meetingModel(engine);
 const close=()=>{engine.canvas.focus();engine.pushHud();};
 return <dialog ref={ref} className={`play-guide encounter-dialog fc ls-dialog${running?' encounter-docked':''}`} aria-labelledby="ls-name" onCancel={e=>{e.preventDefault();answerEncounter(engine.game,'observe');close();}}>
  {model?<LeaderScreen key={`${encounter.person}:${encounter.stranger}`} engine={engine} model={model} onClose={close} onDismiss={running?dismiss:undefined} more={<FirstContact engine={engine} compact/>}/>
   :<FirstContact key={`${encounter.person}:${encounter.stranger}`} engine={engine}/>}
 </dialog>;
}
