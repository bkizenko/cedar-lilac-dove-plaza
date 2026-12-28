/** SPIES. One person steals up to a hall by night, listens, and has to come home with it: how many are armed, how long the food lasts, what the ruler means to do. Caught, he is a thief like any other and nobody hears a word.
 *  The way there and back, being seen and being caught are those of nightRaid.ts. The same for every people: a ruler who means to move against a neighbour sends one first. */
import type {Game} from './sim';
import type {Unit} from './types';
import {registerStateSanitizer} from './extensions';
import {yearSecondsOf} from './calendarPacing';
import {isDependent,reserveSeconds} from './settlement';
import {stepOf} from './strategy/state';
import {lifeEvent} from './communities';
export type SpyNews={armed:number;/** what they are worth in a fight */power:number;people:number;/** seconds the food lasts, and how much of it */lasts:number;food:number;plan?:string;to?:number};
export type SpyReport=SpyNews&{by:number;on:number;at:number};
export const SPYING={/** seconds at the door */listen:9,/** he takes more care than a thief */quiet:.45,/** years for which a report is worth something */fresh:1,most:32} as const;
type S={spyReports?:SpyReport[]};
export const reportsOf=(g:Game)=>(g.state as S).spyReports??[];
export const spyReport=(g:Game,by:number,on:number):SpyReport|undefined=>{const r=reportsOf(g).find(r=>r.by===by&&r.on===on);return r&&g.state.time-r.at<SPYING.fresh*yearSecondsOf(g.state)?r:undefined;};
/** What there is to hear at that hall tonight. */
export function overhear(g:Game,owner:number):SpyNews{
 const l=g.state.units.filter(u=>u.team===owner&&u.hp>0&&!u.prisoner&&u.type!=='leader'&&!isDependent(g,u)&&(!!u.militia||u.type!=='worker')),s=stepOf(g.state,owner),h=reserveSeconds(g,owner);
 return{armed:l.length,power:l.reduce((n,u)=>n+Math.max(.2,u.dmg/10),0),people:g.popNow(owner),lasts:Number.isFinite(h)?Math.min(1e7,h):1e7,food:Math.floor(g.tribe(owner).food),...(s?{plan:s.v,...(s.to!==undefined?{to:s.to}:{})}:{})};
}
const MEANS:Partial<Record<string,(to:string)=>string>>={raid:t=>`They mean to raid ${t}`,take:t=>`They mean to take ${t}`,demand:t=>`They mean to make ${t} pay`,arm:()=>'They are arming',wall:()=>'They are walling themselves in',settle:()=>'They mean to found a new town',pact:t=>`They want a pact with ${t}`,gift:t=>`They want ${t} as friends`,trespass:t=>`They mean to dig on ground of ${t}`};
/** In a few words. */
export function spyWords(g:Game,r:SpyNews&{by:number}):string{
 const year=yearSecondsOf(g.state),y=r.lasts/year,food=y<.12?'almost no food':y<.4?'food for a season':y<1?'food for half a year':'food for a year and more',to=r.to===undefined?'':r.to===r.by&&r.by===0?'us':g.tribe(r.to)?.name??'';
 const plan=r.plan&&MEANS[r.plan]?.(to);return `${r.armed} armed of ${r.people}, ${food}.${plan?` ${plan}.`:''}`;
}
/** He is home with it. */
export function fileReport(g:Game,u:Unit,owner:number,n:SpyNews){
 const s=g.state as S,r:SpyReport={...n,by:u.team,on:owner,at:g.state.time};s.spyReports=[r,...reportsOf(g).filter(o=>!(o.by===r.by&&o.on===r.on))].slice(0,SPYING.most);
 if(u.team===0){const text=`${g.tribe(owner).name}: ${spyWords(g,r)}`;g.banner(text,10);lifeEvent(g,0,`Our spy is back. ${text}`);}
}
const num=(v:unknown,b=1e9)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=b;
export const validNews=(r:unknown)=>{const n=r as SpyNews;return !!n&&typeof n==='object'&&num(n.armed)&&num(n.power)&&num(n.people)&&num(n.lasts)&&num(n.food)&&(n.plan===undefined||typeof n.plan==='string'&&n.plan.length<20)&&(n.to===undefined||num(n.to,1e5));};
registerStateSanitizer('spies',(x:object)=>{const s=x as S;if(s.spyReports===undefined)return;if(!Array.isArray(s.spyReports)){delete s.spyReports;return;}s.spyReports=s.spyReports.filter(r=>validNews(r)&&num(r.by,1e5)&&num(r.on,1e5)&&num(r.at)).slice(0,SPYING.most);});
