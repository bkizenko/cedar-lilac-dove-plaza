import {useEffect,useState} from 'react';
/** Small, quiet "Saved" note in the corner, shown for two seconds after each successful autosave. */
export function SavedCue(){
 const [shown,setShown]=useState(false);
 useEffect(()=>{
  let timer:ReturnType<typeof setTimeout>|undefined;
  const on=()=>{setShown(true);if(timer)clearTimeout(timer);timer=setTimeout(()=>setShown(false),2000);};
  window.addEventListener('hearthwild:autosaved',on);
  return()=>{window.removeEventListener('hearthwild:autosaved',on);if(timer)clearTimeout(timer);};
 },[]);
 return <div role="status" aria-live="polite" aria-label="Autosave" style={{position:'fixed',left:10,bottom:8,zIndex:5,pointerEvents:'none',font:'12px system-ui,sans-serif',color:'#fff',background:'rgba(20,20,20,.55)',padding:'2px 8px',borderRadius:10,opacity:shown?.85:0,transition:'opacity .4s'}}>{shown?'Saved':''}</div>;
}
