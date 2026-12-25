import {useEffect,useState} from 'react';
import type {Engine} from '@/game/engine';
/** The box drawn round people. It moves twenty times a second, so it is drawn alone: the panels stay as they are. */
export function DragBox({engine}:{engine:Engine|null}){
 const [drag,setDrag]=useState<{sx:number;sy:number;x:number;y:number}|null>(null);
 useEffect(()=>{if(!engine)return;const t=window.setInterval(()=>{const d=engine.getDragRect();setDrag(old=>d?old&&old.x===d.x&&old.y===d.y&&old.sx===d.sx&&old.sy===d.sy?old:{sx:d.sx,sy:d.sy,x:d.x,y:d.y}:null);},50);return()=>window.clearInterval(t);},[engine]);
 if(!drag)return null;
 return <div className="pointer-events-none absolute z-20 rounded-sm border-2 border-white bg-white/15" style={{left:Math.min(drag.sx,drag.x),top:Math.min(drag.sy,drag.y),width:Math.abs(drag.x-drag.sx),height:Math.abs(drag.y-drag.sy)}}/>;
}
