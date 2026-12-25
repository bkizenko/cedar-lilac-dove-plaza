import {every,stopEvery} from '@/game/restClock';
import {useEffect,useState} from 'react';
import type {Engine} from '../../game/engine';
import {placementCardModel,type PlacementCardModel} from './placementModel';
import './forces.css';

/** Forces rows for the building or bridge being placed (F8): ground, roof span, storeys, wind and flood margins with one state word,
 *  one cause and a remedy each, and the footing-skip switch. Rendered inside the shared placement card's `extra` slot. Renders nothing
 *  (not even an empty box) without state.forces or when no row applies. Polls four times a second while a placement is open. */
function read(engine:Engine|null):PlacementCardModel|null{
 try{const i=engine?.game?engine.forcesPlacementInput():null;return i&&engine?placementCardModel(engine.game,i):null;}catch{return null;}
}
export function PlacementForces({engine,type}:{engine:Engine|null;type:string|null|undefined}){
 const [m,setM]=useState<PlacementCardModel|null>(()=>read(engine));
 useEffect(()=>{if(!type){setM(null);return;}const id=every(()=>setM(read(engine)),250);setM(read(engine));return()=>stopEvery(id);},[engine,type]);
 if(!type||!m||!engine)return null;
 return <div className="hw-forces hw-forces-place" role="group" aria-label={`${m.title}: load margins`}>
  {m.rows.map(r=><div key={r.key} className={'hw-forces-row s-'+r.state+(r.aisled?' is-aisled':'')} title={r.remedy?`${r.detail} ${r.remedy}`:r.detail}>
   <div className="hw-forces-head"><b>{r.word}</b><span>{r.label}{r.margin!==null&&<small> · margin {r.margin}x</small>}</span></div>
   <small>{r.detail}</small>{r.remedy&&<small className="hw-forces-fix">{r.remedy}</small>}
  </div>)}
  {m.footing&&<button type="button" role="switch" aria-checked={m.footing.on} onClick={()=>{engine.toggleFootingSkip();setM(read(engine));}} title={m.footing.note}>
   {m.footing.on?'Footing skipped (it will settle)':'Lay the footing'}<small> · {m.footing.note}</small></button>}
 </div>;
}
