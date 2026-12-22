import {Tent,Home,Hotel,Hammer,Flame} from 'lucide-react';
import type {Engine} from '../../game/engine';
import {stationViews,stationsOf,type StationView} from '../../game/waystations';
import './roads.css';

/** Road stops disclosure in Journeys → Expeditions: one short row per known stop. No paragraphs: what it is, what is in the store, who used it. */
const ICON=[Hammer,Tent,Home,Hotel];
export function roadsRows(engine:Engine|null):StationView[]{
 try{const g=engine?.game;if(!g||!stationsOf(g).length)return [];return stationViews(g,0).slice(0,12);}catch{return [];}
}
/** Show stops only on request inside the existing Journeys panel; no
 * floating card, top-level badge, layout preference or independent polling. */
export function RoadStops({engine}:{engine:Engine|null}){
 const rows=roadsRows(engine);
 if(!rows.length)return null;
 return <details className="hw-jr-item" aria-label="Road stops">
  <summary>Road stops</summary>
  <div className="hw-jr-form">
  {rows.map(r=>{const Icon=ICON[Math.max(0,Math.min(3,r.stage))]||Tent;
   return <button key={r.id} type="button" className={'hw-road'+(r.raided?' is-raided':'')} onClick={()=>{if(engine){engine.focusMinimap(r.x,r.z);engine.pushHud();}}} title="Look at this stop">
    <span className="hw-road-ico"><Icon size={24}/></span>
    <span className="hw-road-main"><b>{r.label}</b>
     {r.progress!==null?<span className="hw-road-bar" aria-label={`Building ${Math.round(r.progress*100)} percent`}><i style={{width:`${Math.round(r.progress*100)}%`}}/></span>
      :<span className="hw-road-chips">{r.stage>=2&&<span><Flame size={14}/>{r.food} food</span>}<span>{r.visits} stops</span>{r.nights>0&&<span>{r.nights} nights</span>}{r.income>0&&<span>+{r.income} toll</span>}{r.raided>0&&<span className="t-bad">raided x{r.raided}</span>}</span>}
     {r.waiting&&<small>{r.waiting}</small>}
    </span>
   </button>;})}
  </div>
 </details>;
}
