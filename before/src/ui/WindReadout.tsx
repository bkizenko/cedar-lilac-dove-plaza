import type {Engine} from '../game/engine';
import {windNow,windAt,windForce,windSummary,windFromBearing,compassOf,compassPoint,SEASON_WIND_WORDS,type Wind} from '../game/wind';
import {GameTooltip} from './GameTooltip';

/** E2: the current wind, drawn as a small arrow pointing where it blows, with its force and season. Read from the
 * deterministic wind model at render; the HUD re-renders on every snapshot, so this costs a few sin calls. */
export function windOf(engine:Engine|null,at?:{x:number;z:number}):Wind|null{const g=engine?.game;if(!g)return null;return at?windAt(g.state,at.x,at.z,g.state.seaStorms?.storms):windNow(g.state);}
export function WindArrow({wind,size=14}:{wind:Wind;size?:number}){
 const deg=compassOf(wind.toward),w=Math.max(1.2,Math.min(3,1+wind.strength*1.3));
 return <svg width={size} height={size} viewBox="-8 -8 16 16" aria-hidden="true" style={{transform:`rotate(${deg}deg)`}}><path d="M0 -6 L0 6 M0 -6 L-3.2 -2 M0 -6 L3.2 -2" stroke="currentColor" strokeWidth={w} strokeLinecap="round" fill="none"/></svg>;
}
export function WindReadout({engine,compact=false,className}:{engine:Engine|null;compact?:boolean;className?:string}){
 const wind=windOf(engine);if(!wind)return null;
 const from=compassPoint(windFromBearing(wind)),label=windForce(wind.strength);
 return <GameTooltip title={windSummary(wind)} description={`${SEASON_WIND_WORDS[wind.season]}. Sails run and reach fast, beat slowly and cannot point straight into the wind; oars ignore the wind but are slower and tire the crew.${wind.gale?' Storm: gales at sea.':''}`}>
  <span className={className??'inline-flex items-center gap-1 text-[11px] text-parchment-dim/85'} aria-label={`Wind: ${windSummary(wind)}`}><WindArrow wind={wind}/>{compact?from:`${label} · ${from}`}</span>
 </GameTooltip>;
}
