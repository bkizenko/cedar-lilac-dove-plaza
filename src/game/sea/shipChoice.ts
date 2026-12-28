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
import {registerTickHook} from '../extensions';
export type WantedShip={plan:string;name:string;loads:number;/** hold of the best hull now */from:number;draft:number;/** a slipway is still missing */slip:boolean};
export const planLoads=(p:PlanTemplate)=>holdLoads({planId:p.id});
export const planDraft=(p:PlanTemplate)=>deriveHull(p.sections).draftM;
export const planKnown=(g:Game,team:number,p:PlanTemplate)=>shipsOn(g)&&p.sections.every(id=>!sectionMethodIssue(g,team,sectionDef(id)!));
/** What a better ship would be worth: the best bargain it could carry to a neighbour we know, beside the best we can carry now. Seconds of our work saved in a year. */
export type ShipPromise={at:number;partner:number;loads:number;gain:number;cost:number};
const promises=new WeakMap<object,Map<number,{at:number;p:ShipPromise|null}>>(),PROMISE={fresh:170,partners:4,trips:2,/** years in which the ship must repay its work */years:2,/** the plain ferry */ferryWork:240};
type Try={loads:number;work:number;hull:Partial<Riverboat>};
/** Being worked out a bargain at a time, before the last answer grows stale. */
type Quest={tries:Try[];sites:number[];now:number[];k:number;best:ShipPromise|null;launch:{x:number;z:number}};
const quests=new WeakMap<object,Map<number,Quest>>(),launches=new WeakMap<object,Map<number,{x:number;z:number}>>();
const kept=<T>(w:WeakMap<object,Map<number,T>>,k:object)=>{let m=w.get(k);if(!m)w.set(k,m=new Map());return m;};
function questFor(g:Game,team:number,launch:{x:number;z:number}):Quest|null{
 const mine=Math.max(0,...(g.state.boats??[]).filter(b=>b.team===team&&b.hp>0).map(holdLoads)),home=g.campOf(team);
 const known=shipsOn(g)?Object.values(PLAN_TEMPLATES).filter(p=>!p.war&&planLoads(p)>mine*1.3&&planKnown(g,team,p)).sort((a,b)=>planLoads(a)-planLoads(b)):[];
 // the plain ferry, and the biggest and the middle one of those we could build
 const tries:Try[]=[...(mine<holdLoads({})?[{loads:holdLoads({}),work:PROMISE.ferryWork,hull:{}}]:[]),...new Set([known[known.length>>1],known.at(-1)].filter(p=>!!p))].map(p=>'sections'in p!?{loads:planLoads(p),work:planWork(p),hull:{planId:p.id,hullClass:p.baseHull as Riverboat['hullClass']}}:p as {loads:number;work:number;hull:Partial<Riverboat>});
 if(!tries.length)return null;
 const sites=g.state.tribes.filter(p=>p.id!==team&&p.id!==3&&p.alive&&!g.isFoe(team,p.id)).map(p=>knownSettlementSite(g,p.id,team)).filter(s=>!!s).sort((a,b)=>Math.hypot(a!.x-home.x,a!.z-home.z)-Math.hypot(b!.x-home.x,b!.z-home.z)).slice(0,PROMISE.partners);
 return{tries,sites:sites.map(s=>s!.team),now:[],k:0,best:null,launch};
}
/** One bargain further. True when all are weighed. */
function further(g:Game,team:number,q:Quest):boolean{
 const n=q.sites.length;if(q.k<n){q.now.push(bargains(g,team,q.sites[q.k++])[0]?.gainFrom??0);return q.k>=n*(1+q.tries.length);}
 const t=q.tries[Math.floor(q.k/n)-1],site=q.sites[q.k%n];if(!t)return true;q.k++;
 const b=bargains(g,team,site,{hull:{id:0,team,dock:0,x:q.launch.x,y:0,z:q.launch.z,facing:0,hp:300,capacity:8,...t.hull}})[0];
 if(b?.water){const gain=(b.gainFrom-Math.max(0,...q.now))*Math.min(PROMISE.trips,yearSecondsOf(g.state)/Math.max(1,b.seconds));if(gain*PROMISE.years>t.work&&(!q.best||gain*PROMISE.years-t.work>q.best.gain*PROMISE.years-q.best.cost))q.best={at:g.state.time,partner:site,loads:t.loads,gain,cost:t.work};}
 return q.k>=n*(1+q.tries.length);
}
export function shipPromise(g:Game,team:number,launch:{x:number;z:number}|undefined):ShipPromise|null{
 const m=kept(promises,g.state),old=m.get(team);if(old&&g.state.time>=old.at&&g.state.time-old.at<PROMISE.fresh)return old.p;if(!launch)return null;
 kept(launches,g.state).set(team,launch);kept(quests,g.state).delete(team);const q=questFor(g,team,launch);if(!q)return null;
 while(q.sites.length&&!further(g,team,q));
 m.set(team,{at:g.state.time,p:q.best});return q.best;
}
registerTickHook('ships:promise',g=>{
 const m=promises.get(g.state);if(!m?.size)return;const busy=kept(quests,g.state);
 for(const [team,old] of m){const age=g.state.time-old.at;if(age<PROMISE.fresh*.8||age>=PROMISE.fresh||!g.tribe(team)?.alive)continue;let q=busy.get(team);
  if(!q){const launch=kept(launches,g.state).get(team),n=launch&&questFor(g,team,launch);if(!n||!n.sites.length)continue;busy.set(team,n);return;}
  if(further(g,team,q)){busy.delete(team);m.set(team,{at:g.state.time,p:q.best});}return;}
});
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
