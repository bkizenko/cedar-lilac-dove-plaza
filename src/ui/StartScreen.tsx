import {SavedWorldsPanel} from "./SavedWorldsPanel";
import {DawnValley} from './DawnValley';
import {useEffect,useRef,useState} from 'react';
import {Play,Sparkles,GraduationCap,ChevronLeft,Mountain,Sun,Waves,Palmtree} from 'lucide-react';
import type {Engine} from '@/game/engine';
import {PRESETS} from '@/game/mapgen/presets';
import {loadProgress} from '@/game/loadProgress';
import {startTutorial} from '@/game/tutorial';
import {openingPeople,coreStartOptions,defaultStartOptions,loadStartOptions,newWorldArgs,saveStartOptions,startChoices,startSummary,TUTORIAL_START_OPTIONS,type StartMode,type StartOptions} from '@/game/startOptions';
import {buildStamp} from '@/game/buildInfo';
import {WorldOptionsForm} from './WorldSetup';
import {SavedSeedsLine} from './hearth/seedCard';
import {VALLEYS,toggleRegion} from '@/game/startingValleys';
import {drawSeed} from './PeopleMaker';
import './startScreen.css';
/** A New game opens on a freshly drawn people unless one was picked before. */
const newGameOptions=(difficulty?:StartOptions['difficulty']):StartOptions=>({...loadStartOptions(null,defaultStartOptions('new',difficulty)),skin:openingPeople(drawSeed)});
const landscapeIcons={archipelago:Waves,highland:Mountain,steppe:Sun,desert:Palmtree};

