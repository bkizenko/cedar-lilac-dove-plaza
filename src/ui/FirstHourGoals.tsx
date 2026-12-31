import {useEffect,useRef,useState} from 'react';
import type {Engine} from '../game/engine';
import {knownSettlement} from '../game/barter';
import {campOffers} from '../game/foragers/camps';
import {firstHourGuide,firstSteps,type FirstGoal} from './firstHourGoals';
const HIDE_KEY='hw-first-guide-hidden';
/** A camp is only spoken of while there is somewhere to camp. Read now and then: it looks over the whole land. */
const worth=new WeakMap<object,{at:number;yes:boolean}>();
const campWorth=(g:Engine['game'])=>{const was=worth.get(g.state);if(was&&Math.abs(g.state.time-was.at)<20)return was.yes;const yes=g.state.foragers!==undefined&&campOffers(g,0).some(o=>!o.reason);worth.set(g.state,{at:g.state.time,yes});return yes;};
const hiddenStored=()=>{try{return typeof localStorage!=='undefined'&&localStorage.getItem(HIDE_KEY)==='1';}catch{return false;}};
/** Quiet first-ten-minutes strip: the next three open steps (collect, shelter, store, neighbour, first child) from live state.
 * Each step hides once done, the strip hides when all are done, and the player can dismiss it for good. Never blocks play. */
export function FirstHourGoals({engine,classic=false,onChoose}:{engine:Engine;classic?:boolean;onChoose?:(action:FirstGoal['action'])=>void}){
 const [hidden,setHidden]=useState(hiddenStored);
 const g=engine.game,ref=useRef<HTMLElement|null>(null);
 const goals=hidden||g.state.tutorial?.active||g.fieldOnly||g.state.away||g.state.age>=4?[]:firstHourGuide(g.state,b=>g.finished(b as never),t=>knownSettlement(g,t),firstSteps(g.state,g.state.units)).filter(goal=>goal.action!=='camp'||campWorth(g));
 const shown=!classic&&goals.length>0;
 // The handle dock starts below this card (handleDock.css reads --hw-goals-bottom), so Realm...Forces never cover the tips.
 useEffect(()=>{
  const el=ref.current,root=el?.closest('.hw') as HTMLElement|null;if(!shown||!el||!root)return;
  const set=()=>{if(innerWidth<=760)root.style.removeProperty('--hw-goals-bottom');else root.style.setProperty('--hw-goals-bottom',Math.ceil(el.getBoundingClientRect().bottom-root.getBoundingClientRect().top)+'px');};
  set();const ro=typeof ResizeObserver==='function'?new ResizeObserver(set):null;ro?.observe(el);addEventListener('resize',set);
  return()=>{ro?.disconnect();removeEventListener('resize',set);root.style.removeProperty('--hw-goals-bottom');};
 },[shown,goals.length]);
 if(hidden||!goals.length)return null;
 const hide=()=>{try{localStorage.setItem(HIDE_KEY,'1');}catch{/* private mode: hide for this session */}setHidden(true);};
 if(!classic&&onChoose){
  return <aside ref={ref} className="hw-goals hw-camp-guide" aria-label="Next things to do" data-first-hour-goals>
   <button type="button" className="hw-goals-hide" aria-label="Hide the first steps guide" onClick={hide}>Hide</button>
   <strong>First steps</strong>
   <ol>{goals.map(({action,label},i)=><li key={action}><button type="button" onClick={()=>onChoose(action)}><b>{i+1}</b>{label}</button></li>)}</ol>
  </aside>;
 }
 return <aside ref={ref} className={classic?'hud-panel text-base leading-snug px-2 py-1':'hw-goals'} aria-label="Next things to do" data-first-hour-goals>
  <strong>Next</strong><button type="button" className={classic?"float-right min-h-11 min-w-11 px-2 underline":"hw-goals-hide"} aria-label="Hide the first steps guide" onClick={hide}>Hide</button><ol>{goals.map(({action,classic})=><li key={action}>{classic}</li>)}</ol>
 </aside>;
}
