/** One heap, two uses: the fields' next harvest, or saltpetre for powder (docs/eras/renaissance.md).
 *  The heap is the real one of farmDepth.ts, filled by penned animals. What powder takes is not there to spread in spring. */
import type {Game} from '../../sim';
import {bankOf} from '../../farmDepth';
import {registerProductionPracticeHook,registerRecipeIssue} from '../../extensions';
import {registerPeace} from '../seams';
import {modernOf,modernTeam} from '../modern';
import {setTerm,termOn} from '../state';
import {buildingHousingPlaces} from '../../buildingFabric';
import {yearSecondsOf} from '../../calendarPacing';
export const DUNG={bed:6,/** a bed in a pen */pen:2.5,guano:14,floorsCalm:6,grudge:.5} as const;
/** Dung in the heap; null where this world does not keep account of it. */
export const heapOf=(g:Game,team:number):number|null=>g.state.farmDepth?(b=>(b?.manure??0)+(b?.compost??0))(bankOf(g.state.farmDepth,team)):null;
export function takeDung(g:Game,team:number,n:number){const b=g.state.farmDepth&&bankOf(g.state.farmDepth,team);if(!b)return;const m=Math.min(b.manure,n);b.manure-=m;b.compost=Math.max(0,b.compost-(n-m));}
/** Will the heap bear a bed? */
export const dungFor=(g:Game,team:number,n:number)=>{const h=heapOf(g,team);return h===null||h>=n;};
const homes=(g:Game,team:number)=>g.state.buildings.filter(b=>b.team===team&&b.hp>0&&b.type!=='townhall'&&g.finished(b)&&buildingHousingPlaces(b)>0).length;
/** Homes whose floors have not been dug for years. */
export const freshFloors=(g:Game,team:number)=>Math.max(0,homes(g,team)-Math.ceil(modernOf(g.state,team).dug));
const under=(g:Game,team:number,recipe:string)=>(g.state.production?.projects??[]).filter(p=>p.team===team&&p.recipe===recipe&&p.phase!=='complete'&&p.phase!=='lost').length;
registerRecipeIssue('workNitreBeds',(g,team)=>{const h=heapOf(g,team);
 if(h===null)return(g.state.livestock??[]).filter(a=>a.team===team&&a.hp>0).length>=2?null:'Needs animals for their dung';
 return h>=DUNG.bed*(1+under(g,team,'workNitreBeds'))?null:`The dung heap is too small: ${Math.floor(h)} of ${DUNG.bed}. The fields and your herds decide how much there is`;});
registerRecipeIssue('digFloors',(g,team)=>freshFloors(g,team)>under(g,team,'digFloors')?null:'Every floor here was dug lately. The earth needs years to grow saltpetre again');
registerRecipeIssue('spreadGuano',g=>g.state.farmDepth?null:'The fields here take no dung');
registerProductionPracticeHook('modern:dung',(g,ev)=>{
 if(!ev.success&&ev.recipe!=='spreadGuano')return;const t=ev.team;
 if(ev.recipe==='workNitreBeds')takeDung(g,t,DUNG.bed);
 else if(ev.recipe==='leachNitreBed')takeDung(g,t,DUNG.pen);
 else if(ev.recipe==='digFloors'){modernTeam(g.state,t).dug++;setTerm(g.state,'floors:'+t,yearSecondsOf(g.state)*DUNG.grudge);}
 else if(ev.recipe==='spreadGuano'){const b=g.state.farmDepth&&bankOf(g.state.farmDepth,t,true);if(b)b.manure=Math.min(240,b.manure+DUNG.guano);}
});
registerPeace('modern:floors',(g,team)=>termOn(g.state,'floors:'+team)?[{calm:-DUNG.floorsCalm,why:'Saltpetre men dig up people\'s floors'}]:[]);
