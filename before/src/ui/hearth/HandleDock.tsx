import {createContext,useCallback,useContext,useEffect,useMemo,useRef,useState,type KeyboardEvent,type ReactNode,type SyntheticEvent} from 'react';
import {createPortal} from 'react-dom';
import {X} from 'lucide-react';
import {useEscapeClose} from './escapeStack';
import {DOCK} from './handleDockModel';
import {REALM_GROUPS,realmGroupOf,type RealmGroup} from './hudDocks';
/** The selection card and tray stop under the real bottom of the panel column, published as --hw-hdock-bottom on .hw. */
export const HDOCK_BOTTOM_VAR='--hw-hdock-bottom';
import './handleDock.css';

/** One home for every opt-in HUD panel (Realm, Quests, Neighbours, Halls, Peoples, Legacy, Forces, Riding and siege, and the passing notices).
 *  The handles are NOT loose buttons over the world: they are the grouped Realm menu that opens above the main bar from its one Realm entry
 *  (hudDocks.ts REALM_GROUPS). The one open panel sits in the left column under the stores dock, with the tutorial card above it, so a panel
 *  never covers a control. Only one panel is open at a time, Escape closes the panel or the menu, and pointer events stop at the dock so a
 *  click on a panel never reaches the 3D canvas. A slot renders nothing at all when its card returns null: the card does not mount a DockSlot. */
type Ctx={openId:string|null;toggle:(id:string)=>void;close:(id:string)=>void;groupEl:(panel:string)=>HTMLElement|null;panelEl:HTMLElement|null;modalRoot:()=>Element;report:(id:string,badge:number|null)=>void;returnFocus:()=>void};
const DockCtx=createContext<Ctx|null>(null);
/** Lets a card inside a slot shut its own panel (the volunteer-party card closes on an answer or Later). */
export function useDockToggle(){return useContext(DockCtx)?.toggle;}
export function useDockClose(){return useContext(DockCtx)?.close;}
const stop=(e:SyntheticEvent)=>e.stopPropagation();
const stops={onPointerDown:stop,onPointerUp:stop,onMouseDown:stop,onMouseUp:stop,onClick:stop,onDoubleClick:stop,onWheel:stop,onTouchStart:stop,onContextMenu:stop};
export type RealmSummary={/** panels on offer */count:number;/** waiting items across them */badge:number;/** a panel is open */open:boolean};
/** BT6-9: the dock panel and the Build tray share the lower-left of the screen, so they take turns:
 *  opening a panel calls `onPanelOpen` (the HUD shuts the tray) and a tray that opens (`yieldTo` true) shuts the panel and the menu.
 *  `menuHost` is the slot above the main bar where the Realm menu is drawn; `menu` / `onMenu` are owned by the HUD so the bar's Realm entry can toggle it. */
