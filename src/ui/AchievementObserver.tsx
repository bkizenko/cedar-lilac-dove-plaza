import {every,stopEvery} from '@/game/restClock';
import {useEffect} from 'react';
import type {Engine} from '../game/engine';
import {apiNameOf,isShame,takeNewUnlocks,titleOf} from './achievementStore';
import {majorDeed} from './hearth/momentFeed';
/** A deed was just earned: the interface shows its medal. */
export const DEED_EVENT='hearthwild:deed';
type Bridge={unlockAchievement?:(id:string)=>Promise<boolean>|boolean};
const bridge=():Bridge|undefined=>{try{return (window as unknown as {hwDesktop?:Bridge}).hwDesktop;}catch{return undefined;}};
/** Read-only achievement observer. Once a second and after each autosave it asks the engine's owner read model which
 * starter achievements hold for team 0, de-duplicates against localStorage, then either forwards the id through the
 * desktop preload bridge (Electron, where Steam shows its own overlay) or posts one line through the existing notification system.
 * It only reads: no command is dispatched, no sim state or RNG is touched. Mounted by the HUD only, so tests and
 * headless sim runs never include it. */
export function AchievementObserver({engine,chronicle=false}:{engine:Engine;chronicle?:boolean}){
 useEffect(()=>{
  let alive=true,busy=false;
  const poll=async()=>{
   if(busy||!alive)return;busy=true;
   try{
    const reply=await engine.readModel({kind:'achievements'});if(!alive||reply.model.kind!=='achievements')return;
    const fresh=takeNewUnlocks(reply.model.unlocked,window.localStorage);const b=bridge();
    const quiet:string[]=[],small:string[]=[];
    for(const key of fresh){
     const api=apiNameOf(key);
     if(b?.unlockAchievement&&api){try{void Promise.resolve(b.unlockAchievement(api)).catch(()=>{});}catch{/* overlay only */}}
     else if(chronicle){if(!majorDeed(key))small.push(key);}
     else quiet.push(`${isShame(key)?'Remembered':'Achievement'}: ${titleOf(key)??key}`);
    }
    if(small.length)window.dispatchEvent(new CustomEvent<string[]>(DEED_EVENT,{detail:small}));
    // The existing notification system (engine.presentationNotice, the HUD banner). A loaded save may record many at once: one line then.
    if(quiet.length===1)engine.presentationNotice(quiet[0],5);else if(quiet.length>1)engine.presentationNotice(`${quiet.length} deeds recorded: open Deeds in the Realm menu`,5);
   }catch{/* engine not ready yet or session replaced: try again next tick */}
   finally{busy=false;}
  };
  const timer=every(()=>{void poll();},1000);
  window.addEventListener('hearthwild:autosaved',poll);
  return()=>{alive=false;stopEvery(timer);window.removeEventListener('hearthwild:autosaved',poll);};
 },[engine,chronicle]);
 return null;
}
