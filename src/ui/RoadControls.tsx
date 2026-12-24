import {Check,Route,Shovel,Undo2,X} from 'lucide-react';
import type {Engine} from '../game/engine';
import {routeCorridors} from '../game/routeWear';
import {drawnRoadText} from '../game/drawnRoad';
/** Placing bar for a road: how long it is, what it takes, and the points clicked so far. */
export function RoadCard({engine}:{engine:Engine}){
 const plan=engine.drawnRoad,points=engine.roadStops.length,button='inline-flex min-h-11 items-center justify-center gap-1 rounded-md border border-bronze/40 px-3 text-sm disabled:opacity-40';
 return <section className="hw-place" role="status" aria-label="Placing">
  <span className="hw-tile-icon"><Route size={32}/></span>
  <div className="hw-place-main" data-wall-shape="road"><b>Road</b><span>{engine.roadRemoving?'Click a road to take it up':points?'Click the next place, or lay the road':'Drag from place to place, or click several places in turn'}</span>
   {plan?.issue?<span className="hw-issue">{plan.issue}</span>:plan&&plan.issue===null?<span className="t-good">{drawnRoadText(plan)}</span>:null}
   {!points&&routeCorridors(engine.game).some(c=>c.surface?.team===0)&&<span className="mt-1 flex gap-2"><button type="button" className={button} aria-pressed={engine.roadRemoving} onClick={()=>engine.setRoadRemoving(!engine.roadRemoving)}><Shovel size={18} aria-hidden/>{engine.roadRemoving?'Draw again':'Take up a road'}</button></span>}
   {points>0&&<span className="mt-1 flex flex-wrap gap-2">
    <button type="button" className={button} disabled={!engine.canLayRoad()} onClick={()=>engine.layRoad()}><Check size={18} aria-hidden/>Lay road</button>
    <button type="button" className={button} onClick={()=>engine.dropRoadStop()}><Undo2 size={18} aria-hidden/>Last point</button></span>}
  </div>
  <button type="button" className={button} aria-label="Cancel placing" title="Esc" onClick={()=>engine.setRoadMode(false)}><X size={24}/></button>
 </section>;
}
