import {localRelease} from '../../game/buildInfo';
import {markUpdate} from '../../game/updateResume';
import {useEffect,useRef,useState} from 'react';
import type {Engine} from '../../game/engine';

async function currentRelease():Promise<string|null>{
 try{
  const r=await fetch('/__hearthwild_health',{cache:'no-store',signal:AbortSignal.timeout(4000)});
  if(!r.ok)return null;
  const j=await r.json();
  return j?.service==='hearthwild-play'&&typeof j.release==='string'?j.release:null;
 }catch{return null;}
}

const supportsLabUpdate=(engine:Engine)=>typeof engine.saveForUpdate==='function'&&typeof engine.restoreLabAfterReload==='function';

/** Never reload on a failed write or a change of village during the save. */
export async function saveBeforeUpdate(engine:Engine,reload:(savedTime?:number)=>void){
 // The legacy save path cannot verify a separate Lab checkpoint.
 if(engine.game.testMode&&!supportsLabUpdate(engine))return 'Finish the Test Lab session before updating.';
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
 return (!game.testMode||supportsLabUpdate(engine))&&
  engine.commandReady&&!engine.disposed&&!engine.restoreFailure&&game.started&&
  !game.awaitingStart&&!s.ended&&!s.placing&&!s.founding&&!engine.firstPersonActive;
}
export function UpdateReady({engine,corner=false}:{engine:Engine;corner?:boolean}){
 const [busy,setBusy]=useState(false),[issue,setIssue]=useState('');
 const [available,setAvailable]=useState('');
 const pending=useRef(false),base=useRef<string|null>(localRelease()||null);
 const active=useRef<Engine|null>(null);
 useEffect(()=>{
  active.current=engine;
  let live=true,running=false;
  // Checking for a release never starts a save or a navigation.
  const check=async()=>{
   if(!live||running||pending.current||document.hidden)return;
   running=true;const release=await currentRelease();running=false;
   if(!live||pending.current)return;
   if(!release){setAvailable('');return;}
   base.current??=release;
   setAvailable(release===base.current?'':release);
   if(release===base.current)setIssue('');
  };
  void check();const t=setInterval(check,8000);
  document.addEventListener('visibilitychange',check);
  return()=>{live=false;active.current=null;clearInterval(t);document.removeEventListener('visibilitychange',check);};
 },[engine]);
 if(!busy&&!available)return null;

 const apply=async()=>{
  const canSwitch=()=>active.current===engine&&!document.hidden&&
   !document.querySelector('.hw-start,[contenteditable=true]:focus,textarea:focus,input:focus,select:focus,[role=alertdialog]');
  if(pending.current||!available)return;
  if(!canSwitch()||!readyToSwitch(engine)){
   setIssue('Finish the current action before updating.');return;
  }
  const paused=engine.game.state.paused;
  pending.current=true;setBusy(true);setIssue('');
  try{
   const error=await saveBeforeUpdate(engine,savedTime=>{
    if(!canSwitch())throw Error('Update deferred');
    markUpdate(engine,paused,undefined,savedTime);
    location.reload();
   });
   if(error&&active.current===engine)setIssue(error);
  }catch{
   if(active.current===engine)setIssue('Update postponed. Your village is still open.');
  }finally{
   pending.current=false;
   if(active.current===engine)setBusy(false);
  }
 };
 if(corner)return <div className="hw-update-corner" role="status">
  <button type="button" className="hw-primary" title="Save this village and reload the update"
   disabled={busy} onClick={()=>void apply()}>{busy?'Saving…':issue?'Retry update':'Update ready'}</button>
  {issue&&<span className="hw-sub">{issue}</span>}
 </div>;
 return <div className="hw-row" role="status">
  <span className="hw-sub">{busy?'Saving before reload…':issue||'Update available. Reload when you’re ready.'}</span>
  <button type="button" className="hw-btn-wide" disabled={busy} onClick={()=>void apply()}>{issue?'Retry update':'Save & update'}</button>
 </div>;
}
