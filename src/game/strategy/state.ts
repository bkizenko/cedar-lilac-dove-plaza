/** Saved grand strategy, one record per society. Optional field: made by the society mind the first time it reviews. Leaf module, so any planner may read it. */
import {ROADS,STRATEGY_RULES,type Road} from './core';
import {KINDS,type Kind} from '../societyDecisions';
import {COURSES,type Course} from './regard';
import {GOODS,PURSUIT_RULES,WAYS,type Good,type Tried,type Way} from './pursuit';
export type StrategyLog={t:number;text:string};
/** What we make of one neighbour, and what we believed when we decided it. */
export type Regard={course:Course;since:number;at:number;why:string[];odds:number|null;strength:number;wealth:number;strengthTrend:number;wealthTrend:number;trust:number;hostile:boolean;ourPop:number;ourPower:number};
/** The one thing this society is after, and how. `got` counts what came in since `since`; `mark` is the last sign of progress and `by` the date the next one is due. */
export type Pursuit={good:Good;amount:number;use:string;since:number;way:Way;target?:number;site?:{x:number;z:number};wayAt:number;got:number;stock:number;/** what the sign of progress stood at when this way was chosen */base:number;mark:number;markAt:number;by:number;blocker:string};
export type StrategyTeam={pursuit?:Pursuit;tried?:Tried[];/** what trying each way has taught, -1..1 */wayLessons?:Partial<Record<Way,number>>;/** goods given up on, until when */without?:Partial<Record<Good,number>>;pursuitAt?:number;/** the story of what this society went after, newest last */deeds?:StrategyLog[];regard?:Record<string,Regard>;/** what trying each course has taught this people, -1..1 */lessons?:Partial<Record<Course,number>>;powerTrend?:number;powerSeen?:number;powerAt?:number;road:Road;since:number;rulerId:string;yearAt:number;yieldAtYear:number;/** lowest food reserve seen this year, seconds */low:number;margin:number;learned:Partial<Record<Road,number>>;
 step:string;stepTitle:string;bias:Partial<Record<Kind,number>>;/** people to prepare fields and beds for */prepare:number;log:StrategyLog[]};
export type StrategyState={version:1;teams:Record<string,StrategyTeam>};
type S={strategy?:StrategyState};
export const DEEDS_MAX=40;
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
  const logOf=(v:unknown,n:number)=>(Array.isArray(v)?v as StrategyLog[]:[]).filter(e=>e&&fin(e.t)&&typeof e.text==='string').slice(-n).map(e=>({t:e.t,text:e.text.slice(0,200)}));
  const extra:Partial<StrategyTeam>={deeds:logOf(x.deeds,DEEDS_MAX)},p=x.pursuit;
  if(p&&GOODS.includes(p.good)&&WAYS.includes(p.way)&&[p.amount,p.since,p.wayAt,p.got,p.stock,p.base,p.mark,p.markAt,p.by].every(fin))extra.pursuit={good:p.good,amount:p.amount,use:String(p.use??'').slice(0,80),since:p.since,way:p.way,...(Number.isInteger(p.target)?{target:p.target}:{}),...(p.site&&fin(p.site.x)&&fin(p.site.z)?{site:{x:p.site.x,z:p.site.z}}:{}),wayAt:p.wayAt,got:p.got,stock:p.stock,base:p.base,mark:p.mark,markAt:p.markAt,by:p.by,blocker:String(p.blocker??'').slice(0,120)};
  if(Array.isArray(x.tried))extra.tried=x.tried.filter(t=>t&&GOODS.includes(t.good)&&WAYS.includes(t.way)&&fin(t.at)).slice(-PURSUIT_RULES.triedMax).map(t=>({good:t.good,way:t.way,...(Number.isInteger(t.target)?{target:t.target}:{}),at:t.at,why:String(t.why??'').slice(0,120)}));
  const wl:StrategyTeam['wayLessons']={},wo:StrategyTeam['without']={};for(const w of WAYS)if(fin(x.wayLessons?.[w]))wl[w]=lim(x.wayLessons![w]!,-1,1);for(const q of GOODS)if(fin(x.without?.[q]))wo[q]=x.without![q]!;
  Object.assign(extra,{wayLessons:wl,without:wo},fin(x.pursuitAt)?{pursuitAt:x.pursuitAt}:{});
  teams[k]={...extra,regard,lessons,...(fin(x.powerTrend)?{powerTrend:x.powerTrend}:{}),...(fin(x.powerSeen)?{powerSeen:x.powerSeen}:{}),...(fin(x.powerAt)?{powerAt:x.powerAt}:{}),road:x.road,since:x.since,rulerId:String(x.rulerId??'').slice(0,64),yearAt:x.yearAt,yieldAtYear:x.yieldAtYear,low:x.low,margin:lim(x.margin,0,STRATEGY_RULES.leanMax),learned,bias,prepare:lim(x.prepare,0,1e5),
   step:String(x.step??'').slice(0,32),stepTitle:String(x.stepTitle??'').slice(0,96),log:(Array.isArray(x.log)?x.log:[]).filter(e=>e&&fin(e.t)&&typeof e.text==='string').slice(-8).map(e=>({t:e.t,text:e.text.slice(0,160)}))};
 }
 (s as S).strategy={version:1,teams};
}

/** The good a society is digging, fetching or bargaining for now, and how much it means to have; 0 when it is not after that good. */
export function pursuedAmount(s:object,team:number,good:string):number{const p=strategyOf(s,team)?.pursuit;return p&&p.good===good&&p.way!=='forgo'?p.amount:0;}
