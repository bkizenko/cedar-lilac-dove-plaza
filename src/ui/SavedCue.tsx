import {useEffect,useState} from 'react';
/** Small, quiet "Saved" note in the corner, shown for two seconds after each successful autosave. SAVE1: a refused autosave shows a persistent notice until the next good one. */
export function SavedCue(){
 const [shown,setShown]=useState(false),[failed,setFailed]=useState(false);
 useEffect(()=>{
  let timer:ReturnType<typeof setTimeout>|undefined;
  const on=()=>{setFailed(false);setShown(true);if(timer)clearTimeout(timer);timer=setTimeout(()=>setShown(false),2000);};
  const bad=()=>{setShown(false);setFailed(true);};
  window.addEventListener('hearthwild:autosaved',on);window.addEventListener('hearthwild:autosave-failed',bad);
  return()=>{window.removeEventListener('hearthwild:autosaved',on);window.removeEventListener('hearthwild:autosave-failed',bad);if(timer)clearTimeout(timer);};
 },[]);
 return <div role="status" aria-live="polite" aria-label="Autosave" style={{position:'fixed',left:10,bottom:8,zIndex:5,pointerEvents:'none',font:'12px system-ui,sans-serif',color:'#fff',background:failed?'rgba(150,40,30,.85)':'rgba(20,20,20,.55)',padding:'2px 8px',borderRadius:10,opacity:failed?1:shown?.85:0,transition:'opacity .4s'}}>{failed?'Autosave failed - last save kept. Use Save now.':shown?'Saved':''}</div>;
}
