import type {Engine} from '@/game/engine';
import {firstContactLine,partySendOffWarning,explorationSendOffWarning} from '@/game/languages/view';
import './languages.css';
/** First contact: the tier in one line before the first word is spoken ("A distant tongue. Gestures only."). Nothing when off. */
export function FirstContactLine({engine,team,at}:{engine:Engine;team:number;at?:{x:number;z:number}}){
 const t=firstContactLine(engine.game,team,at);return t?<p className="lg-first">{t}</p>:null;
}
/** Party send-off warning: nobody in the party speaks to the destination society. Give team (trade) or a heading (exploration). */
export function PartyTongueWarning({engine,members,team,goal}:{engine:Engine;members:readonly number[]|'realm';team?:number;goal?:{x:number;z:number}}){
 const g=engine.game;
 const w=team!==undefined?partySendOffWarning(g,members,team):members==='realm'?undefined:explorationSendOffWarning(g,members,goal);
 return w?<p className="lg-warn" role="status">{w}</p>:null;
}
