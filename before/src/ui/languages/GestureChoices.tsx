import {Hand,MessageCircle,Pointer,Gift,Handshake,Check,X,Swords,Heart,MoreHorizontal,Footprints} from 'lucide-react';
import type {ReactNode} from 'react';
import {gestureChoice,type GestureIcon} from '@/game/languages/view';
import './languages.css';
const ICONS:Record<GestureIcon,ReactNode>={greet:<Hand size={28}/>,speak:<MessageCircle size={28}/>,point:<Pointer size={28}/>,offer:<Gift size={28}/>,'open-hands':<Hand size={28}/>,accept:<Check size={28}/>,refuse:<X size={28}/>,demand:<Swords size={28}/>,clasp:<Handshake size={28}/>,ring:<Heart size={28}/>,more:<MoreHorizontal size={28}/>,leave:<Footprints size={28}/>};
export type GestureOption={id:string;disabled?:boolean;reason?:string};
/** Gestures tier: choices as icons with a short plain label. A locked choice keeps its icon and states why in its title. */
export function GestureChoices({options,busy,onPick}:{options:GestureOption[];busy?:boolean;onPick:(id:string)=>void}){
 return <ul className="lg-gestures" aria-label="Reply with gestures">{options.map(o=>{const gc=gestureChoice(o.id);
  return <li key={o.id}><button type="button" className="lg-gesture" data-option={o.id} disabled={o.disabled||busy} title={o.reason} aria-label={o.reason?`${gc.label}. ${o.reason}`:gc.label} onClick={()=>onPick(o.id)}>{ICONS[gc.icon]}<span>{gc.label}</span></button></li>;})}</ul>;
}
