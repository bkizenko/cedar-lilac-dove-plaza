/** What two peoples have made of trading with each other. Every completed bargain is remembered: the way is known, the measure is known, the host has a bed for the
 *  carriers, and goods may be sent on trust. All of that saves work for BOTH sides, so both do better out of the next one. Years without a visit wear it away;
 *  war and robbed carriers break it. One record a pair, for the player and every other people alike. */
import type {Game} from '../sim';
import type {GameState} from '../types';
import type {GoodKind} from '../tradeNeeds';
import {yearSecondsOf} from '../calendarPacing';
import {nudgeSocietyRelation} from '../societyRelations';

export type TradePair={a:number;b:number;/** bargains kept, worn by time and broken faith */deals:number;/** everything ever exchanged, in worth */worth:number;at:number;
 /** a standing agreement: who goes, with what, for what */route?:{from:number;give:GoodKind;get:GoodKind;since:number};/** last time faith was broken */broken?:number};
export type CommerceState={v:1;pairs:TradePair[]};
export const TIES={/** bargains that make a stranger a good customer */full:5,/** years without trade that halve the tie */fade:4,/** bargains before both agree to go on doing it */standing:3,/** what war or a robbery leaves of it */left:.25,maximumPairs:400} as const;

const clean=new WeakSet<object>();
/** Saved records are read with care: an odd one is dropped, never the village. */
export function commerceOf(g:Game):CommerceState{
 const s=g.state as GameState&{commerce?:CommerceState};let c=s.commerce;
 if(!c||c.v!==1||!Array.isArray(c.pairs)){c={v:1,pairs:[]};s.commerce=c;}
 if(!clean.has(c)){const n=s.tribes.length,fin=(x:unknown)=>typeof x==='number'&&Number.isFinite(x)&&x>=0,team=(x:unknown)=>Number.isInteger(x)&&(x as number)>=0&&(x as number)<n&&x!==3;
  c.pairs=c.pairs.filter(p=>!!p&&team(p.a)&&team(p.b)&&p.a<p.b&&fin(p.deals)&&fin(p.worth)&&fin(p.at)).slice(-TIES.maximumPairs);
  for(const p of c.pairs)if(p.route&&(p.route.from!==p.a&&p.route.from!==p.b||typeof p.route.give!=='string'||typeof p.route.get!=='string'))delete p.route;
  clean.add(c);}
 return c;
}
export const tieBetween=(g:Game,x:number,y:number):TradePair|undefined=>{const a=Math.min(x,y),b=Math.max(x,y);return (g.state as GameState&{commerce?:CommerceState}).commerce?commerceOf(g).pairs.find(p=>p.a===a&&p.b===b):undefined;};
const worn=(g:Game,p:TradePair)=>p.deals*Math.pow(.5,Math.max(0,g.state.time-p.at)/(TIES.fade*yearSecondsOf(g.state)));
/** 0 strangers .. 1 old friends of the house. */
export function bondOf(g:Game,x:number,y:number):number{const p=tieBetween(g,x,y);return p&&!g.isFoe(x,y)?1-Math.exp(-worn(g,p)/(TIES.full/2)):0;}
export const standingRoute=(g:Game,x:number,y:number)=>g.isFoe(x,y)?undefined:tieBetween(g,x,y)?.route;
export const routesOf=(g:Game,team:number)=>(g.state as GameState&{commerce?:CommerceState}).commerce?commerceOf(g).pairs.filter(p=>p.route&&(p.a===team||p.b===team)&&!g.isFoe(p.a,p.b)):[];
/** A bargain was kept: goods arrived at both ends. */
export function dealKept(g:Game,from:number,to:number,give:GoodKind,get:GoodKind,worth:number){
 if(from===3||to===3||from===to)return;const c=commerceOf(g),a=Math.min(from,to),b=Math.max(from,to);let p=c.pairs.find(p=>p.a===a&&p.b===b);
 if(!p){p={a,b,deals:0,worth:0,at:g.state.time};c.pairs.push(p);if(c.pairs.length>TIES.maximumPairs)c.pairs.shift();}
 p.deals=worn(g,p)+1;p.worth+=Math.max(0,worth);p.at=g.state.time;
 // the same people come with the same goods again: from now on it is expected of them
 if(p.deals>=TIES.standing-.5&&(!p.route||p.route.from!==from||p.route.give!==give||p.route.get!==get))p.route={from,give,get,since:p.route?.since??g.state.time};
 for(const [x,y] of [[from,to],[to,from]])nudgeSocietyRelation(g,x,y,{trust:.04,grievance:-.03});
}
/** War, a robbed caravan, a host that did not pay. */
export function faithBroken(g:Game,x:number,y:number){const p=tieBetween(g,x,y);if(!p||p.broken!==undefined&&g.state.time-p.broken<60)return;p.deals=worn(g,p)*TIES.left;p.at=g.state.time;p.broken=g.state.time;delete p.route;}
/** Agreements do not survive a war between the two. Looked at with the trade reviews. */
export function tickTies(g:Game){if(!(g.state as GameState&{commerce?:CommerceState}).commerce)return;for(const p of commerceOf(g).pairs)if(p.deals>.05&&g.isFoe(p.a,p.b)&&(p.route||p.broken===undefined||p.broken<p.at-1))faithBroken(g,p.a,p.b);}
