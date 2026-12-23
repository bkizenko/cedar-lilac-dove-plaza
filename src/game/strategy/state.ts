/** Saved grand strategy, one record per society. Optional field: made by the society mind the first time it reviews. Leaf module, so any planner may read it. */
import {ROADS,STRATEGY_RULES,type Road} from './core';
import {KINDS,type Kind} from '../societyDecisions';
import {COURSES,type Course} from './regard';
export type StrategyLog={t:number;text:string};
/** What we make of one neighbour, and what we believed when we decided it. */
export type Regard={course:Course;since:number;at:number;why:string[];odds:number|null;strength:number;wealth:number;strengthTrend:number;wealthTrend:number;trust:number;hostile:boolean;ourPop:number;ourPower:number};
export type StrategyTeam={regard?:Record<string,Regard>;/** what trying each course has taught this people, -1..1 */lessons?:Partial<Record<Course,number>>;powerTrend?:number;powerSeen?:number;powerAt?:number;road:Road;since:number;rulerId:string;yearAt:number;yieldAtYear:number;/** lowest food reserve seen this year, seconds */low:number;margin:number;learned:Partial<Record<Road,number>>;
 step:string;stepTitle:string;bias:Partial<Record<Kind,number>>;/** people to prepare fields and beds for */prepare:number;log:StrategyLog[]};
export type StrategyState={version:1;teams:Record<string,StrategyTeam>};
type S={strategy?:StrategyState};
export const strategyOf=(s:object,team:number):StrategyTeam|undefined=>(s as S).strategy?.teams[String(team)];
export function ensureStrategy(s:object):StrategyState{return (s as S).strategy??={version:1,teams:{}};}
const fin=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x);
const lim=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
/** Repairs or drops a decoded record in place; never rejects a save. A dropped society simply chooses again. */
export function sanitizeStrategy(s:object){
 const raw=(s as {strategy?:unknown}).strategy;if(raw===undefined)return;
 const src=(raw as StrategyState|null)?.version===1?(raw as StrategyState).teams:undefined;
 if(!src||typeof src!=='object'||Array.isArray(src)){delete (s as S).strategy;return;}
 const teams:Record<string,StrategyTeam>={};
 for(const [k,x] of Object.entries(src).slice(0,64)){
  if(!/^\d{1,4}$/.test(k)||!x||typeof x!=='object'||!ROADS.includes(x.road)||![x.since,x.yearAt,x.yieldAtYear,x.low,x.margin,x.prepare].every(fin))continue;
  const learned:StrategyTeam['learned']={},bias:StrategyTeam['bias']={};
  for(const r of ROADS)if(fin(x.learned?.[r]))learned[r]=lim(x.learned[r]!,-1,1);
  for(const q of KINDS)if(fin(x.bias?.[q]))bias[q]=lim(x.bias[q]!,-40,40);
  const regard:Record<string,Regard>={},lessons:StrategyTeam['lessons']={};
  for(const c of COURSES)if(fin(x.lessons?.[c]))lessons[c]=lim(x.lessons![c]!,-1,1);
  if(x.regard&&typeof x.regard==='object')for(const [o,r] of Object.entries(x.regard).slice(0,16)){
   if(!/^\d{1,4}$/.test(o)||!r||!COURSES.includes(r.course)||![r.since,r.at,r.strength,r.wealth,r.strengthTrend,r.wealthTrend,r.trust,r.ourPop,r.ourPower].every(fin))continue;
   regard[o]={course:r.course,since:r.since,at:r.at,why:(Array.isArray(r.why)?r.why:[]).filter(w=>typeof w==='string').slice(0,3).map(w=>w.slice(0,100)),odds:fin(r.odds)?lim(r.odds,0,1):null,strength:r.strength,wealth:r.wealth,strengthTrend:r.strengthTrend,wealthTrend:r.wealthTrend,trust:r.trust,hostile:r.hostile===true,ourPop:r.ourPop,ourPower:r.ourPower};
  }
  teams[k]={regard,lessons,...(fin(x.powerTrend)?{powerTrend:x.powerTrend}:{}),...(fin(x.powerSeen)?{powerSeen:x.powerSeen}:{}),...(fin(x.powerAt)?{powerAt:x.powerAt}:{}),road:x.road,since:x.since,rulerId:String(x.rulerId??'').slice(0,64),yearAt:x.yearAt,yieldAtYear:x.yieldAtYear,low:x.low,margin:lim(x.margin,0,STRATEGY_RULES.leanMax),learned,bias,prepare:lim(x.prepare,0,1e5),
   step:String(x.step??'').slice(0,32),stepTitle:String(x.stepTitle??'').slice(0,96),log:(Array.isArray(x.log)?x.log:[]).filter(e=>e&&fin(e.t)&&typeof e.text==='string').slice(-8).map(e=>({t:e.t,text:e.text.slice(0,160)}))};
 }
 (s as S).strategy={version:1,teams};
}
