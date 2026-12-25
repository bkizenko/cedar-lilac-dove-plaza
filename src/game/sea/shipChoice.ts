/** Which ship do these people want? The next hull up from the one they have, among those they know how to build, if their trade could fill it. */
import type {Game} from '../sim';
import type {Building} from '../types';
import {PLAN_TEMPLATES,deriveHull,planWorkSeconds,sectionDef,type PlanTemplate} from '../ships/sections';
import {sectionMethodIssue,shipsOn} from '../ships/yard';
import {hasWork} from '../navalPorts';
import {holdLoads,loadOf} from '../shipHold';
import {yearSecondsOf} from '../calendarPacing';
export type WantedShip={plan:string;name:string;loads:number;/** hold of the best hull now */from:number;draft:number;/** a slipway is still missing */slip:boolean};
export const planLoads=(p:PlanTemplate)=>holdLoads({planId:p.id});
export const planDraft=(p:PlanTemplate)=>deriveHull(p.sections).draftM;
export const planKnown=(g:Game,team:number,p:PlanTemplate)=>shipsOn(g)&&p.sections.every(id=>!sectionMethodIssue(g,team,sectionDef(id)!));
/** Loads one voyage should carry: the biggest bargain of the last year, one way. */
export function voyageDemand(g:Game,team:number){let n=0;const now=g.state.time,year=yearSecondsOf(g.state);for(const o of g.state.tradeNeeds?.offers??[])if((o.from===team)&&o.water&&now-o.createdAt<year&&o.phase!=='declined'&&o.phase!=='failed')n=Math.max(n,(o.quoted?.giveAmount??0)/loadOf(o.give.kind),(o.quoted?.getAmount??0)/loadOf(o.get.kind));return n;}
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
