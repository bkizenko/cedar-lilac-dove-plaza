import {useState} from 'react';
import {Lightbulb} from 'lucide-react';
import {FoldMin,useFold} from './fold';
import {cx,IconBtn} from './kit';
/** First-run, dismissible one-liner: interface style, map style and world graphics are switchable in Menu > Game. Remembered per viewer. */
export const STARTUP_HINT_KEY='hearthwild.ui.hintGraphics';
const seen=():boolean=>{try{return globalThis.localStorage?.getItem(STARTUP_HINT_KEY)==='1';}catch{return true;}};
const remember=()=>{try{globalThis.localStorage?.setItem(STARTUP_HINT_KEY,'1');}catch{/* hint only */}};
/** The first-run line. It lives in the status line above the main bar (never floating over the world); the Tips control in the bar (TipsToggle) brings it back. */
export function StartupHint({onOpenMenu,onOpenHelp}:{onOpenMenu:()=>void;onOpenHelp?:()=>void}){
 const [show,setShow]=useState(()=>!seen());
 const f=useFold('tips');
 if(!f.showPanel||!show)return null;
 const dismiss=()=>{remember();setShow(false);};
 return <div className={cx('hw-hint',f.cls)} role="note" aria-label="Display options hint">
  <span>Interface style and graphics: <button type="button" className="hw-hint-link" onClick={()=>{dismiss();onOpenMenu();}}>Menu</button>{onOpenHelp&&<> · Keys: <button type="button" className="hw-hint-link" onClick={()=>{dismiss();onOpenHelp();}}>Help</button></>}</span>
  <FoldMin f={f} className="hw-hint-x"/>
 </div>;
}
/** Tips: one small control in the main bar. On, hover tooltips and the first-run line show; off, both are quiet. */
export function TipsToggle(){
 const f=useFold('tips'),on=!f.collapsed;
 return <IconBtn small label={on?'Tips on':'Tips off'} tip={on?'Hover tips and hints are showing. Press to switch them off.':'Hover tips and hints are off. Press to switch them on.'} active={on} className="hw-tips" onClick={f.toggle}><Lightbulb size={24}/></IconBtn>;
}
