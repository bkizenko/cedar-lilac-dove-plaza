/** The measuring side of allegiance: what a town and the others of its people have given each other, who could help it, and what it holds against them.
 *  The record lies on the town hall, so it is there for every people alike and goes with the town. terms.ts reckons, runtime.ts (the player) and
 *  societyRuntime.ts (every other people) act on it. */
import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {registerStateSanitizer} from '../extensions';
import {clamp01} from '../rulerCore';
import {TRADE_PRICING} from '../tradePricing';
import {yearSecondsOf} from '../calendarPacing';
import {activeGovernors,governanceOf} from '../governance';
import {ambitionOf} from '../eras/classical/officials';
import {writtenHold} from '../eras/writing/index';
import {isDependent} from '../settlement';
import {localFoodBalance} from './economy';
import {adminCapacity,hallLoad} from './capacity';
import {estimateRouteMetres,joinedByRoad,ROUTE_RULES,routeRevision} from './routes';
import {firstTown} from './purpose';
import {WRONG_IDS,type Charter,type WrongId} from './schema';
import {BOND,evaluateHall,type HallEvaluation,type HallView,type RealmContext} from './terms';

/** Yearly accounts (each fades with a year's time), in the worth of food. */
export type TownBond={at:number;/** to whom, and since when */team:number;since:number;/** meals from the others, less its own surplus they ate */bread:number;/** goods and dues that went out */out:number;/** gifts that came */gift:number;
 wrongs:number;wrong?:WrongId;/** already counted: goods sent home, the hall's own strength */sent:number;hp:number;/** its people are not the ruler's own: it came by war or treaty */taken?:true;/** walk to the capital and when it was last paced */walk?:number;rev?:number;to?:number};
const PACE=2.2,HELP={/** metres round a town in which armed strangers mean danger */danger:260,at:90} as const;
const armed=(u:Unit)=>!!u.militia||!['worker','leader'].includes(u.type);
const near=(a:{x:number;z:number},b:{x:number;z:number},r:number)=>(a.x-b.x)**2+(a.z-b.z)**2<=r*r;
/** Worth of a thing in food, by the trade table; raw ore and the like at the price of stone. */
export const worthOf=(k:string)=>(TRADE_PRICING.worth as Record<string,number>)[k]??2.2;
const foundedAt=(g:Game,b:Building)=>g.state.communities?.find(c=>c.hall===b.id)?.founded??g.state.time;
export function bondOf(g:Game,b:Building):TownBond{
 const old=b.townBond;if(old&&old.team===b.team)return old;
 // a town that came from another people by force or treaty begins again, and remembers how it came
 const past=b.pastTeams??[],taken=(!!old||past.length>0)&&!past.includes(b.team);
 return b.townBond={at:g.state.time,team:b.team,since:old||past.length?g.state.time:foundedAt(g,b),bread:0,out:0,gift:0,wrongs:taken?.6:0,...(taken?{wrong:'taken' as const,taken:true as const}:{}),sent:b.townHold?.sent??0,hp:b.hp};
}
/** Something was done to a town that it will remember. */
export function wrongTown(g:Game,b:Building,why:WrongId,n:number){const t=bondOf(g,b);t.wrongs=Math.min(1.5,t.wrongs+Math.max(0,n));t.wrong=why;}
/** Goods that really arrived: a gift from the capital, or dues that left the town. */
export function noteCarried(g:Game,b:Building|undefined,good:string,amount:number,dir:'gift'|'dues'){if(!b||!(amount>0))return;const t=bondOf(g,b);t[dir==='gift'?'gift':'out']+=amount*worthOf(good);}
/** Making good: the town has been heard. */
export const healTown=(g:Game,b:Building,share:number)=>{const t=bondOf(g,b);t.wrongs*=1-clamp01(share);if(t.wrongs<.02){t.wrongs=0;delete t.wrong;}};

/** Seconds on foot between a town and its capital, slopes, water and roads counted. Paced again only when a road or bridge changed. */
export function walkTo(g:Game,b:Building,capital:Building,rev=routeRevision(g)):number{
 const t=bondOf(g,b);if(t.walk!==undefined&&t.rev===rev&&t.to===capital.id)return t.walk;
 t.walk=Math.round(estimateRouteMetres(g,b,capital,b.team)*(joinedByRoad(g,b,capital)?ROUTE_RULES.roadDistance:1)/PACE);t.rev=rev;t.to=capital.id;return t.walk;
}
export const charterOf=(g:Game,b:Building):Charter=>b.team===0?g.state.settlements?.halls.find(h=>h.hall===b.id)?.charter??'town':b.townFree?'town':'colony';
/** Towns the ruler must look after, against how many he has people for. */
export function realmOf(g:Game,team:number,capital=firstTown(g,team)):RealmContext{
 const n=new Map<number,number>();for(const u of g.state.units)if(u.team===team&&u.hp>0&&!u.prisoner&&u.homeHall!==undefined)n.set(u.homeHall,(n.get(u.homeHall)??0)+1);
 const halls=g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b)&&b!==capital&&!g.state.settlements?.halls.some(h=>h.hall===b.id&&h.intent)).map(b=>({charter:charterOf(g,b),residents:n.get(b.id)??0}));
 return{load:hallLoad(halls),capacity:adminCapacity(activeGovernors(g,team).length,governanceOf(g,team).policies.includes('lawCode'))+writtenHold(g,team)};
}

