/** THE BREAD RIGHT. Bread given in one bad year is a kindness; given for some years it is owed. It quiets a crowded town and draws people from outside,
 *  which makes the town larger and the bread dearer. The day it stops, those who had come to count on it stand in the street. */
import type {Game} from '../../sim';
import {takeFoodLot,foodInventory} from '../../pantry';
import {foodDemand,reserveSeconds} from '../../settlement';
import {governanceOf} from '../../governance';
import {yearSecondsOf} from '../../calendarPacing';
import {commitFoodWithdrawal,planFoodWithdrawal} from '../../tradeFood';
import {ensureWays,waysOf,type BreadRight} from '../shared/state';
import {onItsOwn,registerEraPart,tell} from '../shared/core';
export const BREAD={/** what is handed out on top of ordinary meals, as a share of them */ration:.1,/** years until it is a right, and until it is forgotten */right:2,forget:4,calm:7,anger:15,/** seconds of food below which nothing is given */least:150,startPeople:36,startFood:900,stopFood:200} as const;
/** Bread is given: by the player's or ruler's word, or under the granary dole. */
export const givesBread=(g:Game,team:number)=>waysOf(g,team)?.bread?.on===true||(governanceOf(g,team).policies as string[]).includes('granaryDole');
export function reviewBread(g:Game,team:number,years:number){
 let r:BreadRight|undefined=waysOf(g,team)?.bread;const pop=g.popNow(team),reserve=reserveSeconds(g,team);
 if(onItsOwn(g,team)&&!r?.chosen){
  if(!r?.on&&g.tribe(team).age>=3&&pop>=BREAD.startPeople&&reserve>BREAD.startFood&&pop>=g.popCap(team)*.9)r=Object.assign(ensureWays(g,team).bread??={right:0,given:0},{on:true});
  else if(r?.on&&reserve<BREAD.stopFood)r.on=false;}
 const giving=givesBread(g,team);if(!r&&!giving)return;r??=ensureWays(g,team).bread={right:0,given:0};
 if(giving&&reserve>=BREAD.least){
  const want=foodDemand(g,team)*BREAD.ration*years*yearSecondsOf(g.state),bread=Math.min(want,foodInventory(g.tribe(team)).bread);let got=0;
  if(bread>0&&takeFoodLot(g,team,'bread',bread))got=bread;const rest=want-got,lots=rest>.01?planFoodWithdrawal(g,team,rest):null;if(lots&&commitFoodWithdrawal(g,team,lots))got=want;
  r.given+=got;r.right=Math.min(1,r.right+years/BREAD.right);if(r.missed)delete r.missed;return;
 }
 if(r.right>.25&&!r.missed)tell(g,team,'No bread is handed out today. The street fills.');
 r.missed=true;r.right=Math.max(0,r.right-years/BREAD.forget);if(r.right<=0&&!r.on)delete ensureWays(g,team).bread;
}
registerEraPart({id:'bread',review:reviewBread,
 mood:(g,team)=>{const r=waysOf(g,team)?.bread;return !r?null:!r.missed?{calm:BREAD.calm,why:'Bread is given to the poor'}:r.right>.1?{calm:-Math.round(BREAD.anger*r.right),why:'The bread they counted on has stopped'}:null;},
 card:(g,b)=>{if(b.type!=='market'&&b.type!=='raisedGranary')return null;const r=waysOf(g,b.team)?.bread,on=givesBread(g,b.team);if(!r&&!on&&g.popNow(b.team)<20)return null;
  return{title:'Bread for the poor',lines:[on?r?.missed?'The store is too low to give any.':`Costs a tenth more food. ${(r?.right??0)>.6?'People take it for their right.':'People are grateful, so far.'}`:(r?.right??0)>.1?'People still ask where their bread is.':'Quiets a crowded town. Hard to stop once begun.'],
   choices:[{id:'bread:on',label:'Give bread',on},{id:'bread:off',label:'Give none',on:!on}]};},
 choose:(g,team,_b,k)=>{if(k!=='on'&&k!=='off')return null;const r=ensureWays(g,team).bread??={right:0,given:0};r.chosen=true;r.on=k==='on';
  if(!r.on){const gv=governanceOf(g,team),i=(gv.policies as string[]).indexOf('granaryDole');if(i>=0)gv.policies.splice(i,1);}return r.on?'Bread is given out at the store.':r.right>.25?'The bread stops. People will not take it quietly.':'No bread is given.';}});
