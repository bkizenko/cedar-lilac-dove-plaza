import {every,stopEvery} from '@/game/restClock';
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {GraduationCap,X} from 'lucide-react';
import type {Engine} from '@/game/engine';
import {TUTORIAL_STEPS,advanceTutorial,currentStep,nextTutorialStep,skipTutorial,stageOf,resumeTutorial,setTutorialHints,tutorialProgress,type TutorialContext} from '@/game/tutorial';
import './tutorial.css';

const GLOW='hw-tut-glow';
/** Camera pose for camera steps; the view is not part of game state. */
function contextOf(engine:Engine,season:string):TutorialContext{
 const v=engine.view as unknown as {look?:{x:number;z:number};yaw?:number;dist?:number}|undefined;
 return v?.look&&typeof v.yaw==='number'&&typeof v.dist==='number'?{season,camera:{x:v.look.x,z:v.look.z,yaw:v.yaw,dist:v.dist}}:{season};
}
/** Pulse the interface elements a step points at. Selectors that match nothing are ignored; re-applied while the step is shown
 * because trays and screens mount later. CSS only, never blocks clicks. */
export function useTutorialHighlight(selectors:readonly string[]|undefined,on:boolean){
 const key=(selectors??[]).join('|');
 useEffect(()=>{
  if(!on||!key||typeof document==='undefined')return;
  const list=key.split('|');
  const apply=()=>{
   const want=new Set<Element>();
   for(const sel of list){try{document.querySelectorAll(sel).forEach(el=>want.add(el));}catch{/* bad selector in data: skip */}}
   document.querySelectorAll('.'+GLOW).forEach(el=>{if(!want.has(el))el.classList.remove(GLOW);});
   want.forEach(el=>el.classList.add(GLOW));
  };
  apply();const t=every(apply,500);
  return()=>{stopEvery(t);document.querySelectorAll('.'+GLOW).forEach(el=>el.classList.remove(GLOW));};
 },[key,on]);
}
const visible=(sel:string)=>{if(typeof document==='undefined')return false;try{return [...document.querySelectorAll<HTMLElement>(sel)].some(e=>e.offsetParent!==null);}catch{return false;}};
/** A hand that hangs over the button to press, wherever it is, and moves with it. */
function Hand({at}:{at?:string}){
 const el=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(!at)return;let id=0;const go=()=>{id=requestAnimationFrame(go);const h=el.current,t=[...document.querySelectorAll<HTMLElement>(at)].find(e=>e.offsetParent!==null);if(!h)return;if(!t){h.style.opacity='0';return;}
   const r=t.getBoundingClientRect(),above=r.top>90;h.style.opacity='1';h.dataset.side=above?'above':'below';h.style.transform=`translate(${r.left+r.width/2-24}px,${above?r.top-58:r.bottom+8}px)`;};id=requestAnimationFrame(go);return()=>cancelAnimationFrame(id);},[at]);
 return at&&typeof document!=='undefined'?createPortal(<div ref={el} className="hw-tut-hand" aria-hidden="true"><i>👇</i></div>,document.body):null;
}
/** The first hour, one thing at a time: what to do now, in a few big words, and a hand on the button. "Do it for me" presses it. */
export function TutorialCard({engine,season}:{engine:Engine;season:string}){
 const s=engine.game.state,t=s.tutorial,ctx=contextOf(engine,season);
 if(t&&advanceTutorial(s,season,ctx)){/* state advanced during render; the HUD refresh that triggered it is the next paint */}
 const step=currentStep(t,s),shown=!!t&&t.active&&t.hints&&!!step,[,look]=useState(0);
 useEffect(()=>{if(!shown)return;const id=every(()=>look(n=>n+1),400);return()=>stopEvery(id);},[shown]);
 const now=shown?stageOf(step!,s,visible):null;
 useTutorialHighlight(now?.point?[now.point]:undefined,shown);
 if(!t||!shown||!now)return null;
 const poke=()=>engine.pushHud(),p=tutorialProgress(t);
 const placing=!!s.placing&&/Click flat ground/.test(now.text);
 const help=placing?()=>{engine.placeForMe();}:now.point?()=>{const next=/for one more person/.test(now.text);if(next)engine.cycleVillager(1);[...document.querySelectorAll<HTMLElement>(now.point!)].find(e=>e.offsetParent!==null)?.click();}:/Click a person\.$/.test(now.text)?()=>{engine.cycleVillager(1);}:step!.id==='select'?()=>engine.cycleVillager(1):step!.id==='gather'?()=>{engine.cycleVillager(1);}:null;
 return <section className="hw-tut" role="status" aria-label="Tutorial" data-step={step!.id}>
  <Hand at={now.point}/>
  <h3>{step!.title}</h3>
  <p>{now.text}</p>
  {!!step!.keys?.length&&<p className="hw-tut-keys" aria-label="Keys">{step!.keys.map(k=><kbd key={k}>{k}</kbd>)}</p>}
  {now.rising!==undefined&&<div className="hw-tut-bar" role="progressbar" aria-label="Building" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(now.rising*100)}><i style={{width:Math.max(3,now.rising*100)+'%'}}/></div>}
  <footer>
   {!step!.done?<button type="button" className="hw-tut-next" onClick={()=>{nextTutorialStep(s,season,ctx);poke();}}>{t.step+1>=p.total?'Done':'Got it'}</button>:help?<button type="button" className="hw-tut-next" onClick={()=>{help();poke();}}>Do it for me</button>:<span/>}
   <span className="hw-tut-dots" role="progressbar" aria-label="Tutorial progress" aria-valuemin={0} aria-valuemax={p.total} aria-valuenow={t.step}>{TUTORIAL_STEPS.map((x,i)=><i key={x.id} className={i<t.step?'is-done':i===t.step?'is-now':''}/>)}</span>
   <button type="button" className="hw-tut-skip" onClick={()=>{if(step!.done&&t.step+1<p.total)nextTutorialStep(s,season,ctx);else skipTutorial(s);poke();}}>Skip</button>
   <button type="button" className="hw-tut-x" aria-label="Close tutorial" title="Close. The cap in the bar below brings it back" onClick={()=>{setTutorialHints(s,false);poke();}}><X size={22}/></button>
  </footer>
 </section>;
}

/** The tutorial's home in the main bar while it is unfinished: icon and step counter. Pressing it minimises the open card, restores a minimised one
 *  and resumes a skipped tutorial. Gone once the tutorial is finished. */
export function TutorialChip({engine}:{engine:Engine}){
 const s=engine.game.state,t=s.tutorial;
 if(!t||t.step>=TUTORIAL_STEPS.length)return null;
 const total=tutorialProgress(t).total,shown=t.active&&t.hints,n=`step ${t.step+1} of ${total}`;
 const label=shown?`Minimise tutorial, ${n}`:t.active?`Show tutorial, ${n}`:`Resume tutorial, ${n}`;
 return <button type="button" className="hw-tut-chip hw-ctl-s" aria-pressed={shown} aria-label={label} title={label} onClick={()=>{if(!t.active)resumeTutorial(s);else setTutorialHints(s,!t.hints);engine.pushHud();}}><GraduationCap size={24}/><b>{t.step+1}/{total}</b></button>;
}