export function HandleDock({request,children,onPanelOpen,yieldTo=false,menu=false,onMenu,menuHost=null,onSummary}:{request?:{id:string};children?:ReactNode;onPanelOpen?:()=>void;yieldTo?:boolean;menu?:boolean;onMenu?:(open:boolean)=>void;menuHost?:HTMLElement|null;onSummary?:(s:RealmSummary)=>void}){
 const [groups,setGroups]=useState<Partial<Record<RealmGroup,HTMLElement|null>>>({}),[panelEl,setPanelEl]=useState<HTMLElement|null>(null);
 const groupRefs=useMemo(()=>Object.fromEntries(REALM_GROUPS.map(g=>[g.id,(el:HTMLElement|null)=>{if(el)setGroups(p=>p[g.id]===el?p:{...p,[g.id]:el});}])) as Record<RealmGroup,(el:HTMLElement|null)=>void>,[]); // stable: an inline ref callback re-fires null then node every render and looped setState (React #185)
 const rootRef=useRef<HTMLDivElement|null>(null),menuRef=useRef<HTMLDivElement|null>(null);
 const [openId,setOpenId]=useState<string|null>(null),[badges,setBadges]=useState<Record<string,number>>({});
 const lastRequest=useRef(request);
 useEffect(()=>{
  if(request&&request!==lastRequest.current){lastRequest.current=request;setOpenId(request.id);}
 },[request]);
 const setMenu=useCallback((v:boolean)=>onMenu?.(v),[onMenu]);
 useEffect(()=>{if(yieldTo){setOpenId(null);setMenu(false);}},[yieldTo,setMenu]);
 useEffect(()=>{
  // The column (tutorial card, open panel) publishes its real bottom edge on .hw; the selection card stops under it (docks.css). A ResizeObserver never
  // sees a move, so re-publish when .hw's inline custom properties change (the Next and Road stops cards push the column down), after fonts load, and on the next frames.
  const el=rootRef.current,root=el?.closest<HTMLElement>('.hw');if(!root||!el)return;
  const publish=()=>{const r=el.getBoundingClientRect(),v=r.height>0?`${Math.ceil(r.bottom)}px`:'';if(root.style.getPropertyValue(HDOCK_BOTTOM_VAR)===v)return;if(v)root.style.setProperty(HDOCK_BOTTOM_VAR,v);else root.style.removeProperty(HDOCK_BOTTOM_VAR);};
  publish();const ro=typeof ResizeObserver==='function'?new ResizeObserver(publish):null;ro?.observe(el);window.addEventListener('resize',publish);
  const mo=typeof MutationObserver==='function'?new MutationObserver(publish):null;mo?.observe(root,{attributes:true,attributeFilter:['style']});
  const raf=requestAnimationFrame(()=>{publish();requestAnimationFrame(publish);});void document.fonts?.ready?.then(publish);
  return()=>{ro?.disconnect();mo?.disconnect();cancelAnimationFrame(raf);window.removeEventListener('resize',publish);root.style.removeProperty(HDOCK_BOTTOM_VAR);};
 },[]);
 const report=useCallback((id:string,n:number|null)=>setBadges(b=>{if(n===null){if(!(id in b))return b;const c={...b};delete c[id];return c;}return b[id]===n?b:{...b,[id]:n};}),[]);
 useEffect(()=>{if(openId&&!(openId in badges))setOpenId(null);},[badges,openId]);
 useEscapeClose(()=>setMenu(false),menu);
 // Opening the menu puts the keyboard on its first entry; arrow keys walk the entries.
 useEffect(()=>{if(menu)menuRef.current?.querySelector<HTMLElement>('button')?.focus({preventScroll:true});},[menu]);
 const toggle=useCallback((id:string)=>{setOpenId(o=>o===id?null:id);setMenu(false);onPanelOpen?.();},[onPanelOpen,setMenu]);
 const close=useCallback((id:string)=>setOpenId(o=>o===id?null:o),[]);
 const modalRoot=useCallback(()=>rootRef.current?.closest('.hw')??document.body,[]);
 const groupEl=useCallback((panel:string)=>groups[realmGroupOf(panel)]??null,[groups]);
 const returnFocus=useCallback(()=>{rootRef.current?.closest('.hw')?.querySelector<HTMLElement>('[data-dock-entry=realm]')?.focus({preventScroll:true});},[]);
 const ctx=useMemo<Ctx>(()=>({openId,toggle,close,groupEl,panelEl,modalRoot,report,returnFocus}),[openId,toggle,close,groupEl,panelEl,modalRoot,report,returnFocus]);
 const count=Object.keys(badges).length,total=Object.values(badges).reduce((a,b)=>a+b,0);
 useEffect(()=>{onSummary?.({count,badge:total,open:openId!==null});},[onSummary,count,total,openId]);
 useEffect(()=>()=>onSummary?.({count:0,badge:0,open:false}),[onSummary]);
 const arrows=(e:KeyboardEvent<HTMLDivElement>)=>{
  const step=e.key==='ArrowRight'||e.key==='ArrowDown'?1:e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:0;if(!step)return;
  const all=[...(menuRef.current?.querySelectorAll<HTMLElement>('button')??[])],i=all.indexOf(document.activeElement as HTMLElement);if(!all.length)return;
  e.preventDefault();all[(i+step+all.length)%all.length]?.focus({preventScroll:true});
 };
 const menuNode=<div ref={menuRef} className="hw-realm-menu" role="group" aria-label="Realm panels" hidden={!menu||count===0} onKeyDown={arrows} {...stops}>
  <header><h3>Realm</h3><button type="button" className="hw-dock-x" onClick={()=>{setMenu(false);returnFocus();}} aria-label="Close the realm menu" title="Close · Esc"><X size={DOCK.handleChrome.icon}/></button></header>
  {REALM_GROUPS.map(g=><section key={g.id} className="hw-realm-group" data-group={g.id} aria-label={g.label}><h4>{g.label}</h4><div ref={groupRefs[g.id]} className="hw-dock-handles"/></section>)}
 </div>;
 return <DockCtx.Provider value={ctx}>
  <div ref={rootRef} className="hw-hdock" {...stops}>
   {children}
   <div ref={setPanelEl} className="hw-dock-panelslot"/>
  </div>
  {menuHost&&createPortal(menuNode,menuHost)}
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
 const open=ctx.openId===id||!!forceOpen,host=ctx.groupEl(id);
 const shut=()=>{ctx.close(id);onClose?.();};
 const handle=<button ref={btn} type="button" className={'hw-dock-handle'+(open?' is-open':'')} style={order===undefined?undefined:{order}} aria-expanded={open} aria-label={ariaLabel??`Show ${label.toLowerCase()}`} title={title} onClick={()=>{ctx.toggle(id);if(open)onClose?.();}}>{icon}<span>{label}</span>{badge>0&&<i>{badge}</i>}</button>;
 const frame=<Frame label={label} modal={!!modal} onClose={shut} back={btn} fallback={ctx.returnFocus}>{children}</Frame>;
 return <>
  {host&&createPortal(handle,host)}
  {open&&(modal?createPortal(frame,ctx.modalRoot()):ctx.panelEl&&createPortal(frame,ctx.panelEl))}
 </>;
}
function Frame({label,modal,onClose,back,fallback,children}:{label:string;modal:boolean;onClose:()=>void;back:{current:HTMLButtonElement|null};fallback:()=>void;children:ReactNode}){
 const ref=useRef<HTMLElement|null>(null);
 useEscapeClose(onClose,true);
 useEffect(()=>{const el=ref.current;(modal?el?.querySelector<HTMLElement>('[role=dialog]'):el)?.focus({preventScroll:true});return()=>{const a=document.activeElement;if(!a||a===document.body||el?.contains(a)){if(back.current?.offsetParent)back.current.focus({preventScroll:true});else fallback();}};},[back,modal,fallback]);
 if(modal)return <div ref={ref as {current:HTMLDivElement|null}} className="hw-contents" onPointerDown={stop} onMouseDown={stop} onWheel={stop}>{children}</div>;
 return <section ref={ref} tabIndex={-1} className="hw-dock-panel" aria-label={label}><header><h3>{label}</h3><button type="button" className="hw-dock-x" onClick={onClose} aria-label={`Minimise ${label.toLowerCase()}`}><X size={DOCK.handleChrome.icon}/></button></header>{children}</section>;
}
