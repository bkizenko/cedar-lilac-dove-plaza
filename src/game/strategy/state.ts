/** Saved mind of each society's ruler. Optional field, made the first time a ruler thinks. Leaf module, so any planner may read it. */
import {VERBS,STARS,PLAIN_CRAFT,type Craft,type Star,type Verb} from './imagine';
import type {Kind} from '../societyDecisions';
export const GOODS=['copper','iron','stone','food','tin'] as const;
export type Good=typeof GOODS[number];
export const WAYS=['dig','bridge','search','poach','trade','court','take'] as const;
export type Way=typeof WAYS[number];
export const COURSES=['take','squeeze','court','trade','brace','leave'] as const;
export type Course=typeof COURSES[number];
export type StrategyLog={t:number;text:string};
/** One step: what, toward whom (a real society id), and why, as found by imagining the plan without it. */
export type Step={v:Verb;to?:number;why:string};
/** Goods being fetched for the step in hand. */
export type Pursuit={good:Good;amount:number;use:string;way:Way;target?:number;site?:{x:number;z:number};wayAt:number;got:number;stock:number;by:number;blocker:string};
export const SEEN=['land','arms','metal','trust','towns','beds','tools','walls','renown','wares','hold','store','water','road','tin'] as const;
export type Seen=Record<typeof SEEN[number],number>;
export type StrategyTeam={
 /** standing with its own people won by feasts and works, fading with time */goodwill?:number;
 /** where the next town is to be, what drew the ruler to it */place?:{x:number;z:number;why:string};
 /** the road by which this ruler means to win, how near it is (0..1), and the last mark announced *//** what the spare hands do while the main step is under way */side?:{v:Verb;why:string};star?:Star;near?:number;told?:number;/** when the road was chosen, by whom, and how near it then was */starAt?:number;starBy?:string;starFrom?:number;/** whose goal it is: this ruler's alone, the house's, or sworn for as long as the people lasts */vow?:'own'|'house'|'sworn';/** 0..1 how much this ruler has yet to show that the rule is theirs: high on taking power, worn down by deeds, slowly by years */unproven?:number;
 /** what was tried and came to nothing: how often, and until when the ruler will not count on it */setback:Record<string,{n:number;until:number}>;
 /** the line of steps settled on, the step in hand, when it began, and when it must have shown something */steps:Step[];at:number;stepAt:number;stepBy:number;blocker:string;/** since when nothing could be done about it */blockAt?:number;
 /** how good the ruler expected things to be, and what it measured when the step began */hope:number;seen:Seen;
 /** what this people has learned of its own hands */craft:Craft;/** learned temper of others, 0 peaceful .. 1 warlike */temper:Record<string,number>;
 /** signature of the known situation; a change is news, and news is thought about */news:string;thoughtAt:number;rulerId:string;
 course:Record<string,Course>;pursuit?:Pursuit;/** people to prepare fields and beds for */prepare:number;/** learned extra harvest kept against a bad year */margin:number;low:number;yearAt:number;
 /** the story of what this ruler decided, newest last */deeds:StrategyLog[]};
