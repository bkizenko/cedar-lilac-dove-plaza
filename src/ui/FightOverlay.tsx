import {useEffect,useRef} from 'react';
import type {Engine} from '@/game/engine';
import {FIGHT_COLOURS,FightMarks} from './fightMarks';
/** Rings, health and shots while people fight in the village. Nothing at all is drawn in peace. */
export function FightOverlay({engine}:{engine:Engine|null}){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  if(!engine||!ref.current)return;
  const marks=new FightMarks(ref.current,(x,y,z)=>engine.view.project(x,y,z));let id=0,last=0,drawn=1;
  const frame=(t:number)=>{
   id=requestAnimationFrame(frame);
   if(!drawn&&t-last<200)return;last=t; // peace: look five times a second
   try{
    const g=engine.game,s=g.state;
    drawn=marks.draw(s.units,s.projectiles??[],s.time,u=>u.team===0?FIGHT_COLOURS.own:!g.visibleAt(u.x,u.z)?null:g.isFoe(0,u.team)?FIGHT_COLOURS.foe:FIGHT_COLOURS.other)+(s.projectiles?.length??0);
   }catch{drawn=0;marks.clear();}
  };
  id=requestAnimationFrame(frame);return ()=>cancelAnimationFrame(id);
 },[engine]);
 return <canvas ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full"/>;
}
