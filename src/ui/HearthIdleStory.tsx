import {every,stopEvery} from '@/game/restClock';
import {useEffect,useState} from 'react';
import type {Engine} from '../game/engine';
import {hearthStoryAt} from './hearthStories';
/** Real seconds each idle story line stays before the next. */
export const STORY_ROTATE_MS=12000;
/** When nothing needs the player, one short true line about the village, rotating slowly. */
/** `docked`: the Hearth HUD puts the line in the reserved status slot above the main bar (one line, truncated, full text on hover). */
export function HearthIdleStory({engine,season,docked}:{engine:Engine|null;season?:string;docked?:boolean}){
 const [step,setStep]=useState(0);
 useEffect(()=>{const t=every(()=>setStep(n=>n+1),STORY_ROTATE_MS);return()=>stopEvery(t);},[]);
 const line=engine&&!engine.disposed?hearthStoryAt(engine.game,step,season):null;
 return <StoryLine line={line} docked={docked}/>;
}
export function StoryLine({line,docked}:{line:string|null;docked?:boolean}){
 if(!line)return null;
 if(docked)return <div className="hw-status-chip is-story" aria-live="off"><p data-hearth-story title={line}>{line}</p></div>;
 return <div className="pointer-events-none fixed inset-x-0 bottom-44 z-20 flex justify-center px-3" aria-live="off">
  <p className="max-w-[min(24rem,calc(100vw-24px))] truncate rounded-md bg-black/45 px-3 py-1 text-[16px] italic leading-snug text-parchment/90" data-hearth-story title={line}>{line}</p>
 </div>;
}
