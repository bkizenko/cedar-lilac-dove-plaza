import {useEffect,useRef,useState} from 'react';
import {ScrollText,X} from 'lucide-react';
import type {Engine} from '@/game/engine';
import {useOwnerReadModels} from '../useOwnerReadModels';
import {previousLines,rememberLines,seenBefore} from './previously';
import {sessionRecap} from '../sessionRecap';
import {yearSecondsOf} from '@/game/calendarPacing';
import {cx} from './kit';
import {useRecapNote} from './recapDock';

const Q={kind:'rulers-council'} as const;
/** "Previously": on returning to a saved village, a short dismissible card with the chronicle lines that happened since the viewer last
 * looked. Read-only presentation from the council read model; per-viewer memory in localStorage, never gameplay state. */
export function PreviouslyCard({engine,classic=false}:{engine:Engine;classic?:boolean}){
 const read=useOwnerReadModels(engine,[Q]),model=read(Q).model,log=model?model.council?.log??[]:undefined,key=`${engine.game.state.seed}:${engine.game.tribe(0).name}`;
 const [fresh,setFresh]=useState<string[]|null>(null),[tally,setTally]=useState(''),decided=useRef(false),latest=useRef<string[]>([]);
 useEffect(()=>{
  if(!log)return;latest.current=log;
  if(!decided.current){decided.current=true;const st=engine.game.state;if(st.time<5){return;}const back=seenBefore(key),r=back?sessionRecap(st.lifeHistory,st.time-yearSecondsOf(st)):{summary:'',latest:[]},p=previousLines(key,log);const lines=[...p,...r.latest.filter(l=>!p.includes(l))].slice(-5);if(r.summary)setTally(r.summary);if(lines.length||r.summary)setFresh(lines);else rememberLines(key,log);}
 },[log,key]);
 useEffect(()=>{
  const save=()=>{if(decided.current&&fresh===null)rememberLines(key,latest.current);};
  const vis=()=>{if(document.visibilityState==='hidden')save();};
  window.addEventListener('pagehide',save);document.addEventListener('visibilitychange',vis);const t=window.setInterval(save,20000);
  return()=>{window.removeEventListener('pagehide',save);document.removeEventListener('visibilitychange',vis);window.clearInterval(t);};
 },[key,fresh]);
 const close=()=>{rememberLines(key,latest.current);setFresh(null);};
 // UI5 / BT10-2: in the hearth HUD the note rides in the handle dock (and expires) instead of floating over the handle row.
 useRecapNote(!classic&&fresh?{id:'previously',label:'Previously',heading:'Previously',tally:tally?`Last year in the village: ${tally}`:undefined,lines:fresh,dismiss:close}:null);
 if(!fresh||!classic)return null;
 return <section className={cx(classic?'hud-panel text-base leading-snug':'hw-prev')} role="status" aria-label="Previously">
  <h3><ScrollText size={20}/>Previously</h3>
  {tally&&<p className="hw-prev-tally" data-recap-tally>Last year in the village: {tally}</p>}
  <ul>{fresh.map((l,i)=><li key={i}>{l}</li>)}</ul>
  <button type="button" className="hw-prev-x" aria-label="Dismiss recap" onClick={close}><X size={20}/></button>
 </section>;
}
