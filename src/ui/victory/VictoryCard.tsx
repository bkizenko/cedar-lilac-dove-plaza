import {every,stopEvery} from '@/game/restClock';
import {useEffect,useState} from 'react';
import {DockSlot,useDockClose} from '../hearth/HandleDock';
import {Crown} from 'lucide-react';
import type {Engine} from '../../game/engine';
import {victoryView,dismissVictory,type VictoryView} from '../../game/victory';
import {raceNow} from '../../game/strategy/destiny';
import {knownSettlement} from '../../game/barter';
import './victory.css';

/** The footer button lives inside the dock slot so it can shut the panel itself, not only clear the pending flag. */
export function VictoryCloseButton({pending,onDismiss}:{pending:boolean;onDismiss:()=>void}){
 const shut=useDockClose();
 return <button type="button" className="hw-primary" onClick={()=>{onDismiss();shut?.('legacy');}}>{pending?'Keep playing':'Close'}</button>;
}
/** Victory and legacy screen. Opens once when a path is reached ("the run goes on"), and a handle lists every path and its progress.
 *  Renders nothing when the game keeps no victory record (state.victory absent). Never ends or pauses the run. */
function read(engine:Engine|null):VictoryView|null{try{return engine?.game?victoryView(engine.game):null;}catch{return null;}}
export function VictoryCard({engine}:{engine:Engine|null}){
 const [view,setView]=useState<VictoryView|null>(()=>read(engine));
 useEffect(()=>{const id=every(()=>setView(read(engine)),1500);setView(read(engine));return()=>stopEvery(id);},[engine]);
 if(!view||!engine)return null;
 const race=raceNow(engine.game,t=>knownSettlement(engine.game,t));
 const close=()=>{dismissVictory(engine.game);setView(read(engine));engine.pushHud();};
 return <DockSlot id="legacy" order={5} label="Legacy" icon={<Crown size={24}/>} badge={view.score} ariaLabel="Show victory paths" title="Victory paths" modal forceOpen={view.pending} onClose={close}><div className="hw-scrim"><section className="hw-screen hw-choice hw-victory" role="dialog" aria-modal="true" aria-label="Legacy">
  <header className="hw-screen-head"><h1>{view.pending?'Your people will be remembered':'Legacy'}</h1></header>
  <div className="hw-screen-body">
   {view.won.map(w=><div key={w.path} className="hw-victory-row is-won"><b>{w.name}</b><p>{w.text}</p></div>)}
   {race.length>0&&<><h4>The race: leave this world, or rule it</h4>{race.map(r=><div key={r.team} className={'hw-victory-row'+(r.first?' is-won':'')}><b>{r.team===0?'We':r.name}</b><p>{r.goal==='leave'?'To the stars':'To rule this world'}</p><progress max={100} value={Math.round(r.near*100)} aria-label={`${r.name} progress`}/></div>)}</>}
   {view.open.length>0&&<h4>Paths still open</h4>}
   {view.open.map(p=><div key={p.path} className="hw-victory-row"><b>{p.name}</b><p>{p.goal}</p>
    <progress max={100} value={Math.round(p.progress*100)} aria-label={`${p.name} progress`}/><small>{p.lines.join(' · ')}</small></div>)}
   <VictoryCloseButton pending={view.pending} onDismiss={close}/>
  </div></section></div></DockSlot>;
}