/** Bring a town's record up to date. Call it at each review; twice in a moment changes nothing. */
export function keepBond(g:Game,b:Building,capital:Building){
 const s=g.state,t=bondOf(g,b),dt=Math.max(0,s.time-t.at),Y=yearSecondsOf(s);if(dt<=0)return t;t.at=s.time;
 const folk=s.units.filter(u=>u.team===b.team&&u.hp>0&&!u.prisoner&&u.homeHall===b.id),others=s.units.filter(u=>u.team===b.team&&u.hp>0&&!u.prisoner&&u.homeHall===capital.id);
 const fade=Math.exp(-dt/Y);t.bread*=fade;t.out*=fade;t.gift*=fade;t.wrongs*=Math.pow(.5,dt/(BOND.forget*Y));if(t.wrongs<.02){t.wrongs=0;delete t.wrong;}
 // the common store evens things out: who brought in less than it ate was fed by the others, who brought in more fed them
 const f=localFoodBalance(g,b,folk);if(f.hasFoodHistory)t.bread+=(f.demandPerMinute-f.localFood)*Math.min(dt,360)/60;
 const sent=b.townHold?.sent??0;if(sent>t.sent)t.out+=(sent-t.sent)*2.2;t.sent=sent;
 const hunger=(l:Unit[])=>l.length?l.reduce((n,u)=>n+clamp01((u.hunger??0)/100),0)/l.length:0,gap=hunger(folk)-hunger(others);
 if(gap>.15)wrongTown(g,b,'hunger',gap*.8*dt/(Y/4));
 if(b.hp<t.hp-b.maxHp*.08&&s.time>0&&!s.units.some(u=>u.team===b.team&&u.hp>0&&armed(u)&&u.homeHall!==b.id&&near(u,b,HELP.at)))wrongTown(g,b,'raid',.25);
 t.hp=b.hp;return t;
}
/** The town as it stands now. */
export function viewTown(g:Game,b:Building,capital:Building):HallView{
 const s=g.state,t=bondOf(g,b),Y=yearSecondsOf(s),walk=walkTo(g,b,capital),folk=s.units.filter(u=>u.team===b.team&&u.hp>0&&!u.prisoner&&u.homeHall===b.id);
 const f=localFoodBalance(g,b,folk),need=Math.max(1,f.demandPerMinute*Y/60),grown=folk.filter(u=>!isDependent(g,u)).length,bread=f.hasFoodHistory?clamp01(f.localFood/Math.max(.1,f.demandPerMinute)):clamp01(folk.length/10)*.7;
 let foes=0,own=0,rest=0;for(const u of s.units){if(u.hp<=0||u.prisoner||!armed(u))continue;if(u.team===b.team){if(u.homeHall===b.id)own++;else rest++;}else if(near(u,b,HELP.danger)&&g.isFoe(b.team,u.team))foes++;}
 const threat=foes/(foes+own+1),reach=1/(1+walk/BOND.hearing),strange=folk.filter(u=>u.originTeam!==undefined&&u.originTeam!==b.team||u.enslavedFrom!==undefined).length;
 const seat=activeGovernors(g,b.team).find(x=>x.hall===b.id);
 return{charter:charterOf(g,b),residents:folk.length,walk,years:Math.max(0,s.time-t.since)/Y,own:t.taken?0:folk.length?1-strange/folk.length:1,fed:clamp01((Math.max(0,t.bread)+t.gift)/need),given:clamp01((Math.max(0,-t.bread)+t.out)/need),
  threat,help:rest*reach/(rest*reach+own+1),wrongs:t.wrongs,...(t.wrong?{wrong:t.wrong}:{}),alone:clamp01(grown/6)*bread*(1-.6*threat),bread,governor:seat?{quality:seat.quality,ambition:ambitionOf(g,b)}:null};
}
/** How a town feels now. Another lane may ask before a town is sold or given away: under 45 it would mind little, over it would mind much. */
export function feelingOf(g:Game,b:Building):HallEvaluation|null{const cap=firstTown(g,b.team);return cap&&cap!==b?evaluateHall(viewTown(g,b,cap),realmOf(g,b.team,cap)):null;}

const ok=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n);
registerStateSanitizer('settlements:bonds',s=>{for(const b of s.buildings??[]){
 if(!b)continue;if(b.townFree!==undefined&&(b.type!=='townhall'||b.townFree!==true))delete b.townFree;
 const t=b.townBond as Partial<TownBond>|undefined;if(t===undefined)continue;
 if(b.type!=='townhall'||!t||typeof t!=='object'||!ok(t.team)||!ok(t.since)||!ok(t.at)){delete b.townBond;continue;}
 const n=(x:unknown,lo=0)=>ok(x)?Math.max(lo,x):0,wrong=(WRONG_IDS as readonly unknown[]).includes(t.wrong)?t.wrong:undefined;
 b.townBond={at:Math.min(s.time,n(t.at)),team:t.team,since:Math.min(s.time,n(t.since)),bread:n(t.bread,-1e9),out:n(t.out),gift:n(t.gift),wrongs:Math.min(1.5,n(t.wrongs)),...(wrong?{wrong}:{}),...(t.taken===true?{taken:true as const}:{}),sent:n(t.sent),hp:n(t.hp),...(ok(t.walk)&&ok(t.rev)&&ok(t.to)?{walk:n(t.walk),rev:t.rev,to:t.to}:{})};
}});
