/** Which ship do these people want? The next hull up from the one they have, among those they know how to build, if their trade could fill it. */
import type {Game} from '../sim';
import type {Building} from '../types';
import {PLAN_TEMPLATES,deriveHull,planWorkSeconds,sectionDef,type PlanTemplate} from '../ships/sections';
import {sectionMethodIssue,shipsOn} from '../ships/yard';
import {hasWork} from '../navalPorts';
import {holdLoads,loadOf} from '../shipHold';
import {yearSecondsOf} from '../calendarPacing';
import {knownSettlementSite} from '../barter';
import {bargains} from '../commerce/worth';
import type {Riverboat} from '../boats';
export type WantedShip={plan:string;name:string;loads:number;/** hold of the best hull now */from:number;draft:number;/** a slipway is still missing */slip:boolean};
export const planLoads=(p:PlanTemplate)=>holdLoads({planId:p.id});
export const planDraft=(p:PlanTemplate)=>deriveHull(p.sections).draftM;
export const planKnown=(g:Game,team:number,p:PlanTemplate)=>shipsOn(g)&&p.sections.every(id=>!sectionMethodIssue(g,team,sectionDef(id)!));
/** What a better ship would be worth: the best bargain it could carry to a neighbour we know, beside the best we can carry now. Seconds of our work saved in a year. */
export type ShipPromise={at:number;partner:number;loads:number;gain:number;cost:number};
const promises=new WeakMap<object,Map<number,{at:number;p:ShipPromise|null}>>(),PROMISE={fresh:170,partners:4,trips:2,/** years in which the ship must repay its work */years:2,/** the plain ferry */ferryWork:240};
export function shipPromise(g:Game,team:number,launch:{x:number;z:number}|undefined):ShipPromise|null{
 let m=promises.get(g.state);if(!m)promises.set(g.state,m=new Map());const old=m.get(team);if(old&&g.state.time>=old.at&&g.state.time-old.at<PROMISE.fresh)return old.p;if(!launch)return null;
 const mine=Math.max(0,...(g.state.boats??[]).filter(b=>b.team===team&&b.hp>0).map(holdLoads)),home=g.campOf(team);
 const known=shipsOn(g)?Object.values(PLAN_TEMPLATES).filter(p=>!p.war&&planLoads(p)>mine*1.3&&planKnown(g,team,p)).sort((a,b)=>planLoads(a)-planLoads(b)):[];
 // the plain ferry, and the biggest and the middle one of those we could build
 const tries:{loads:number;work:number;hull:Partial<Riverboat>}[]=[...(mine<holdLoads({})?[{loads:holdLoads({}),work:PROMISE.ferryWork,hull:{}}]:[]),...new Set([known[known.length>>1],known.at(-1)].filter(p=>!!p))].map(p=>'sections'in p!?{loads:planLoads(p),work:planWork(p),hull:{planId:p.id,hullClass:p.baseHull as Riverboat['hullClass']}}:p as {loads:number;work:number;hull:Partial<Riverboat>});
 if(!tries.length)return null;
 const sites=g.state.tribes.filter(p=>p.id!==team&&p.id!==3&&p.alive&&!g.isFoe(team,p.id)).map(p=>knownSettlementSite(g,p.id,team)).filter(s=>!!s).sort((a,b)=>Math.hypot(a!.x-home.x,a!.z-home.z)-Math.hypot(b!.x-home.x,b!.z-home.z)).slice(0,PROMISE.partners);
 let best:ShipPromise|null=null;const now=sites.map(s=>bargains(g,team,s!.team)[0]?.gainFrom??0),most=Math.max(0,...now),year=yearSecondsOf(g.state);
 for(const t of tries)for(const s of sites){const b=bargains(g,team,s!.team,{hull:{id:0,team,dock:0,x:launch.x,y:0,z:launch.z,facing:0,hp:300,capacity:8,...t.hull}})[0];if(!b?.water)continue;
  const gain=(b.gainFrom-most)*Math.min(PROMISE.trips,year/Math.max(1,b.seconds));if(gain*PROMISE.years>t.work&&(!best||gain*PROMISE.years-t.work>best.gain*PROMISE.years-best.cost))best={at:g.state.time,partner:s!.team,loads:t.loads,gain,cost:t.work};}
 m.set(team,{at:g.state.time,p:best});return best;
}
export const promisedShip=(g:Game,team:number)=>{const p=promises.get(g.state)?.get(team)?.p;return p&&g.state.time-p.at<PROMISE.fresh*2?p:null;};
/** Loads one voyage should carry: the biggest bargain of the last year, one way, or what a better ship would find to carry. */
export function voyageDemand(g:Game,team:number){let n=0;const now=g.state.time,year=yearSecondsOf(g.state);for(const o of g.state.tradeNeeds?.offers??[])if((o.from===team)&&o.water&&now-o.createdAt<year&&o.phase!=='declined'&&o.phase!=='failed')n=Math.max(n,(o.quoted?.giveAmount??0)/loadOf(o.give.kind),(o.quoted?.getAmount??0)/loadOf(o.get.kind));return Math.max(n,promisedShip(g,team)?.loads??0);}
export function wantedShip(g:Game,team:number,dock?:Building):WantedShip|null{
 if(!shipsOn(g))return null;const need=voyageDemand(g,team);if(need<=0)return null;
 const from=Math.max(1,...(g.state.boats??[]).filter(b=>b.team===team&&b.hp>0).map(holdLoads));if(need<from*.85)return null;
 const plans=Object.values(PLAN_TEMPLATES).filter(p=>!p.war&&planLoads(p)>from*1.2&&planKnown(g,team,p)).sort((a,b)=>planLoads(a)-planLoads(b));
 // the smallest that takes the whole cargo, else the largest there is
 const p=plans.find(p=>planLoads(p)>=need)??plans.at(-1);if(!p)return null;
 return{plan:p.id,name:p.name,loads:planLoads(p),from,draft:planDraft(p),slip:!!dock&&!hasWork(g,dock.id,'slipway')&&p.sections.some(id=>sectionDef(id)!.yard.includes('slipway'))};
}
/** Work and goods in a hull, in seconds of people's time. */
export const planWork=(p:PlanTemplate)=>planWorkSeconds(p)+p.sections.reduce((n,id)=>{const c=sectionDef(id)!.cost;return n+c.wood*2+c.cordage*6+(c.iron??0)*8+c.copper*8+Object.values(c.items??{}).reduce((a,b)=>a+(b??0)*12,0);},0);
