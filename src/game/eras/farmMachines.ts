/** FARM MACHINES. Few hands feed many only when machines do the work: nobody gets this by reaching an age. Each field wants a machine that is really there, and what drives it.
 *   Reaper: two beasts pull it, and then the wagon home. Tractor with a thresher: motor fuel, and the grain comes off the field clean. Robots drive the tractors when there are robots to spare.
 *  How much: the share of Americans who lived on farms was 39% in 1900, 17% in 1945, 5% in 1970 and 1% about 2000 (USDA Economic Research Service, Milestones in U.S. Farming and Farm Policy, 2005).
 *  So one farmer's work fed about 2.6, 6, 20 and 100 people: 2.3, 8 and 39 times the first. Better seed and fertiliser are part of that; they are counted elsewhere, so these are the upper ends.
 *  What it breaks: without fuel or parts the fields go back to hands that have long since left for other work. The same for every people. Amounts are game units. */
import type {Game} from '../sim';
import type {Building} from '../types';
import {registerCropYearHook,registerRecipeIssue} from '../extensions';
import {plotArea,fieldCrewSlots} from '../plots';
import {hash32} from '../rulerCore';
import {stock,itemsOf} from './future';
import {beasts} from './medieval/fields';
export type FarmMachine={kind:'reaper'|'tractor'|'robot';/** how many times faster than by hand */rate:number;/** hands on one field */crew:number;/** loads brought home in one trip */load:number;/** the grain is threshed as it is cut */threshes?:true};
export const FARM_MACHINES:Readonly<Record<FarmMachine['kind'],FarmMachine>>={reaper:{kind:'reaper',rate:2.5,crew:2,load:9},tractor:{kind:'tractor',rate:8,crew:1,load:12,threshes:true},robot:{kind:'robot',rate:39,crew:1,load:16,threshes:true}};
export const MACHINE_RULES={/** fields one machine can serve in a year */reaperFields:4,tractorFields:8,robotFields:4,/** beasts to a reaper */beasts:2,/** motor fuel a field takes in a year */fuel:.5,/** field-years a machine lasts, on average */life:40} as const;
const R=MACHINE_RULES,memo=new WeakMap<object,Map<number,{at:number;m:Map<number,FarmMachine>}>>();
const fields=(g:Game,team:number)=>g.state.buildings.filter(b=>b.team===team&&b.type==='farm'&&b.hp>0&&g.finished(b));
/** Which fields have a machine now: the biggest first. */
export function machinesAt(g:Game,team:number):ReadonlyMap<number,FarmMachine>{
 let all=memo.get(g.state);if(!all)memo.set(g.state,all=new Map());const hit=all.get(team);if(hit&&g.state.time>=hit.at&&g.state.time-hit.at<5)return hit.m;
 const m=new Map<number,FarmMachine>(),reapers=Math.floor(stock(g,team,'reaper')),tractors=Math.floor(stock(g,team,'tractor'));
 if(reapers||tractors){const byTractor=Math.min(tractors*R.tractorFields,Math.floor(stock(g,team,'motorFuel')/R.fuel)),byRobot=Math.min(byTractor,Math.floor(stock(g,team,'robot'))*R.robotFields),byReaper=reapers?Math.min(reapers,Math.floor(beasts(g,team)/R.beasts))*R.reaperFields:0;
  fields(g,team).sort((a,b)=>plotArea(b)-plotArea(a)||a.id-b.id).forEach((b,i)=>{if(i<byRobot)m.set(b.id,FARM_MACHINES.robot);else if(i<byTractor)m.set(b.id,FARM_MACHINES.tractor);else if(i<byTractor+byReaper)m.set(b.id,FARM_MACHINES.reaper);});}
 all.set(team,{at:g.state.time,m});return m;
}
export const machineOn=(g:Game,b:Pick<Building,'id'|'team'>):FarmMachine|undefined=>machinesAt(g,b.team).get(b.id);
/** Hands a field has room for: a machine wants its driver, not a row of people. */
export const handsOn=(g:Game,b:Pick<Building,'id'|'team'|'type'|'w'|'d'>):number=>{const n=fieldCrewSlots(b),m=b.type==='farm'?machineOn(g,b as Building):undefined;return m?Math.min(n,m.crew):n;};
/** Machines that would still find work. */
export function machinesWanted(g:Game,team:number,kind:'reaper'|'tractor'):number{
 const n=fields(g,team).length,have=Math.floor(stock(g,team,kind));if(n<2)return 0;
 return kind==='tractor'?Math.max(0,Math.ceil(n/R.tractorFields)-have):Math.max(0,Math.min(Math.ceil(Math.max(0,n-Math.floor(stock(g,team,'tractor'))*R.tractorFields)/R.reaperFields),Math.floor(beasts(g,team)/R.beasts))-have);
}
registerRecipeIssue('buildReaper',(g,team)=>(g.tribe(team??0)?.age??0)>=6?null:'Comes with the Industrial Age');
/** Each year a field takes its fuel, and now and then a machine is worn out. */
registerCropYearHook('farm:machines',(g,b,prev)=>{
 if(prev.planted<=0)return;const m=machineOn(g,b);if(!m)return;const it=itemsOf(g,b.team),what=m.kind==='reaper'?'reaper':'tractor';
 if(m.kind!=='reaper')it.motorFuel=Math.max(0,(it.motorFuel??0)-R.fuel);
 if(hash32(g.state.seed,'farm-machine',b.id,Math.floor(g.state.time))%R.life===0){it[what]=Math.max(0,(it[what]??0)-1);if(b.team===0)g.banner(`A ${what} is worn out`,4);}
 memo.delete(g.state);
});
