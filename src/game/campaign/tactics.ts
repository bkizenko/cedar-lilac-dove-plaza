/** How a general takes a town, and how he fights in the field. He looks at the wall, the men on it, his own men and the hour, puts a price in seconds and in lives on every way he can think of,
 *  and takes the cheapest. A poor general thinks of little and misjudges; a good one thinks of more. A people learns from what worked. Nothing is scripted by age: guns, ladders and riders
 *  change the prices, and with them the choice. Sources in docs/SIEGE_AND_CAMPAIGNS.md. */
import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {strength} from '../battle';
import {unitCombatRole} from '../combatDoctrine';
import {isLeaving} from '../battleState';
import {commandersOf} from '../commanders';
import {rulerOf} from '../rulersRuntime';
import {reserveSeconds} from '../settlement';
import type {InvasionCampaign} from '../rivalInvasion';
export const PLANS=['storm','feint','lure','night','ring'] as const;
export type SiegePlan=typeof PLANS[number];
export type Lessons=Partial<Record<SiegePlan,[number,number]>>;
export const TACTICS={/** a life is worth this many seconds of waiting */life:45,/** least men for a second party, and its share */split:12,share:.3,feintLead:22,/** how far the bait draws back, and how long it waits for them to come */lureBack:46,lureSeconds:55,/** longest wait for dark */dark:170,ringSeconds:420,/** a poor general errs by up to this share */err:.6,/** skill needed to think of each plan */needs:{storm:0,ring:.3,feint:.38,night:.42,lure:.5}} as const;
const T=TACTICS;
type P={x:number;z:number};type S={warLessons?:Record<string,Lessons>};
/** 0..1: how good the one who leads is: a commander with the host, else the ruler's own gift, else the oldest hand among them. */
export function generalship(g:Game,team:number,men:readonly Unit[]):number{
 const ids=new Set(men.map(u=>u.id)),c=commandersOf(g,team).filter(c=>c.status==='serving'&&ids.has(c.unitId)).sort((a,b)=>b.level-a.level)[0],r=rulerOf(g,team)?.ruler,own=r?(r.traits.boldness*.3+r.traits.prudence*.3+r.comp.statecraft*.4)/100:.4;
 return Math.min(1,Math.max(own*.8,c?.35+.13*c.level:0,Math.min(.7,Math.max(0,...men.map(u=>u.combatXP||0))/200)));
}
/** The same general judges the same field the same way, right or wrong. */
const guess=(g:Game,c:InvasionCampaign,plan:string,skill:number)=>{let h=Math.imul((g.state.seed|0)^Math.imul(c.id,0x9e3779b1),0x85ebca6b);for(let i=0;i<plan.length;i++)h=Math.imul(h^plan.charCodeAt(i),16777619);h^=h>>>15;return 1+((h>>>0)/4294967296*2-1)*T.err*(1-skill);};
export type Sight={/** strength on both sides */us:number;them:number;men:number;guards:number;/** seconds to get in once they go, 0 when open */breach:number;walled:boolean;/** seconds until dark, 0 at night */dark:number;/** the food of the town, seconds */food:number;/** 0..1 how rash its ruler is */boldFoe:number;riders:number};
/** What each way would cost, in seconds. Pure. */
export function priceOf(plan:SiegePlan,s:Sight):number{
 const odds=s.us/Math.max(.3,s.them),fight=(edge:number)=>T.life*s.men*Math.min(.8,.32/Math.pow(Math.max(.3,odds*edge),1.4)),wall=s.walled?1+.05*s.guards:1;
 switch(plan){
  case 'storm':return s.breach*wall+fight(1/wall);
  // two parties: the watch runs to the wrong wall. It takes men to spare, and a watch to fool
  case 'feint':return s.men<T.split||!s.walled||s.guards<3?Infinity:T.feintLead+s.breach*(1+.02*s.guards)+fight(1/(1+.02*s.guards))*1.04;
  // a show of flight: a rash town comes out after them; in the open ranks and riders tell
  case 'lure':return s.men<8||!s.walled||odds<.7||s.them<3?Infinity:T.lureSeconds+(1-.75*s.boldFoe)*s.breach*wall+fight(1+.3*s.boldFoe+.02*Math.min(10,s.riders))+(1-s.boldFoe)*60;
  // in the dark few stand on the wall, but a host loses its way
  case 'night':return s.dark>T.dark||s.men>40?Infinity:s.dark+s.breach*(1+.02*s.guards)+fight(1/(1+.015*s.guards))*1.12;
  // hunger costs time, not blood. It wants a ring that holds against a sally
  default:return !s.walled||odds<1.4||s.men<10?Infinity:Math.min(T.ringSeconds*2,s.food*.8+120)+fight(1.5)*.4;
 }
}
export const knownPlans=(skill:number)=>PLANS.filter(p=>skill>=T.needs[p]);
function secondsToDark(g:Game):number{if(g.isNight())return 0;const s=g.state,was=s.time;for(let t=15;t<=T.dark+15;t+=15){s.time=was+t;const n=g.isNight();s.time=was;if(n)return t;}return 1e6;}
export function sightOf(g:Game,hall:Building,men:readonly Unit[],there:readonly Unit[],breach:number,walled:boolean):Sight{
 const sum=(l:readonly Unit[])=>l.reduce((n,u)=>n+strength(u),0);
 // hunger shows from outside: thin smoke, people at the roots; the count of the sacks does not
 return{us:sum(men),them:sum(there),men:men.length,guards:there.length,breach,walled,dark:secondsToDark(g),food:reserveSeconds(g,hall.team)<120?100:600,boldFoe:(rulerOf(g,hall.team)?.ruler?.traits.boldness??50)/100,riders:men.filter(u=>unitCombatRole(u)==='mounted').length};
}
export function choosePlan(g:Game,c:InvasionCampaign,men:readonly Unit[],s:Sight):{plan:SiegePlan;prices:[SiegePlan,number][]}{
 const skill=generalship(g,c.team,men),past=(g.state as S).warLessons?.[c.team]??{},faith=(p:SiegePlan)=>{const l=past[p];return l&&l[0]?1.25-.5*(l[1]+.5)/(l[0]+1):1;};
 const prices=knownPlans(skill).map(p=>[p,priceOf(p,s)*guess(g,c,p,skill)*faith(p)] as [SiegePlan,number]).filter(x=>Number.isFinite(x[1])).sort((a,b)=>a[1]-b[1]);
 return{plan:prices[0]?.[0]??'storm',prices};
}
/** What a people takes home from a campaign, won or lost. */
export function learnPlan(g:Game,team:number,plan:SiegePlan,won:boolean){const all=(g.state as S).warLessons??={},l=all[team]??={},x=l[plan]??=[0,0];x[0]=Math.min(20,x[0]+1);if(won)x[1]=Math.min(20,x[1]+1);}
export const validLessons=(v:unknown,teams:number):boolean=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.entries(v).every(([k,l])=>Number(k)>=0&&Number(k)<teams&&!!l&&typeof l==='object'&&Object.entries(l as object).every(([p,x])=>(PLANS as readonly string[]).includes(p)&&Array.isArray(x)&&x.length===2&&x.every(n=>Number.isInteger(n)&&n>=0&&n<=20)));
export const PLAN_WORDS:Record<SiegePlan,string>={storm:'goes straight for the town',feint:'splits, and one party makes a noise on the far side',lure:'draws back as if beaten',night:'waits for the dark',ring:'shuts the town in and waits for hunger'};
/** In the field: riders, or the quick, go round while the line holds the enemy in front. */
export function wingOf(g:Game,team:number,men:readonly Unit[],foes:readonly Unit[]):Unit[]{
 if(men.length<10||foes.length<4||generalship(g,team,men)<.4)return [];const able=men.filter(u=>!isLeaving(u)&&u.range<8),quick=able.filter(u=>unitCombatRole(u)==='mounted'),rest=able.filter(u=>unitCombatRole(u)!=='mounted').sort((a,b)=>b.speed-a.speed||a.id-b.id),sum=(l:readonly Unit[])=>l.reduce((n,u)=>n+strength(u),0),n=Math.max(3,Math.floor(men.length*.28));
 return quick.length>=3?quick.slice(0,n):sum(men)>=.9*sum(foes)?rest.slice(0,n):[];
}
export const wingPlace=(heart:P,foe:P,side:number):P=>{const d=Math.hypot(foe.x-heart.x,foe.z-heart.z)||1,fx=(foe.x-heart.x)/d,fz=(foe.z-heart.z)/d;return{x:foe.x+fx*8-fz*side*22,z:foe.z+fz*8+fx*side*22};};
