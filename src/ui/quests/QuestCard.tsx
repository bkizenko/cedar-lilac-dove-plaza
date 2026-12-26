import {every,stopEvery} from '@/game/restClock';
import {useEffect,useState} from 'react';
import {ScrollText} from 'lucide-react';
import {DockSlot} from '../hearth/HandleDock';
import type {Engine} from '../../game/engine';
import {questsView,declineQuest,type QuestsView,type QuestRow} from '../../game/quests/index';
import './quests.css';

/** Quest card: open quests with a bearing and distance (readable in first person too), recent ones, and renown.
 *  Renders nothing when the game keeps no quest records (state.quests absent). */
function read(engine:Engine|null):QuestsView|null{try{return engine?.game?questsView(engine.game):null;}catch{return null;}}
const where=(q:QuestRow)=>q.kind==='ageGoal'?q.progress??'':q.where?`${q.where.meters} m ${q.where.compass}`:'Your choice of ground';
export function QuestCard({engine}:{engine:Engine|null}){
 const [view,setView]=useState<QuestsView|null>(()=>read(engine));
 useEffect(()=>{const id=every(()=>setView(read(engine)),1000);setView(read(engine));return()=>stopEvery(id);},[engine]);
 if(!view||!engine)return null;
 const refresh=()=>{setView(read(engine));engine.pushHud();};
 const fp=!!engine.firstPerson?.active;
 return <DockSlot id="quests" order={2} label="Quests" icon={<ScrollText size={24}/>} badge={view.open.length} ariaLabel="Show quests" title="Quests and renown"><div className="hw-quest">
  <small>Renown {view.renown}</small>
  {view.open.length?view.open.map(q=><div key={q.id} className="hw-quest-row">
   <b>{q.title}</b><p>{q.text}</p><small aria-label={q.kind==='ageGoal'?`Done so far: ${where(q)}`:`Bearing: ${where(q)}`}>{where(q)}</small>
   <div className="hw-quest-actions">
    {!fp&&q.where&&<button type="button" onClick={()=>{if(q.where){engine.focusMinimap(q.where.x,q.where.z);engine.pushHud();}}}>Look there</button>}
    <button type="button" onClick={()=>{declineQuest(engine.game,q.id);refresh();}}>Not now</button>
   </div>
  </div>):<small>No quests yet. They come as your people grow and the land around you becomes known.</small>}
  {view.recent.length>0&&<><h4>Recent</h4>{view.recent.map(q=><div key={q.id} className={'hw-quest-row is-'+q.status}><b>{q.title}</b><small>{q.status==='done'?'Done':'Set aside'}</small></div>)}</>}
  {view.streams.length>0&&<><h4>Renown</h4><small>{view.streams.map(s=>`${s.id} ${s.value}`).join(' · ')}</small></>}
 </div></DockSlot>;
}
