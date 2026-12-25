import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {weatherFactors} from '../forces/weather';
import {windOf} from '../running';

/** What spoils an aim, the same for every people: a string of quick shots tires the arms, breath and nerve go, wind and wet work on the arrow,
 *  and whoever has only just stopped has not aimed yet. Each number is the share of the steady distance that is left at the worst. */
export const AIM_RULES={
 /** weather's wind at which an arrow is still true, and how much each step above it costs */calm:.72,wind:.45,/** a wet string or a wet eye */wet:.18,
 /** out of breath */winded:.6,/** no heart left */afraid:.4,/** arms worn out by loosing fast */weary:.65,
 /** one shot tires this much, and this much comes back each second */shot:.055,rest:.022,/** worn-out arms also take this much longer to draw */slower:.6,
 /** seconds of standing before the aim is good, and what a shot before that is worth */settle:1.6,hasty:.45,
} as const;
const R=AIM_RULES;
type Stance={x:number;z:number;at:number;weary:number;wearyAt:number};
const stances=new WeakMap<Unit,Stance>();
/** Called while a shooter fights: notices when they last moved. */
export function watchAim(g:Game,u:Unit):Stance{
 const t=g.state.time;let s=stances.get(u);if(!s||s.at>t){s={x:u.x,z:u.z,at:t-R.settle,weary:0,wearyAt:t};stances.set(u,s);}
 if(Math.hypot(u.x-s.x,u.z-s.z)>.15){s.x=u.x;s.z=u.z;s.at=t;}return s;
}
const wearyNow=(s:Stance,t:number)=>Math.max(0,s.weary-Math.max(0,t-s.wearyAt)*R.rest);
export const wearyArms=(g:Game,u:Unit)=>{const s=stances.get(u);return s?wearyNow(s,g.state.time):0;};
export function noteShot(g:Game,u:Unit){const s=watchAim(g,u),t=g.state.time;s.weary=Math.min(1,wearyNow(s,t)+R.shot);s.wearyAt=t;}
/** 0..1: how much of their steady distance this shooter has just now. A tower crew stands still, dry and behind a wall. */
export function aimNow(g:Game,from:Unit|Building,flat=false):number{
 const w=weatherFactors(g.state.weather),sky=(1-R.wet*w.wet)/(1+Math.max(0,w.wind-R.calm)*R.wind*(flat?.35:1));if(from.kind==='building')return sky;
 const s=watchAim(g,from),stood=Math.min(1,Math.max(0,g.state.time-s.at)/R.settle);
 return sky*(R.winded+(1-R.winded)*windOf(g,from))*(R.afraid+(1-R.afraid)*(from.nerve??1))*(flat?1:1-(1-R.weary)*wearyNow(s,g.state.time))*(R.hasty+(1-R.hasty)*stood);
}