export type StrategyState={version:2;teams:Record<string,StrategyTeam>};
type S={strategy?:StrategyState};
export const DEEDS_MAX=60,MARGIN_MAX=.6;
export const strategyOf=(s:object,team:number):StrategyTeam|undefined=>(s as S).strategy?.teams[String(team)];
export function ensureStrategy(s:object):StrategyState{return (s as S).strategy??={version:2,teams:{}};}
/** Points of standing with its own people that a ruler has earned. */
export const goodwillOf=(s:object,team:number)=>{const t=strategyOf(s,team);return t?(t.goodwill??0)-UNPROVEN_COST*(t.unproven??0):0;};
/** Standing a wholly unproven ruler lacks. */
export const UNPROVEN_COST=26;
/** Is this people busy with such work now, as its main step or beside it? */
export const doing=(s:object,team:number,v:Verb)=>{const t=strategyOf(s,team);return !!t&&(t.steps[t.at]?.v===v||t.side?.v===v);};
export const stepOf=(s:object,team:number):Step|undefined=>{const t=strategyOf(s,team);return t?.steps[t.at];};
/** The good a society is after now, and how much it means to have; 0 when it is not after that good. */
export function pursuedAmount(s:object,team:number,good:string):number{const p=strategyOf(s,team)?.pursuit;return p?.good===good?p.amount:0;}
/** Which everyday plan of the council serves the step in hand. */
export const STEP_KIND:Partial<Record<Verb,Kind>>={till:'stockpile',house:'grow',craft:'grow',wall:'fortify',arm:'fortify',settle:'settle',gift:'ally',pact:'ally',buyMetal:'trade',buyFood:'trade',demand:'raid',raid:'raid',take:'raid'};
const fin=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x);
const lim=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
/** Repairs or drops a decoded record in place; never rejects a save. A society whose record is dropped simply thinks again. */
export function sanitizeStrategy(s:object){
 const raw=(s as {strategy?:unknown}).strategy;if(raw===undefined)return;
 const src=(raw as StrategyState|null)?.version===2?(raw as StrategyState).teams:undefined;
 if(!src||typeof src!=='object'||Array.isArray(src)){delete (s as S).strategy;return;}
 const teams:Record<string,StrategyTeam>={},str=(v:unknown,n:number)=>String(v??'').slice(0,n);
 for(const [k,x] of Object.entries(src).slice(0,64)){
  if(!/^\d{1,4}$/.test(k)||!x||typeof x!=='object'||!Array.isArray(x.steps)||![x.at,x.stepAt,x.stepBy,x.hope,x.thoughtAt,x.prepare,x.margin,x.low,x.yearAt].every(fin)||!x.seen||!SEEN.slice(0,10).every(q=>fin(x.seen[q])))continue;
  const craft={...PLAIN_CRAFT};for(const c of Object.keys(craft) as (keyof Craft)[])if(fin(x.craft?.[c]))craft[c]=lim(x.craft[c],.25,1.8);
  const temper:Record<string,number>={},course:Record<string,Course>={};
  for(const [o,v] of Object.entries(x.temper??{}).slice(0,32))if(/^\d{1,4}$/.test(o)&&fin(v))temper[o]=lim(v,0,1);
  for(const [o,v] of Object.entries(x.course??{}).slice(0,32))if(/^\d{1,4}$/.test(o)&&COURSES.includes(v))course[o]=v;
  const setback:StrategyTeam['setback']={};for(const [o,v] of Object.entries(x.setback??{}).slice(0,64))if(/^[a-zA-Z]{2,12}\d{0,4}$/.test(o)&&v&&fin(v.n)&&fin(v.until))setback[o]={n:lim(Math.floor(v.n),1,6),until:v.until};
  const p=x.pursuit,pursuit=p&&GOODS.includes(p.good)&&WAYS.includes(p.way)&&[p.amount,p.wayAt,p.got,p.stock,p.by].every(fin)?{good:p.good,amount:p.amount,use:str(p.use,120),way:p.way,...(Number.isInteger(p.target)?{target:p.target}:{}),...(p.site&&fin(p.site.x)&&fin(p.site.z)?{site:{x:p.site.x,z:p.site.z}}:{}),wayAt:p.wayAt,got:p.got,stock:p.stock,by:p.by,blocker:str(p.blocker,120)}:undefined;
  teams[k]={steps:x.steps.filter(q=>q&&VERBS.includes(q.v)&&(q.to===undefined||Number.isInteger(q.to))).slice(0,8).map(q=>({v:q.v,...(q.to!==undefined?{to:q.to}:{}),why:str(q.why,200)})),at:Math.max(0,Math.floor(x.at)),stepAt:x.stepAt,stepBy:x.stepBy,blocker:str(x.blocker,120),...(fin(x.blockAt)?{blockAt:x.blockAt}:{}),...(x.side&&VERBS.includes(x.side.v)?{side:{v:x.side.v,why:str(x.side.why,200)}}:{}),...(x.star&&STARS.includes(x.star)?{star:x.star}:{}),...(fin(x.near)?{near:lim(x.near!,0,1)}:{}),...(fin(x.starAt)?{starAt:x.starAt}:{}),...(x.starBy?{starBy:str(x.starBy,64)}:{}),...(fin(x.starFrom)?{starFrom:x.starFrom}:{}),...(fin(x.unproven)?{unproven:lim(x.unproven!,0,1)}:{}),...(x.vow&&['own','house','sworn'].includes(x.vow)?{vow:x.vow}:{}),...(fin(x.told)?{told:x.told}:{}),...(x.place&&fin(x.place.x)&&fin(x.place.z)?{place:{x:x.place.x,z:x.place.z,why:str(x.place.why,160)}}:{}),...(fin(x.goodwill)?{goodwill:lim(x.goodwill!,0,30)}:{}),hope:x.hope,
   seen:Object.fromEntries(SEEN.map(q=>[q,fin(x.seen[q])?x.seen[q]:0])) as Seen,setback,craft,temper,news:str(x.news,200),thoughtAt:x.thoughtAt,rulerId:str(x.rulerId,64),course,...(pursuit?{pursuit}:{}),prepare:lim(x.prepare,0,1e5),margin:lim(x.margin,0,MARGIN_MAX),low:x.low,yearAt:x.yearAt,
   deeds:(Array.isArray(x.deeds)?x.deeds:[]).filter(e=>e&&fin(e.t)&&typeof e.text==='string').slice(-DEEDS_MAX).map(e=>({t:e.t,text:e.text.slice(0,600)}))};
 }
 (s as S).strategy={version:2,teams};
}

/** How many towns a people can keep peopled: one for every ten of them, and always a second to grow into. Nothing else stops a people from filling its country and then the world. */
export const townsHeld=(pop:number)=>Math.max(2,Math.min(40,Math.floor(pop/10)));
