import {useEffect,useState} from 'react';
import {ScrollText,X} from 'lucide-react';
import type {Engine} from '../../game/engine';
import {questsView,declineQuest,type QuestsView,type QuestRow} from '../../game/quests/index';
import './quests.css';

/** Quest card: open quests with a bearing and distance (readable in first person too), recent ones, and renown.
 *  Renders nothing when the game keeps no quest records (state.quests absent). */
function read(engine:Engine|null):QuestsView|null{try{return engine?.game?questsView(engine.game):null;}catch{return null;}}
const where=(q:QuestRow)=>`${q.where.meters} m ${q.where.compass}`;
export function QuestCard({engine}:{engine:Engine|null}){
 const [view,setView]=useState<QuestsView|null>(()=>read(engine));
 const [shown,setShown]=useState(false);
 useEffect(()=>{const id=globalThis.setInterval(()=>setView(read(engine)),1000);setView(read(engine));return()=>globalThis.clearInterval(id);},[engine]);
 if(!view||!engine)return null;
 const refresh=()=>{setView(read(engine));engine.pushHud();};
 if(!shown)return <button type="button" className="hw-quest-handle" onClick={()=>setShown(true)} aria-label="Show quests" title="Quests and renown"><ScrollText size={24}/><span>Quests</span>{view.open.length>0&&<i>{view.open.length}</i>}</button>;
 return <section className="hw-quest" aria-label="Quests">
  <header><h3>Quests · renown {view.renown}</h3><button type="button" className="hw-quest-x" onClick={()=>setShown(false)} aria-label="Minimise quests"><X size={22}/></button></header>
  {view.open.length?view.open.map(q=><div key={q.id} className="hw-quest-row">
   <b>{q.title}</b><p>{q.text}</p><small>{where(q)}</small>
   <div className="hw-quest-actions">
    <button type="button" onClick={()=>{engine.focusMinimap(q.where.x,q.where.z);engine.pushHud();}}>Look there</button>
    <button type="button" onClick={()=>{declineQuest(engine.game,q.id);refresh();}}>Not now</button>
   </div>
  </div>):<small>No quests yet. They come as your people grow and the land around you becomes known.</small>}
  {view.recent.length>0&&<><h4>Recent</h4>{view.recent.map(q=><div key={q.id} className={'hw-quest-row is-'+q.status}><b>{q.title}</b><small>{q.status==='done'?'Done':'Set aside'}</small></div>)}</>}
  {view.streams.length>0&&<><h4>Renown</h4><small>{view.streams.map(s=>`${s.id} ${s.value}`).join(' · ')}</small></>}
 </section>;
}
