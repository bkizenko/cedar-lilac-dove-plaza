import {useId,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {layout} from './hearth/hudLayout';
import {placeClockTip,placeTip,type TipPlace} from './tooltipPlace';
// A resize can move the old control out from under the pointer without
// sending mouseleave. Only the current hint should remain on screen.
const OPEN_TIP='hearthwild:show-tip';

/** Brief game help on hover/focus, outside scrolling HUD panels. */
export function GameTooltip({title,description,children}:{title:string;description?:string;children:ReactNode}){
 const id=useId(),[position,setPosition]=useState<TipPlace|null>(null);
 const anchor=useRef<HTMLSpanElement>(null),tip=useRef<HTMLDivElement>(null);
 const open=position!==null;
 useLayoutEffect(()=>{
  if(!open)return;
  const dismiss=(event:Event)=>{if(event.target!==anchor.current)setPosition(null);};
  window.addEventListener(OPEN_TIP,dismiss);
  return ()=>window.removeEventListener(OPEN_TIP,dismiss);
 },[open]);
 // Measure only an open tip. Hearth tips shrink to their text, so a fixed
 // 280px estimate can overlap a neighbouring dock or wrap near an edge.
 useLayoutEffect(()=>{
  const el=tip.current,source=anchor.current;
  if(!position||!el||!source)return;
  const update=()=>{
   const view={w:window.innerWidth,h:window.innerHeight};
   const a=source.getBoundingClientRect(),row=source.closest('.hw-speed');
   if(row&&!el.style.width)el.style.width='max-content';
   const size=el.getBoundingClientRect();
   let next:TipPlace|null;
   if(row){
    const occupied=document.querySelectorAll('.hw-notes,.hw-moment,.hw-rail,.hw-dispute,.hw-goals,.hw-res-pop,.hw-map-wrap,.hw-sel,.hw-dock,.hw-hint,.hw-camp-guide,.hw-ult-strip,.hw-dock-panel,.hw-war-declaration,.hw-deedpop,.hw-camp-orders');
    const boxes=Array.from(occupied,e=>e.getBoundingClientRect()).filter(r=>r.width&&r.height);
    next=placeClockTip(a,row.getBoundingClientRect(),size,view,boxes);
    if(!next){setPosition(null);return;}
   }else next=placeTip(a,size.height,view);
   if(next.top!==position.top||next.above!==position.above||next.left!==position.left)setPosition(next);
  };
  update();
  window.addEventListener('resize',update);
  return ()=>window.removeEventListener('resize',update);
 });
 // Minimised Tips still leave each button's accessible label in place.
 const show=(element:HTMLElement)=>{
  if(layout.isCollapsed('tips'))return;
  element.dispatchEvent(new Event(OPEN_TIP,{bubbles:true}));
  setPosition(placeTip(element.getBoundingClientRect(),0,{w:window.innerWidth,h:window.innerHeight}));
 };
 return <span ref={anchor} className="game-tooltip-anchor" data-tooltip-title={title} data-tooltip-description={description} aria-describedby={position?id:undefined} onMouseEnter={e=>show(e.currentTarget)} onMouseLeave={()=>setPosition(null)} onFocusCapture={e=>show(e.currentTarget)} onBlurCapture={()=>setPosition(null)} onKeyDown={e=>{if(e.key==='Escape')setPosition(null);}}>{children}{position&&typeof document!=='undefined'&&createPortal(<div ref={tip} role="tooltip" id={id} className="game-tooltip" style={{left:position.left,top:position.top,transform:position.above?'translateY(-100%)':undefined}}><strong>{title}</strong>{description&&<span>{description}</span>}</div>,document.body)}</span>;
}
