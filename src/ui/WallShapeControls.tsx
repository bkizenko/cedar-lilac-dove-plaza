import {Check,Circle,Home,Minus,RotateCcw,Plus,Slash,Square} from 'lucide-react';
import type {Engine} from '../game/engine';
import {fortStyle} from '../game/fortStyle';
import {DRAWN_WALL,isDrawnWall,type WallShape} from '../game/drawnWall';
const SHAPES:{id:WallShape;label:string;tip:string;icon:typeof Square}[]=[
 {id:'line',label:'Line',tip:'Drag from end to end',icon:Slash},{id:'box',label:'Box',tip:'Drag from corner to corner',icon:Square},{id:'circle',label:'Circle',tip:'Drag from the middle outward',icon:Circle},
 {id:'around',label:'Around my buildings',tip:'Drag the line or a gate to change it, then build',icon:Home}];
/** Placing bar for a palisade or stone wall: how to draw it, and how many gates it gets. */
export function WallShapeControls({engine}:{engine:Engine}){
 if(!isDrawnWall(engine.game.state.placing))return null;
 const gates=engine.wallGateCount(),least=engine.wallShape==='line'?0:1,button='inline-flex min-h-10 min-w-10 items-center justify-center gap-1 rounded-md border px-2 text-sm disabled:opacity-40';
 return <span className="mt-1 flex flex-wrap items-center gap-2" data-wall-shape={engine.wallShape}>
  <span role="group" aria-label="Wall shape" className="flex gap-1">{SHAPES.map(s=><button key={s.id} type="button" title={s.tip} aria-pressed={engine.wallShape===s.id} className={`${button} ${engine.wallShape===s.id?'border-ok text-ok':'border-bronze/40'}`} onClick={()=>engine.setWallShape(s.id)}><s.icon size={18} aria-hidden/>{s.label}</button>)}</span>
  <span role="group" aria-label="Gates" className="flex items-center gap-1">
   <button type="button" aria-label="Fewer gates" className={`${button} border-bronze/40`} disabled={gates<=least} onClick={()=>engine.setWallGates(gates-1)}><Minus size={16} aria-hidden/></button>
   <span aria-live="polite" className="min-w-14 text-center text-sm">{gates} {gates===1?'gate':'gates'}</span>
   <button type="button" aria-label="More gates" className={`${button} border-bronze/40`} disabled={gates>=DRAWN_WALL.maximumGates} onClick={()=>engine.setWallGates(gates+1)}><Plus size={16} aria-hidden/></button>
  </span>
  {engine.wallShape!=='line'&&<button type="button" aria-pressed={engine.wallWorks} title={`How your people fortify: ${fortStyle(engine.game,0).words}`} className={`${button} ${engine.wallWorks?'border-ok text-ok':'border-bronze/40'}`} onClick={()=>engine.setWallWorks(!engine.wallWorks)}>Ditch and towers</button>}
  {engine.wallShape==='around'&&<span className="flex gap-1"><button type="button" className={`${button} border-ok text-ok`} disabled={!engine.drawnWall||!!engine.drawnWall.issue} onClick={()=>engine.buildAround()}><Check size={18} aria-hidden/>Build it</button><button type="button" aria-label="Start the line again" className={`${button} border-bronze/40`} onClick={()=>engine.resetAround()}><RotateCcw size={16} aria-hidden/></button></span>}
 </span>;
}
export const wallHint=(engine:Engine|null)=>SHAPES.find(s=>s.id===(engine?.wallShape??'line'))!.tip;
