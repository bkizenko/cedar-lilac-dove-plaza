import {markUpdate} from '../../game/updateResume';
import {useEffect,useRef,useState} from 'react';
import type {Engine} from '../../game/engine';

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

/** Never reload on a failed write, a Test Lab run or a change of village during the save. */
export async function saveBeforeUpdate(engine:Engine,reload:()=>void){
 if(engine.saveForUpdate)return engine.saveForUpdate(reload);
 const epoch=engine.sessionEpoch;
 if(engine.game.testMode||engine.disposed)return 'Return to the village before updating.';
 const wasPaused=engine.game.state.paused;
 const current=()=>!engine.disposed&&engine.sessionEpoch===epoch;
 let switching=false;
 try{
  if(!wasPaused)await engine.setPaused(true);
  if(!current()||!engine.game.state.paused)return 'Village changed. Update postponed.';
  const result=await engine.saveNow();
  if(!current())return 'Village changed. Update postponed.';
  if(!result.saved)return result.message||'Save failed. The village is still open.';
  reload();switching=true;
  return '';
 }catch{return 'Could not save and reload. The village is still open.';}
 finally{if(!switching&&current()&&!wasPaused)await engine.setPaused(false);}
}

export function readyToSwitch(engine:Engine){
 const game=engine.game,s=game.state;
 return engine.commandReady&&!engine.disposed&&!engine.restoreFailure&&!game.testMode&&game.started&&
  !game.awaitingStart&&!s.ended&&!s.placing&&!s.founding&&!engine.firstPersonActive;
}
export function UpdateReady({engine}:{engine:Engine}){
 const [busy,setBusy]=useState(false),[issue,setIssue]=useState('');
 const pending=useRef(false),failed=useRef(false),base=useRef<string|null>(null);
 useEffect(()=>{
  let live=true,running=false;
  let lastReload=performance.timeOrigin;
  try{lastReload=Math.max(lastReload,Number(localStorage.getItem(LAST_RELOAD))||0);}catch{}

  const check=async()=>{
   if(!live||running||pending.current||document.hidden||failed.current)return;
   running=true;const release=await currentRelease();running=false;
   if(!live||!release)return;
   base.current??=release;
   if(release===base.current||document.hidden||!readyToSwitch(engine)||Date.now()-lastReload<AUTO_RELOAD_GAP_MS)return;
   // Never wipe an open new-game setup or interrupt a focused text edit.
   if(document.querySelector('.hw-start,[contenteditable=true]:focus,textarea:focus,input:focus,select:focus'))return;
   const paused=engine.game.state.paused;
   pending.current=true;setBusy(true);setIssue('');
   try{
    const error=await saveBeforeUpdate(engine,()=>{
     if(!live||document.hidden||document.querySelector('.hw-start'))throw Error('Update deferred');
     markUpdate(engine,paused);lastReload=Date.now();try{localStorage.setItem(LAST_RELOAD,String(lastReload));}catch{}location.reload();
    });
    if(error&&live){failed.current=true;setIssue(error);}
   }catch{if(live){failed.current=true;setIssue('Update postponed. Your village is still open.');}}
   finally{pending.current=false;if(live)setBusy(false);}
  };
  void check();const t=setInterval(check,8000);
  document.addEventListener('visibilitychange',check);
  return()=>{live=false;clearInterval(t);document.removeEventListener('visibilitychange',check);};
 },[engine]);
 if(!busy&&!issue||engine.game.testMode)return null;
 return <div role="status" className="hw-card" style={{position:'fixed',bottom:16,left:16,zIndex:60,maxWidth:'min(380px,90vw)'}}>
  {busy?'Saving village and updating…':<>{issue} <button type="button" onClick={()=>{failed.current=false;setIssue('');}}>Retry update</button></>}
 </div>;
}
