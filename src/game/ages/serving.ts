/** Leaf module: which timed services a people keeps going now, and what they are worth to the systems that read them. Type imports only, so any system may read it. */
import type {Game} from '../sim';
import type {Building} from '../types';
import {guildTeaching,guildWork} from '../eras/shared/state';
import {AGE_RULES as R,AGE_SERVICES,type AgeServiceId} from './table';
/** Set by eras/grid.ts: whether the current this building needs is flowing. True for everything that needs none. */
let current:(g:Game,b:Building)=>boolean=()=>true;
export const registerCurrent=(fn:typeof current)=>{current=fn;};
const serving=(g:Game,b:Building)=>b.hp>0&&(b.service?.until??0)>g.state.time&&g.finished(b)&&current(g,b);
/** Every working building of this service's kind that a people keeps going now. */
export const serviceSites=(g:Game,team:number,id:AgeServiceId)=>g.state.buildings.filter(b=>b.team===team&&b.type===AGE_SERVICES[id].type&&serving(g,b));
const seen=new WeakMap<Game,{at:number;n:number;on:Map<string,boolean>}>();
/** Asked many times a tick, so the answer is kept until the clock or the building list moves. */
export function serviceOn(g:Game,team:number,id:AgeServiceId):boolean{
 let c=seen.get(g);if(!c||c.at!==g.state.time||c.n!==g.state.buildings.length)seen.set(g,c={at:g.state.time,n:g.state.buildings.length,on:new Map()});
 const k=team+id;let on=c.on.get(k);if(on===undefined)c.on.set(k,on=g.state.buildings.some(b=>b.type===AGE_SERVICES[id].type&&b.team===team&&serving(g,b)));return on;
}
const standing=(g:Game,team:number,type:string)=>g.state.buildings.some(b=>b.team===team&&b.type===type&&b.hp>0&&g.finished(b));
/** Share of the usual illness risk left to a people with warm baths. */
export const bathHealth=(g:Game,team:number)=>serviceOn(g,team,'fillBaths')?R.bathIllness:1;
/** Share of fouled water left where a fountain house brings it in closed pipes. */
export const pipedWater=(g:Game,team:number)=>serviceOn(g,team,'mendPipes')?R.pipedFouling:1;
/** Lessons: what people practise sticks better. */
export const lessonRate=(g:Game,team:number)=>(serviceOn(g,team,'holdLessons')?R.lessonRate:1)*(serviceOn(g,team,'holdGuild')?guildTeaching(g,team):1);
/** Wounds close faster under a hospital's care. */
export const hospitalCare=(g:Game,team:number)=>serviceOn(g,team,'nurseSick')?R.hospitalCare:1;
/** Share of storm damage a boat takes within sight of its own people's harbour light. */
export const harbourLight=(g:Game,b:{team:number;x:number;z:number})=>serviceOn(g,b.team,'burnLight')&&serviceSites(g,b.team,'burnLight').some(l=>Math.hypot(l.x-b.x,l.z-b.z)<=R.lightReach)?R.lightShelter:1;
/** Stamped coin of known weight: less is lost in haggling. */
export const mintedTrade=(g:Game,team:number)=>(g.tribe(team)?.items?.coins??0)>=R.mintCoins&&standing(g,team,'mint')?R.mintSpread:0;
/** Masters keep the workshops to a good pace. */
export const guildPace=(g:Game,team:number)=>serviceOn(g,team,'holdGuild')?guildWork(g,team,R.guildPace):1;
/** An inn brings traders by more often, and lets partners deal in larger lots. */
export const innOften=(g:Game,team:number)=>serviceOn(g,team,'hostTraders')?R.innOften:1;
export const innVolume=(g:Game,team:number)=>serviceOn(g,team,'hostTraders')?R.innVolume:0;
/** The bell calls neighbours with buckets: how much slower a fire near a watched tower burns (0 to 1). */
export const bellHelp=(g:Game,x:number,z:number,team?:number)=>g.state.buildings.some(b=>b.type==='bellTower'&&(team===undefined||b.team===team)&&serving(g,b)&&Math.hypot(b.x-x,b.z-z)<=R.bellReach)?R.bellHelp:0;
/** What later ages add to the pace of every workshop (computers, robots). Factors multiply. */
const paces=new Map<string,(g:Game,team:number)=>number>();
export const registerPace=(id:string,fn:(g:Game,team:number)=>number)=>{paces.set(id,fn);};
const paced=new WeakMap<Game,{at:number;n:number;by:Map<number,number>}>();
/** Asked for every workshop in every step; the answer holds until the clock or the building list moves. */
export const eraPace=(g:Game,team:number)=>{let c=paced.get(g);if(!c||c.at!==g.state.time||c.n!==g.state.buildings.length)paced.set(g,c={at:g.state.time,n:g.state.buildings.length,by:new Map()});let f=c.by.get(team);if(f===undefined){f=1;for(const fn of paces.values())f*=fn(g,team);c.by.set(team,f);}return f;};
