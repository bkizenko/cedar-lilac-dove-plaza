import {createContext,useCallback,useContext,useEffect,useMemo,useRef,useState,type ReactNode,type SyntheticEvent} from 'react';
import {createPortal} from 'react-dom';
import {Ellipsis,X} from 'lucide-react';
import {useEscapeClose} from './escapeStack';
import {DOCK} from './handleDockModel';
/** BT4-8: the handle rows grew from 6 to 8 handles (4 rows at 1024 px); the selection card and tray stop under the real bottom of the handles, published as --hw-hdock-bottom on .hw. */
export const HDOCK_BOTTOM_VAR='--hw-hdock-bottom';
import './handleDock.css';

/** One handle dock for every opt-in HUD panel (Realm, Quests, Halls, Peoples, Legacy).
 *  A single flex column: a row of handles, then the one open panel under it, so a panel can never cover a handle.
 *  Phones show one "More" button whose menu lists the handles. Only one panel is open at a time, Escape closes it,
 *  and pointer events stop at the dock so a click on a panel never reaches the 3D canvas.
 *  A slot renders nothing at all when its card returns null (state absent): the card simply does not mount a DockSlot. */
type Ctx={openId:string|null;toggle:(id:string)=>void;close:(id:string)=>void;handlesEl:HTMLElement|null;panelEl:HTMLElement|null;modalRoot:()=>Element;report:(id:string,badge:number|null)=>void;phone:boolean;endMenu:()=>void};
const DockCtx=createContext<Ctx|null>(null);
function usePhone(){
 const q=`(max-width:${DOCK.phoneMaxWidth}px)`;
 const [p,setP]=useState(()=>typeof matchMedia==='function'&&matchMedia(q).matches);
 useEffect(()=>{if(typeof matchMedia!=='function')return;const m=matchMedia(q),f=()=>setP(m.matches);f();m.addEventListener?.('change',f);return()=>m.removeEventListener?.('change',f);},[q]);
 return p;
}
/** Lets a card inside a slot shut its own panel (the volunteer-party card closes on an answer or Later). */
export function useDockClose(){return useContext(DockCtx)?.close;}
const stop=(e:SyntheticEvent)=>e.stopPropagation();
const count0=(b:Record<string,number>)=>Object.keys(b).length===0;
/** BT6-9: the dock panel and the Build tray share the lower-left of the screen and cannot both fit at 1024 px or on a phone, so they take turns:
 *  opening a panel (or the phone menu) calls `onPanelOpen` (the HUD shuts the tray) and a tray that opens (`yieldTo` true) shuts the panel and the menu. */
