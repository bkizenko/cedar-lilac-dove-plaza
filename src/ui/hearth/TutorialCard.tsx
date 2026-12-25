import {every,stopEvery} from '@/game/restClock';
import {useEffect,useRef} from 'react';
import {GraduationCap,X,Minimize2,ChevronLeft,Check,Circle} from 'lucide-react';
import type {Engine} from '@/game/engine';
import {TUTORIAL_STEPS,advanceTutorial,currentStep,nextTutorialStep,previousTutorialStep,skipTutorial,resumeTutorial,setTutorialHints,tutorialProgress,type TutorialContext} from '@/game/tutorial';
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
/** Guided first hour. Steps complete from game state and the camera (re-checked on every HUD refresh) or with Next;
 * Back, Skip and Minimise are always available. One card, in the left panel column; minimised it is the chip in the main bar (TutorialChip),
 * which also restores it and resumes a skipped tutorial. The step counter is on both. */
export function TutorialCard({engine,season}:{engine:Engine;season:string}){
 const s=engine.game.state,t=s.tutorial,ctx=contextOf(engine,season);
 if(t&&advanceTutorial(s,season,ctx)){/* state advanced during render; the HUD refresh that triggered it is the next paint */}
 const step=currentStep(t,s),shown=!!t&&t.active&&t.hints&&!!step;
 useEffect(()=>{
  const root=document.documentElement;
  if(shown&&step?.target)root.dataset.hwTut=step.target;else delete root.dataset.hwTut;
  return()=>{delete root.dataset.hwTut;};
 },[shown,step?.target]);
 useTutorialHighlight(step?.highlight,shown);
 const bar=useRef<HTMLElement|null>(null),fill=t?Math.round(tutorialProgress(t).fraction*100):0;
 useEffect(()=>{bar.current?.style.setProperty('--tut-fill',fill+'%');},[fill,shown]);
 if(!t||!shown)return null;
 const poke=()=>engine.pushHud();
 const p=tutorialProgress(t),inChapter=TUTORIAL_STEPS.map((x,i)=>({x,i})).filter(({x})=>x.chapter===step!.chapter);
 return <section className="hw-tut" role="status" aria-label="Tutorial" data-step={step!.id}>
  <header><GraduationCap size={24}/><span className="hw-tut-n">{step!.chapter} · step {t.step+1} of {p.total}</span>
   <button type="button" className="hw-tut-x" aria-label="Minimise tutorial" title="Minimise to the chip in the main bar" onClick={()=>{setTutorialHints(s,false);poke();}}><Minimize2 size={24}/></button></header>
  <div className="hw-tut-bar" role="progressbar" aria-label="Tutorial progress" aria-valuemin={0} aria-valuemax={p.total} aria-valuenow={t.step}><i ref={bar}/></div>
  <h3>{step!.title}</h3>
  <p>{step!.text}</p>
  {!!step!.keys?.length&&<p className="hw-tut-keys" aria-label="Keys">{step!.keys.map(k=><kbd key={k}>{k}</kbd>)}</p>}
  <ul className="hw-tut-goals" aria-label="Goals">{inChapter.map(({x,i})=><li key={x.id} className={i<t.step?'is-done':i===t.step?'is-now':''}>{i<t.step?<Check size={16} aria-label="done"/>:<Circle size={14} aria-hidden/>}<span>{x.goal}</span>{i===t.step&&!x.done&&<em> · press Next</em>}</li>)}</ul>
  <footer>
   <button type="button" onClick={()=>{skipTutorial(s);poke();}}><X size={24}/>Skip</button>
   <span className="hw-tut-nav">
    <button type="button" aria-label="Previous step" disabled={t.step===0} onClick={()=>{previousTutorialStep(s,season,ctx);poke();}}><ChevronLeft size={16}/></button>
    <button type="button" className="hw-tut-next" onClick={()=>{nextTutorialStep(s,season,ctx);poke();}}>{step!.done?'Skip step':'Next'}</button>
   </span>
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
