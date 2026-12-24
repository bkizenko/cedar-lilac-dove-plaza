import {localRelease} from '../../game/buildInfo';
import {markUpdate} from '../../game/updateResume';
import {useEffect,useRef,useState} from 'react';
import type {Engine} from '../../game/engine';
import {UpdateActivity} from './updateActivity';

export const AUTO_RELOAD_GAP_MS=300_000;
const LAST_RELOAD='hearthwild:last-auto-reload';

async function currentRelease():Promise<string|null>{
 try{
  const r=await fetch('/__hearthwild_health',{cache:'no-store',signal:AbortSignal.timeout(4000)});
  if(!r.ok)return null;
  const j=await r.json();
  return j?.service==='hearthwild-play'&&typeof j.release==='string'?j.release:null;
 }catch{return null;}
}

/** Never reload on a failed write, a change of village during the save. */
export async function saveBeforeUpdate(engine:Engine,reload:(savedTime?:number)=>void){
 if(engine.saveForUpdate)return engine.saveForUpdate(reload);
 const epoch=engine.sessionEpoch;
 if(engine.disposed)return 'Village unavailable. Update postponed.';
 const wasPaused=engine.game.state.paused;
 const current=()=>!engine.disposed&&engine.sessionEpoch===epoch;
 let switching=false;
 try{
  if(!wasPaused)await engine.setPaused(true);
  if(!current()||!engine.game.state.paused)return 'Village changed. Update postponed.';
  const result=await engine.saveNow();
  if(!current())return 'Village changed. Update postponed.';
  if(!result.saved)return result.message||'Save failed. The village is still open.';
  reload(engine.game.state.time);switching=true;
  return '';
 }catch{return 'Could not save and reload. The village is still open.';}
 finally{if(!switching&&current()&&!wasPaused)await engine.setPaused(false);}
}

export function readyToSwitch(engine:Engine){
 const game=engine.game,s=game.state;
 return engine.commandReady&&!engine.disposed&&!engine.restoreFailure&&game.started&&
  !game.awaitingStart&&!s.ended&&!s.placing&&!s.founding&&!engine.firstPersonActive;
}
export function UpdateReady({engine}:{engine:Engine}){
 const [busy,setBusy]=useState(false),[issue,setIssue]=useState('');
 const [available,setAvailable]=useState('');
 const request=useRef<()=>void>(()=>{});
 const pending=useRef(false),failed=useRef(false),base=useRef<string|null>(localRelease()||null);
 useEffect(()=>{
  let live=true,running=false;
  const activity=new UpdateActivity(performance.now());
  const keyDown=(e:KeyboardEvent)=>activity.start('key:'+e.code,performance.now());
  const keyUp=(e:KeyboardEvent)=>activity.end('key:'+e.code,performance.now());
  const pointerDown=(e:PointerEvent)=>activity.start('pointer:'+e.pointerId,performance.now());
  const pointerUp=(e:PointerEvent)=>activity.end('pointer:'+e.pointerId,performance.now());
  const touch=()=>activity.touch(performance.now());
  const reset=()=>activity.reset(performance.now());
  window.addEventListener('keydown',keyDown,true);window.addEventListener('keyup',keyUp,true);
  window.addEventListener('pointerdown',pointerDown,true);window.addEventListener('pointerup',pointerUp,true);window.addEventListener('pointercancel',pointerUp,true);
  window.addEventListener('pointermove',touch,true);window.addEventListener('wheel',touch,true);window.addEventListener('blur',reset);
  const clear=()=>{window.removeEventListener('keydown',keyDown,true);window.removeEventListener('keyup',keyUp,true);window.removeEventListener('pointerdown',pointerDown,true);window.removeEventListener('pointerup',pointerUp,true);window.removeEventListener('pointercancel',pointerUp,true);window.removeEventListener('pointermove',touch,true);window.removeEventListener('wheel',touch,true);window.removeEventListener('blur',reset);};
  const canSwitch=(manual=false)=>!document.hidden&&(manual||activity.idle(performance.now()))&&!document.querySelector('.hw-start,[contenteditable=true]:focus,textarea:focus,input:focus,select:focus,[role=alertdialog]');
  let lastReload=performance.timeOrigin;
  try{lastReload=Math.max(lastReload,Number(localStorage.getItem(LAST_RELOAD))||0);}catch{}

  const apply=async(manual:boolean)=>{
   if(!live||pending.current)return;
   if(!canSwitch(manual)||!readyToSwitch(engine)){
    if(manual)setIssue('Finish the current action before updating.');
    return;
   }
   if(!manual&&Date.now()-lastReload<AUTO_RELOAD_GAP_MS)return;
   const paused=engine.game.state.paused;
   pending.current=true;setBusy(true);setIssue('');
   let deferred=false;
   try{
    const error=await saveBeforeUpdate(engine,(savedTime)=>{
     if(!live||!canSwitch(manual)){deferred=true;throw Error('Update deferred');}
     markUpdate(engine,paused,undefined,savedTime);lastReload=Date.now();try{localStorage.setItem(LAST_RELOAD,String(lastReload));}catch{}location.reload();
    });
    if(error&&live&&!deferred){failed.current=true;setIssue(error);}
   }catch{if(live&&!deferred){failed.current=true;setIssue('Update postponed. Your village is still open.');}}
   finally{pending.current=false;if(live)setBusy(false);}
  };
  request.current=()=>{failed.current=false;void apply(true);};
  const check=async()=>{
   if(!live||running||pending.current||document.hidden||failed.current)return;
   running=true;const release=await currentRelease();running=false;
   if(!live||!release||pending.current)return;
   base.current??=release;
   if(release===base.current){setAvailable('');setIssue('');return;}
   // A new version waits for the player's click. Reloading a village in the middle of play, however carefully saved, is never ours to choose.
   setAvailable(release);
  };
  void check();const t=setInterval(check,8000);
  document.addEventListener('visibilitychange',check);
  return()=>{live=false;clearInterval(t);document.removeEventListener('visibilitychange',check);clear();};
 },[engine]);
 if(!busy&&!issue&&!available)return null;
 return <div role="status" className="hw-card" style={{position:'fixed',bottom:16,left:16,zIndex:60,maxWidth:'min(380px,90vw)'}}>
  {busy?'Saving village and updating…':<>{issue} <button type="button" title={'Update to '+available} onClick={()=>request.current()}>{issue?'Retry update':'Save & update'}</button></>}
 </div>;
}