export function HandleDock({children,onPanelOpen,yieldTo=false}:{children?:ReactNode;onPanelOpen?:()=>void;yieldTo?:boolean}){
 const [handlesEl,setHandlesEl]=useState<HTMLElement|null>(null),[panelEl,setPanelEl]=useState<HTMLElement|null>(null);
 const rootRef=useRef<HTMLDivElement|null>(null);
 const [openId,setOpenId]=useState<string|null>(null),[menu,setMenu]=useState(false),[badges,setBadges]=useState<Record<string,number>>({});
 const phone=usePhone();
 useEffect(()=>{if(yieldTo){setOpenId(null);setMenu(false);}},[yieldTo]);
 useEffect(()=>{
  const root=rootRef.current?.closest<HTMLElement>('.hw');if(!root||!handlesEl||phone||count0(badges))return;
  // UI9 / BT19-4: the handles MOVE (without resizing) when the Next card or Road stops card publishes its bottom edge on .hw, and a ResizeObserver never sees a move, so the
  // published bottom went stale and the Selected card (Cooking hearth) rose over the handle chips. Re-publish when .hw's inline custom properties change, after fonts load, and on the next frames.
  const publish=()=>{const r=handlesEl.getBoundingClientRect(),v=r.height>0?`${Math.ceil(r.bottom)}px`:'';if(root.style.getPropertyValue(HDOCK_BOTTOM_VAR)===v)return;if(v)root.style.setProperty(HDOCK_BOTTOM_VAR,v);else root.style.removeProperty(HDOCK_BOTTOM_VAR);};
  publish();const ro=typeof ResizeObserver==='function'?new ResizeObserver(publish):null;ro?.observe(handlesEl);window.addEventListener('resize',publish);
  const mo=typeof MutationObserver==='function'?new MutationObserver(publish):null;mo?.observe(root,{attributes:true,attributeFilter:['style']});
  const raf=requestAnimationFrame(()=>{publish();requestAnimationFrame(publish);});void document.fonts?.ready?.then(publish);
  return()=>{ro?.disconnect();mo?.disconnect();cancelAnimationFrame(raf);window.removeEventListener('resize',publish);root.style.removeProperty(HDOCK_BOTTOM_VAR);};
 },[handlesEl,phone,badges]);
 const report=useCallback((id:string,n:number|null)=>setBadges(b=>{if(n===null){if(!(id in b))return b;const c={...b};delete c[id];return c;}return b[id]===n?b:{...b,[id]:n};}),[]);
 useEffect(()=>{if(openId&&!(openId in badges))setOpenId(null);},[badges,openId]);
 useEscapeClose(()=>setMenu(false),menu);
 const toggle=useCallback((id:string)=>{setOpenId(o=>o===id?null:id);setMenu(false);onPanelOpen?.();},[onPanelOpen]);
 const close=useCallback((id:string)=>setOpenId(o=>o===id?null:o),[]);
 const endMenu=useCallback(()=>setMenu(false),[]);
 const modalRoot=useCallback(()=>rootRef.current?.closest('.hw')??document.body,[]);
 const ctx=useMemo<Ctx>(()=>({openId,toggle,close,handlesEl,panelEl,modalRoot,report,phone,endMenu}),[openId,toggle,close,handlesEl,panelEl,modalRoot,report,phone,endMenu]);
 const count=Object.keys(badges).length,total=Object.values(badges).reduce((a,b)=>a+b,0);
 return <DockCtx.Provider value={ctx}>
  <div ref={rootRef} className="hw-hdock" data-phone={phone||undefined} hidden={count===0} onPointerDown={stop} onPointerUp={stop} onMouseDown={stop} onMouseUp={stop} onClick={stop} onDoubleClick={stop} onWheel={stop} onTouchStart={stop} onContextMenu={stop}>
   {phone&&count>0&&<button type="button" className="hw-dock-more" aria-expanded={menu} aria-label={total>0?`More panels, ${total} waiting`:'More panels'} onClick={()=>{setMenu(v=>!v);setOpenId(null);onPanelOpen?.();}}><Ellipsis size={DOCK.handleChrome.icon}/><span>More</span>{total>0&&<i>{total}</i>}</button>}
   <div ref={setHandlesEl} className="hw-dock-handles" role="group" aria-label="Panels" hidden={phone&&!menu}/>
   <div ref={setPanelEl} className="hw-dock-panelslot"/>
   {children}
  </div>
 </DockCtx.Provider>;
}
export type DockSlotProps={id:string;label:string;icon:ReactNode;badge?:number;title?:string;ariaLabel?:string;order?:number;children:ReactNode;
 /** A modal panel (the Legacy screen) renders as a centred dialog over the HUD instead of in the dock column. */
 modal?:boolean;/** Open without a click (a victory just reached). */forceOpen?:boolean;onClose?:()=>void};
export function DockSlot({id,label,icon,badge=0,title,ariaLabel,order,children,modal,forceOpen,onClose}:DockSlotProps){
 const ctx=useContext(DockCtx),btn=useRef<HTMLButtonElement|null>(null);
 const report=ctx?.report;
 useEffect(()=>{report?.(id,badge);},[report,id,badge]);
 useEffect(()=>()=>report?.(id,null),[report,id]);
 if(!ctx)return null;
 const open=ctx.openId===id||!!forceOpen;
 const shut=()=>{ctx.close(id);onClose?.();};
 const handle=<button ref={btn} type="button" className={'hw-dock-handle'+(open?' is-open':'')} style={order===undefined?undefined:{order}} aria-expanded={open} aria-label={ariaLabel??`Show ${label.toLowerCase()}`} title={title} onClick={()=>{ctx.toggle(id);if(open)onClose?.();}}>{icon}<span>{label}</span>{badge>0&&<i>{badge}</i>}</button>;
 const frame=<Frame label={label} modal={!!modal} onClose={shut} back={btn}>{children}</Frame>;
 return <>
  {ctx.handlesEl&&createPortal(handle,ctx.handlesEl)}
  {open&&(modal?createPortal(frame,ctx.modalRoot()):ctx.panelEl&&createPortal(frame,ctx.panelEl))}
 </>;
}
function Frame({label,modal,onClose,back,children}:{label:string;modal:boolean;onClose:()=>void;back:{current:HTMLButtonElement|null};children:ReactNode}){
 const ref=useRef<HTMLElement|null>(null);
 useEscapeClose(onClose,true);
 useEffect(()=>{const el=ref.current;(modal?el?.querySelector<HTMLElement>('[role=dialog]'):el)?.focus({preventScroll:true});return()=>{const a=document.activeElement;if(!a||a===document.body||el?.contains(a))back.current?.focus({preventScroll:true});};},[back,modal]);
 if(modal)return <div ref={ref as {current:HTMLDivElement|null}} style={{display:'contents'}} onPointerDown={stop} onMouseDown={stop} onWheel={stop}>{children}</div>;
 return <section ref={ref} tabIndex={-1} className="hw-dock-panel" aria-label={label}><header><h3>{label}</h3><button type="button" className="hw-dock-x" onClick={onClose} aria-label={`Minimise ${label.toLowerCase()}`}><X size={22}/></button></header>{children}</section>;
}
