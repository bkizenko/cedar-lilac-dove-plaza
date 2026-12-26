import type {Game} from './sim';
import {calendar,foodDemand,farmHarvestEstimate,reserveSeconds} from './settlement';
import {fieldTransit,priorityHarvest} from './fieldTransit';
import {foodLimit} from './foodLimit';
import {readyNourishment,foodSpoilage} from './pantry';
import {seasonSecondsOf,yearSecondsOf} from './calendarPacing';
import {fileReport} from './realm/reports';
import {supplyAccounting} from './simulationEvents';

type Sample={at:number;ready:number;received:number;consumed:number;spoiled:number};
type Review={samples:Sample[];lastWarning:number;cause:string;next:number;line:string};
const reviews=new WeakMap<Game['state'],Review>();
export function foodDiagnosis(g:Game):string {
 if(g.state.away)return reserveSeconds(g)<240?'Food is low. Work the growing houses, build another, and see that they have current and water.':'';
 const s=g.state,r=reviews.get(s),reserve=reserveSeconds(g),limit=foodLimit(g),c=calendar(g);
 const farms=s.buildings.filter(b=>b.team===0&&b.type==='farm'&&b.hp>0&&g.finished(b));
 const annual=foodDemand(g,0,0)*yearSecondsOf(s);
 const potential=farms.reduce((n,b)=>n+farmHarvestEstimate(g,b,1,1,1),0);
 const poor=farms.filter(b=>(b.fertility??1)<.75).length;
 const dry=farms.filter(b=>b.crop?.year===c.year&&(b.crop.water??1)<.75).length;
 const unplanted=farms.filter(b=>b.crop?.year!==c.year||(b.crop.planted??0)<.5).length;
 const samples=r?.samples??[],first=samples[0],last=samples.at(-1);
 const metrics=first&&last&&last.at-first.at>=20?{received:last.received-first.received,consumed:last.consumed-first.consumed,spoiled:last.spoiled-first.spoiled,loss:first.ready-last.ready}:null;
 const flow=metrics?(' Recent: '+Math.round(metrics.received)+' gathered/received, '+Math.round(metrics.consumed)+' eaten, '+Math.round(metrics.spoiled)+' spoiled.'):'';
 if(reserve<240&&limit.kind!=='wild')return limit.text+flow;
 if(reserve<240&&farms.length){
  const row=priorityHarvest(fieldTransit(g,farms));
  if(row?.blocked)return row.blocker==='storage'?'Harvest held at a full store. Make room or build a storehouse.':'Harvest stranded. Open Food to find the carrier and clear the route to a storehouse.';
  if(row?.loading)return 'Harvest waiting on field '+row.field.id+'. Open Food and choose Deliver now.';
  if(row?.ripe&&!row.assigned)return 'Ripe field '+row.field.id+' needs farmers. Open Food and choose Harvest field.';
  if(row?.moving)return 'Harvest on the way from field '+row.field.id+'. Open Food to follow the carrier.';
 }
 if(metrics&&metrics.loss>0&&metrics.spoiled>Math.max(10,metrics.consumed*.55))return 'Spoilage is a major contributor to the falling food reserve. Add protected storage and preserve surplus.'+flow;
 if(dry&&c.phase<3)return dry+' fields are water-stressed. Irrigate them before harvest.'+flow;
 if(poor)return poor+' fields have worn-out soil. Rotate pulses or leave fields fallow; sow fresh plots.'+flow;
 if(unplanted&&c.phase>=1&&c.phase<3)return unplanted+' fields were not fully sown; expect a smaller harvest. Assign field workers early.'+flow;
 if(farms.length&&potential<annual*.85)return 'Fields can supply about '+Math.round(potential/Math.max(1,annual)*100)+'% of a year’s food. Expand crops and supplement with hunting, fishing and gathering.'+flow;
 if(metrics&&metrics.loss>0)return 'Food intake is below consumption and losses. Prioritize ready food and local production.'+flow;
 if(foodSpoilage(g)>foodDemand(g,0)*.5)return 'High spoilage: preserve food and expand protected storage.'+flow;
 if(reserve<240)return 'Ready food is low. Gather, hunt, fish and harvest nearby; prepare raw supplies.'+flow;
 return '';
}
export function tickFoodWarnings(g:Game){
 const s=g.state,now=s.time;
 let r=reviews.get(s);if(!r){r={samples:[],lastWarning:-Infinity,cause:'',next:0,line:''};reviews.set(s,r);}
 if(now<r.next)return;r.next=now+15;
 const a=supplyAccounting(g);
 r.samples.push({at:now,ready:readyNourishment(g.tribe(0),0),received:a.foodReceived,consumed:a.foodConsumed,spoiled:a.foodSpoiled});
 while(r.samples.length>9)r.samples.shift();
 const reserve=reserveSeconds(g),first=r.samples[0],last=r.samples.at(-1)!;
 const dropping=first.ready-last.ready,rate=dropping/Math.max(1,last.at-first.at);
 const atRisk=reserve<Math.max(240,seasonSecondsOf(s)*.65)||rate>0&&last.ready/rate<Math.max(120,seasonSecondsOf(s)*.5);
 r.line=foodDiagnosis(g);
 if(s.advisors?.food==='off'||!atRisk||!r.line||g.popNow(0)<3)return;
 const severity=reserve<60?'alarm':'warning';
 if(now-r.lastWarning<Math.max(120,seasonSecondsOf(s)*.25)&&!(severity==='alarm'&&r.cause!=='alarm'))return;
 r.lastWarning=now;r.cause=severity;
 const msg=(severity==='alarm'?'Food crisis: ':'Food shortage ahead: ')+r.line;
 fileReport(g,{scope:{kind:'realm'},cause:'food:outlook',severity:severity==='alarm'?'alarm':'notice',text:msg,jump:g.campOf(0),announce:false});
 g.banner(msg,6);
}
