import {every,stopEvery} from '@/game/restClock';
import {useEffect} from 'react';
import type {Engine} from '../game/engine';
import {newBuildWatch,watchBuildFinishes} from './buildFinishBeat';
import {watchLifeCues,type CueWatch} from './lifeEventCue';
import {watchTaming,type TamingWatch} from './tamingFeedback';
/** A finished building gets a silent line naming who built it, through the normal news card; nothing is rendered here. */
export function BuildFinishBeat({engine}:{engine:Engine|null}){
 useEffect(()=>{
  if(!engine)return;const w=newBuildWatch(),cues:CueWatch={},taming:TamingWatch={refusals:0,successes:0};
  const id=every(()=>{if(engine.disposed)return;const g=engine.game;const cue=watchLifeCues(g,cues);if(cue.length)g.onSfx?.(cue.includes('lose')?'lose':'trade');const tame=watchTaming(g,taming);if(tame){g.onSfx?.(tame.sfx);g.banner(tame.line,4);engine.pushHud();}if(g.state.paused&&w.ready)return;const lines=watchBuildFinishes(g,w);if(!lines.length)return;g.banner(lines.join(' · '),4);engine.pushHud();},1000);
  return()=>stopEvery(id);
 },[engine]);
 return null;
}
