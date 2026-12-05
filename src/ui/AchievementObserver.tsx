import {useEffect,useState} from 'react';
import type {Engine} from '../game/engine';
import {apiNameOf,takeNewUnlocks,titleOf} from './achievementStore';
type Bridge={unlockAchievement?:(id:string)=>Promise<boolean>|boolean};
const bridge=():Bridge|undefined=>{try{return (window as unknown as {hwDesktop?:Bridge}).hwDesktop;}catch{return undefined;}};
/** Read-only achievement observer. Once a second and after each autosave it asks the engine's owner read model which
 * starter achievements hold for team 0, de-duplicates against localStorage, then either forwards the id through the
 * desktop preload bridge (Electron, where Steam shows its own overlay) or shows one quiet toast (plain browser).
 * It only reads: no command is dispatched, no sim state or RNG is touched. Mounted by the HUD only, so tests and
 * headless sim runs never include it. */
export function AchievementObserver({engine}:{engine:Engine}){
 const [toast,setToast]=useState<{id:number;text:string}|null>(null);
 useEffect(()=>{
  let alive=true,busy=false,seq=0;
  const poll=async()=>{
   if(busy||!alive)return;busy=true;
   try{
    const reply=await engine.readModel({kind:'achievements'});if(!alive||reply.model.kind!=='achievements')return;
    const fresh=takeNewUnlocks(reply.model.unlocked,window.localStorage);const b=bridge();
    for(const key of fresh){
     const api=apiNameOf(key);
     if(b?.unlockAchievement&&api){try{void Promise.resolve(b.unlockAchievement(api)).catch(()=>{});}catch{/* overlay only */}}
     else setToast({id:++seq,text:`Achievement: ${titleOf(key)??key}`});
    }
   }catch{/* engine not ready yet or session replaced: try again next tick */}
   finally{busy=false;}
  };
  const timer=setInterval(()=>{void poll();},1000);
  window.addEventListener('hearthwild:autosaved',poll);
  return()=>{alive=false;clearInterval(timer);window.removeEventListener('hearthwild:autosaved',poll);};
 },[engine]);
 useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(null),5000);return()=>clearTimeout(t);},[toast]);
 if(!toast)return null;
 return <div className="hud-toast work-cue" role="status" aria-live="polite" style={{pointerEvents:'auto',padding:'.3rem .7rem',fontSize:'.78rem',borderColor:'rgba(220,190,100,.6)'}}>{toast.text}</div>;
}
