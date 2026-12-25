import {useState} from 'react';
import {Menu as MenuIcon,Pause,Play,Volume2,VolumeX} from 'lucide-react';
import type {Engine} from '@/game/engine';
import type {HudSnapshot} from '@/game/types';
import {skinOfTeam} from '@/game/skinState';
import {UiThemeBoot,GlassLook} from '../uiTheme';
import {useLifecycleAction} from '../useLifecycleAction';
import {WorldMinimap} from '../WorldMinimap';
import {FirstPersonOverlay} from './FirstPersonOverlay';
import {useHudHotkeys} from './fold';
import {IconBtn} from './kit';
import {SelectionCard} from './parts';
import {MenuScreen} from './screens';
import './hearth.css';
import './glance.css';
import './palette.css';
import './docks.css';
import './fieldHud.css';
/** Around a battle: time, sound, menu, a small map and the orders of whoever is picked. Nothing of a village is made here at all, so nothing has to be hidden. */
export function FieldHud({hud,engine}:{hud:HudSnapshot;engine:Engine}){
 const [menu,setMenu]=useState(false),[hidden,setHidden]=useState(false),lifecycle=useLifecycleAction(engine),muted=!!engine.audio?.settings?.muted;
 useHudHotkeys({sfx:()=>{engine.audio?.toggleSfxOff();engine.pushHud();},hide:()=>setHidden(v=>!v),allPanels:()=>{}},hud.started);
 if(!hud.started)return null;
 if(hidden)return <div className="hw"><button type="button" className="hw-restore" onClick={()=>setHidden(false)}>Show interface (U)</button></div>;
 return <div className="hw is-field" data-hw="hearth">
  <UiThemeBoot/><GlassLook skin={skinOfTeam(engine.game.state,0)}/>
  <div className="fh-time" role="group" aria-label="Game speed">
   <IconBtn label={hud.paused?'Resume':'Pause'} tip="Space" active={hud.paused} onClick={()=>engine.setPaused(!hud.paused)}><Pause size={24}/></IconBtn>
   <IconBtn label="Normal speed" active={!hud.paused&&hud.speed===1} onClick={()=>engine.setSpeed(1)}><Play size={24}/></IconBtn>
   <IconBtn label="Four times speed" active={!hud.paused&&hud.speed===4} onClick={()=>engine.setSpeed(4)}><span className="hw-x4">4×</span></IconBtn>
   <IconBtn label={muted?'Sound on':'Sound off'} tip="M" active={muted} onClick={()=>{engine.toggleMute();engine.pushHud();}}>{muted?<VolumeX size={24}/>:<Volume2 size={24}/>}</IconBtn>
   <IconBtn label="Menu" onClick={()=>setMenu(true)}><MenuIcon size={24}/></IconBtn>
  </div>
  {hud.banner&&<p className="fh-say" role="status">{hud.banner}</p>}
  {engine.firstPerson.active?<FirstPersonOverlay engine={engine}/>:<>
   <div className="hw-bottom"><SelectionCard hud={hud} engine={engine} onOffer={()=>{}}/></div>
   <section className="hw-map fh-map" aria-label="Map"><WorldMinimap hud={hud} engine={engine} overlay={()=>null}/></section>
  </>}
  {menu&&<MenuScreen hud={hud} engine={engine} lifecycle={lifecycle as never} onClose={()=>setMenu(false)} onTest={()=>{}} showTestLab={false} onShowTestLab={()=>{}} onHide={()=>setHidden(true)}/>}
 </div>;
}
