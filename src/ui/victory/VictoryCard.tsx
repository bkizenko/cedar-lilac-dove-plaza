import {useEffect,useState} from 'react';
import {Crown} from 'lucide-react';
import type {Engine} from '../../game/engine';
import {victoryView,dismissVictory,type VictoryView} from '../../game/victory';
import './victory.css';

/** Victory and legacy screen. Opens once when a path is reached ("the run goes on"), and a handle lists every path and its progress.
 *  Renders nothing when the game keeps no victory record (state.victory absent). Never ends or pauses the run. */
function read(engine:Engine|null):VictoryView|null{try{return engine?.game?victoryView(engine.game):null;}catch{return null;}}
export function VictoryCard({engine}:{engine:Engine|null}){
 const [view,setView]=useState<VictoryView|null>(()=>read(engine));
 const [shown,setShown]=useState(false);
 useEffect(()=>{const id=globalThis.setInterval(()=>setView(read(engine)),1500);setView(read(engine));return()=>globalThis.clearInterval(id);},[engine]);
 if(!view||!engine)return null;
 const close=()=>{dismissVictory(engine.game);setShown(false);setView(read(engine));engine.pushHud();};
 const open=shown||view.pending;
 if(!open)return <button type="button" className="hw-victory-handle" onClick={()=>setShown(true)} aria-label="Show victory paths" title="Victory paths"><Crown size={24}/><span>Legacy</span>{view.score>0&&<i>{view.score}</i>}</button>;
 return <div className="hw-scrim"><section className="hw-screen hw-choice hw-victory" role="dialog" aria-modal="true" aria-label="Legacy">
  <header className="hw-screen-head"><h1>{view.pending?'Your people will be remembered':'Legacy'}</h1></header>
  <div className="hw-screen-body">
   {view.won.map(w=><div key={w.path} className="hw-victory-row is-won"><b>{w.name}</b><p>{w.text}</p></div>)}
   {view.open.length>0&&<h4>Paths still open</h4>}
   {view.open.map(p=><div key={p.path} className="hw-victory-row"><b>{p.name}</b><p>{p.goal}</p>
    <progress max={100} value={Math.round(p.progress*100)} aria-label={`${p.name} progress`}/><small>{p.lines.join(' · ')}</small></div>)}
   <button type="button" className="hw-primary" onClick={close}>{view.pending?'Keep playing':'Close'}</button>
  </div></section></div>;
}
