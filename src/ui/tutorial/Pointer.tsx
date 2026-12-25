import {useEffect,useRef} from 'react';
import type {Engine} from '@/game/engine';
/** Where in the page the thing is now, or null while it is not there. */
export type Spot={x:number;y:number;w:number;h:number}|null;
/** A glowing frame and a hand's arrow at the one thing to press. It never takes a click itself. */
export function Pointer({engine,find,id}:{engine:Engine;find:()=>Spot;id:string}){
 const box=useRef<HTMLDivElement>(null),look=useRef(find);look.current=find;
 useEffect(()=>{
  let raf=0,shown='';
  const frame=()=>{
   raf=requestAnimationFrame(frame);const el=box.current;if(!el)return;const p=look.current();
   const text=p?`${Math.round(p.x)},${Math.round(p.y)},${Math.round(p.w)},${Math.round(p.h)},${p.y<120?1:0}`:'';if(text===shown)return;shown=text;
   el.style.visibility=p?'visible':'hidden';if(!p)return;
   el.style.transform=`translate(${Math.round(p.x)}px,${Math.round(p.y)}px)`;el.style.width=Math.round(p.w)+'px';el.style.height=Math.round(p.h)+'px';el.classList.toggle('is-low',p.y<120);
  };
  frame();return()=>cancelAnimationFrame(raf);
 },[engine,id]);
 return <div ref={box} className="ls1-point" aria-hidden="true" style={{visibility:'hidden'}}><svg viewBox="0 0 40 48" width="44" height="52"><path d="M20 46 3 25h10V3h14v22h10z"/></svg></div>;
}