const CHOICE:Record<StartMode,{label:string;line:string;Icon:typeof Play}>={
 continue:{label:'Continue',line:'Return to your village.',Icon:Play},
 new:{label:'New game',line:'Choose a people, a map and the length of the year.',Icon:Sparkles},
 tutorial:{label:'Show me how',line:'Never played? Start here. One thing at a time.',Icon:GraduationCap},
};
/** Start a new world (or tutorial world) through the engine's existing New world path. The loading screen shows while it builds. */
export async function beginNewGame(engine:Engine,mode:'new'|'tutorial',opts:StartOptions,anyway=false):Promise<boolean>{
 saveStartOptions(opts);
 loadProgress.prepare(startSummary(mode,opts,p=>PRESETS[p]?.name??p));
 await new Promise<void>(r=>typeof requestAnimationFrame==='function'?requestAnimationFrame(()=>r()):r());
 const a=newWorldArgs(coreStartOptions(opts,engine.game.testMode),engine.game.testMode);
 const ok=await engine.configureNewWorld(a.request,a.previewRiverbanks,a.wildCraft,a.seed,anyway);
 if(ok&&mode==='tutorial'){startTutorial(engine.game.state);engine.pushHud();}
 return ok;
}
/** The start screen: Continue / New game / Tutorial, then every existing world option. Pure presentation over `onBegin`/`onContinue`. */
export function StartScreen({engine,hasSave,onContinue,onBegin,error,onRetry,onAnyway,initialMode=null}:{/** save the old village as a file, then start without shelving it */onAnyway?:()=>void;engine:Engine|null;hasSave:boolean;onContinue:()=>void;onBegin:(mode:'new'|'tutorial',o:StartOptions)=>void;error?:string;/** shown with the error when a stored village was not restored: puts the kept copies back and boots again */onRetry?:()=>void;/** open straight on this page (New game after a defeat or from the menu) */initialMode?:null|'new'|'tutorial'}){
 const [mode,setMode]=useState<null|'new'|'tutorial'>(initialMode);
 const [opts,setOpts]=useState<StartOptions>(()=>initialMode==='tutorial'?{...loadStartOptions(),...TUTORIAL_START_OPTIONS}:initialMode==='new'?newGameOptions(loadStartOptions().difficulty):loadStartOptions());
 const choices=startChoices(hasSave);
 const dialog=useRef<HTMLDivElement>(null);
 const resume=useRef(onContinue);resume.current=onContinue;
 const setOptsFromForm=(o:StartOptions)=>setOpts(o);
 const pick=(m:StartMode)=>{if(m==='continue'){onContinue();return;}
  // Nothing to choose for somebody who wants to be shown: straight in.
  if(m==='tutorial'&&engine){onBegin('tutorial',{...opts,...TUTORIAL_START_OPTIONS});return;}
  setMode(m);
  setOpts(o=>m==='tutorial'?{...o,...TUTORIAL_START_OPTIONS}:newGameOptions(o.difficulty));};
 useEffect(()=>{
  const card=dialog.current;
  if(card){
   card.scrollTop=0;
   (card.querySelector<HTMLButtonElement>(mode?'.hw-start-back':'.hw-start-choice'))?.focus({preventScroll:true});
  }
  const key=(e:KeyboardEvent)=>{
   if(e.key==='Escape'){e.preventDefault();if(mode)setMode(null);else if(hasSave)resume.current();return;}
   if(e.key!=='Tab'||!card)return;
   const stops=[...card.querySelectorAll<HTMLElement>('button:enabled,input:enabled,select:enabled,summary,a[href],[tabindex="0"]')].filter(el=>el.getClientRects().length);
   const first=stops[0],last=stops[stops.length-1];
   if(!card.contains(document.activeElement)||document.activeElement===(e.shiftKey?first:last)){
    e.preventDefault();(e.shiftKey?last:first)?.focus();
   }
  };
  window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
 },[mode,hasSave]);
 return <div className={mode?'hw-start is-setting':'hw-start is-landing'} role="dialog" aria-modal="true" aria-labelledby="hw-start-title" data-ui>
  <DawnValley/>
  <div ref={dialog} className="hw-start-card">
   {mode&&<p className="hw-start-kicker">From a single fire</p>}
   <h1 id="hw-start-title" className="hw-start-title">Hearthwild</h1>
   {!mode&&<><ul className="hw-start-choices" aria-label="Start">
    {choices.map((m,i)=>{const c=CHOICE[m],I=c.Icon;return <li key={m}><button type="button" className={i===0?'hw-start-choice is-primary':'hw-start-choice'} data-start={m} title={m==='continue'&&engine?'Return to village '+engine.game.state.seed:c.line} autoFocus={i===0} onClick={()=>pick(m)}><I size={28} aria-hidden/><span><b>{c.label}</b><small>{c.line}{m==='continue'&&engine?.game.state.seed!==undefined?` Seed ${engine.game.state.seed}.`:''}</small></span></button></li>;})}
   </ul><SavedWorldsPanel engine={engine} allowSave={false} onLoaded={onContinue}/></>}
   {mode&&<section className="hw-start-setup" aria-label={mode==='tutorial'?'Tutorial world':'New game options'}>
    <header><button type="button" className="hw-start-back" onClick={()=>setMode(null)}><ChevronLeft size={20}/>Back</button><h2>{mode==='tutorial'?'Tutorial world':'New game'}</h2></header>
    {mode==='tutorial'&&<p className="hw-start-note">A small, forgiving world with long seasons. Hints guide you step by step; skip or hide them at any time and resume from the chip.</p>}
    {mode==='new'&&<div className="hw-valleys" role="group" aria-label="Choose a climate for any map">
     {VALLEYS.map(v=>{
      const Icon=landscapeIcons[v.preset],active=opts.region===v.preset;
      return <button type="button" key={v.seed} aria-pressed={active} onClick={()=>setOpts(toggleRegion(opts,v))}>
       <b><Icon size={18} aria-hidden/>{v.name}</b><span>{({archipelago:'Cool coastal climate',highland:'Highland climate',steppe:'Dry grasslands',desert:'Arid climate'})[v.preset]}</span>
      </button>;
     })}
    </div>}
    <div className="world-setup hw-start-form"><WorldOptionsForm value={opts} onChange={setOptsFromForm} testMode={!!engine?.game.testMode}/><SavedSeedsLine engine={engine} value={opts} onChange={setOpts}/></div>
    {hasSave&&<p className="hw-start-note">Your current village will stay in Saved worlds.</p>}
    <p className="hw-start-summary" data-summary>{startSummary(mode,opts,p=>PRESETS[p]?.name??p)}</p>
    <button type="button" className="hw-start-go" disabled={!engine} onClick={()=>onBegin(mode,opts)}>{mode==='tutorial'?'Begin the tutorial':'Begin your settlement'}</button>
   </section>}
   {error&&<p className="hw-start-error" role="status">{error}</p>}
   {onAnyway&&<button type="button" className="hw-start-back" data-start-anyway onClick={onAnyway}>Save it as a file and start</button>}
   {onRetry&&<button type="button" className="hw-start-back" data-restore-retry onClick={onRetry}>Try again</button>}
   <p className="hw-start-foot">{mode?'Esc to go back':hasSave?'Esc to continue':'H for keyboard controls once in the valley'}</p>
   <p className="hw-start-stamp" data-build-stamp title="Which build is running">{buildStamp().label}</p>
  </div>
 </div>;
}
/** Whether to open the start screen at page load. `?quick` (or ?start=0) goes straight to the map, as iteration did before;
 * `?start=1` forces it. Automated browsers (navigator.webdriver: smoke tests, audits) skip it unless forced, so their scripts are unchanged. */
export function startScreenWanted(search:string,automated=false):boolean{
 const q=new URLSearchParams(search);
 if(q.get('start')==='1')return true;
 return !(automated||q.has('quick')||q.get('start')==='0');
}
