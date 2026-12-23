/** Grand strategy, runtime: measures one society, keeps its road, learns once a game year, and leaves its orders in `state.strategy` for the
 * planners that already build, plant, trade and fight (mind/runtime fieldNeed, societyRuntime reviewSociety, difficulty rivalHousingLead).
 * Runs for every society the mind runs for. Other peoples are judged only through dated reports (societyRuntime measureNeeds). */
import type {Game} from '../sim';
import {rulerOf,rulersEnabled} from '../rulersRuntime';
import {rivalProfile,overallOf} from '../rivalCompetence';
import {measureNeeds,remember} from '../societyRuntime';
import {yearSecondsOf} from '../calendarPacing';
import {clamp01} from '../rulerCore';
import type {MindFacts} from '../mind/core';
import {ROAD_AIM,STRATEGY_RULES,chooseRoad,currentStep,learnMargin,learnRoad,peopleToPrepareFor,scoreRoads,stepsFor,yieldOf,type Leader,type StrategyFacts} from './core';
import {reviewNeighbours,pursuitSelf} from './neighbours';
import {reviewPursuit} from './pursuits';
import {ensureStrategy,type StrategyTeam} from './state';

export function leaderOf(g:Game,team:number):Leader{
 const r=rulerOf(g,team)?.ruler,p=rivalProfile(g,team);
 const own=r?clamp01((.6*r.comp.stewardship+.4*r.comp.statecraft)/100):.5;
 return{id:r?.id??'',ambitions:r?.ambitions??['dynasty','security'],ability:p?.65*overallOf(p)+.35*own:own,boldness:r?clamp01(r.traits.boldness/100):.5,patience:r?clamp01(r.traits.prudence/100):.5,cunning:clamp01(((r?.comp.diplomacy??50)+(r?.traits.paranoia??50))/200)};
}
export function strategyFacts(g:Game,team:number,f:MindFacts):StrategyFacts{
 const n=measureNeeds(g,team),prize=Math.max(0,...(n?.targets??[]).filter(t=>!t.allied).map(t=>t.wealth*t.confidence*(1-.85*t.defence)));
 return{pop:f.pop,adults:f.adults,foodSeconds:f.foodSeconds,age:f.age,armed:f.armed,halls:f.halls,subjects:f.subjects,workplaces:f.workplaces,methods:f.own.demonstratedPractices??0,trade:f.own.usefulTrade??0,works:f.own.civicWorks??0,
  partners:(n?.targets??[]).filter(t=>!t.hostile).length,prize,threat:f.threat,openLand:n?.openLand??.5,stone:g.tribe(team).stone||0};
}
const note=(t:StrategyTeam,at:number,text:string)=>{t.log.push({t:at,text});if(t.log.length>8)t.log.shift();};
/** Called with each mind review. Orders are refreshed every time; the road and the lessons change once a year. */
export function reviewStrategy(g:Game,team:number,mind:MindFacts){
 const s=ensureStrategy(g.state),key=String(team),now=g.state.time,year=yearSecondsOf(g.state),l=leaderOf(g,team),f=strategyFacts(g,team,mind);
 let t=s.teams[key];
 if(!t&&!l.id&&rulersEnabled(g))return; // no ruler yet: a people without a will sets out for nothing
 const pick=()=>scoreRoads(l,f,t?.learned??{},g.state.seed,team,Math.floor(now/year));
 if(!t){
  const road=chooseRoad(pick(),undefined).road;
  t=s.teams[key]={road,since:now,rulerId:l.id,yearAt:now,yieldAtYear:yieldOf(road,f),low:f.foodSeconds,margin:STRATEGY_RULES.leanStart,learned:{},step:'',stepTitle:'',bias:{},prepare:f.pop+1,log:[]};
  note(t,now,`set out to ${ROAD_AIM[road]}`);remember(g,team,'plan',`set out to ${ROAD_AIM[road]}`);
 }
 t.low=Math.min(t.low,f.foodSeconds);
 if(now-t.yearAt>=year||l.id!==t.rulerId){
  if(now-t.yearAt>=year*.5){
   const before=t.margin;t.margin=learnMargin(t.margin,t.low,l.ability);t.learned[t.road]=learnRoad(t.learned[t.road]??0,t.yieldAtYear,yieldOf(t.road,f),l.ability);
   if(t.margin>before)note(t,now,'after a hungry year, plants more than it needs');
  }
  const c=chooseRoad(pick(),{road:t.road,years:(now-t.since)/year,sameRuler:l.id===t.rulerId,trust:t.learned[t.road]??0});
  if(c.road!==t.road){const why=c.change==='gave up'?'it was not working':c.change==='new ruler'?'a new ruler wants something else':'a better road opened';
   t.road=c.road;t.since=now;note(t,now,`turned to ${ROAD_AIM[c.road]}: ${why}`);remember(g,team,'plan',`turned to ${ROAD_AIM[c.road]}: ${why}`);}
  t.rulerId=l.id;t.yearAt=now;t.yieldAtYear=yieldOf(t.road,f);t.low=f.foodSeconds;
 }
 reviewPursuit(g,team,l,f,t,pursuitSelf(g,team,l,f,t));
 reviewNeighbours(g,team,l,f,t);
 const step=currentStep(stepsFor(t.road,f,l),t.step);
 if(step.id!==t.step){t.step=step.id;t.stepTitle=step.title;note(t,now,step.title);}
 // a capable leader keeps the society on the step; a poor one lets the day's worries drown it
 const grip=.5+.6*l.ability;t.bias=Object.fromEntries(Object.entries(step.serves).map(([k,v])=>[k,Math.round(v!*grip)]));
 t.prepare=peopleToPrepareFor(f.pop,l,t.road);
}
