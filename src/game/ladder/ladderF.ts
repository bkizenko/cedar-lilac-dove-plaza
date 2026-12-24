/** Ladder F (ELEC1) rules shared by the age advance, placement, production, trade, methods and rivals. Every function returns the legacy answer
 * when state.ladderF is absent, so default games (and ladder E only games) are unchanged. */
import {knowsStockWork,noteStockWork} from '../methods/stockWork';
import type {Game} from '../sim';
import {planFoodWithdrawal,commitFoodWithdrawal} from '../tradeFood';
import {ELECTRIC_RULES as R,isLadderFBuilding} from './electric';
import {isLadderEBuilding} from './industry';
import {ageHas} from '../ageBenefits';

export const ladderFActive=(g:Pick<Game,'state'>)=>g.state.ladderF===1;
/** Whether a building type exists in this world (ladder E and F buildings only in their worlds). */
export const buildingInWorld=(s:{ladderD?:1;ladderE?:1;ladderF?:1;methods?:unknown},type:string)=>type==='tabletHouse'?s.methods!==undefined:type==='pumpHouse'?s.methods!==undefined&&s.ladderE===1:type==='inkhouse'?s.ladderD===1:isLadderFBuilding(type)?s.ladderF===1:isLadderEBuilding(type)?s.ladderE===1:true;
export function ladderFBuildingIssue(g:Pick<Game,'state'>,type:string):string|null{return isLadderFBuilding(type)&&!ladderFActive(g)?'This world has no electric power':null;}
/** The econ pick of the Electric step (efficient dynamos) is held by the player (rivals take no picks). */
export const efficientDynamos=(g:Pick<Game,'state'>,team:number)=>team===0&&g.state.ladderF===1&&ageHas(g.state,R.electricAge-1,'econ');
const held=(g:Game,team:number,k:string)=>((g.tribe(team)?.items??{}) as Record<string,number|undefined>)[k]||0;
const standing=(g:Game,team:number,type:string)=>g.state.buildings.filter(b=>b.team===team&&b.type===type&&b.hp>0&&g.finished(b));
/** The extra step into the Electric Age, for every society alike: a finished power station and a working wire and dynamo trade held in store
 * (adopted practice, not a payment: the stock is kept). null when ready or when this is not that step. */
export function electricAdvanceIssue(g:Game,team:number,nextAge:number):string|null{
 if(nextAge!==R.electricAge||!ladderFActive(g))return null;
 if(!standing(g,team,'powerStation').length)return 'Complete a Power station before advancing';
 const wire=held(g,team,'copperWire'),dyn=held(g,team,'dynamo');
 if(wire<R.advanceWire||dyn<R.advanceDynamo)return `Show working current: hold ${R.advanceWire} copper wire and ${R.advanceDynamo} dynamo (${Math.floor(wire)} and ${Math.floor(dyn)} now). Reserves are kept.`;
 return null;
}
/** Prestige rows (ladder F worlds only): a finished power station, and arc lamps held (burning posts). */
export function electricPrestige(g:Game,team=0):{total:number;rows:{id:string;points:number}[]}|null{
 if(!ladderFActive(g))return null;
 const rows:{id:string;points:number}[]=[];
 if(standing(g,team,'powerStation').length)rows.push({id:'electric:powerStation',points:R.prestigeStation});
 const lamps=Math.min(R.prestigeLampCap,Math.floor(held(g,team,'arcLamp')));
 if(lamps>0)rows.push({id:`electric:arcLamps:${lamps}`,points:lamps*R.prestigePerLamp});
 return{total:rows.reduce((n,r)=>n+r.points,0),rows};
}
/** Rival stock work (same pattern as ladder E: food-fed labour, small caps, nothing minted): a rival in the Industrial Age with copper in store draws
 * wire, one with wire, pig iron and steel winds a dynamo, and an electric rival mounts lamps and winds telegraph sets from its own wire and steel. */
export function tickLadderFGoods(g:Game){
 if(!ladderFActive(g))return;
 for(const t of g.state.tribes){
  if(!t.alive||t.id===0||t.id===3)continue;const may=(recipe:string,age:number)=>knowsStockWork(g,t.id,recipe,t.age>=age),did=(recipe:string)=>noteStockWork(g,t.id,recipe);
  const it=(t.items??={}) as Record<string,number|undefined>;
  const labour=(food:number)=>{if((t.food||0)<food*40)return false;const lots=planFoodWithdrawal(g,t.id,food);return!!lots&&commitFoodWithdrawal(g,t.id,lots);};
  if((it.copperWire||0)<24&&(t.copper||0)>=R.wireCopper+4&&may('drawCopperWire',R.powerAge)&&labour(6)){did('drawCopperWire');t.copper-=R.wireCopper;it.copperWire=(it.copperWire||0)+R.wireOut;}
  if((it.dynamo||0)<2&&(it.copperWire||0)>=R.dynamoWire+R.advanceWire&&(it.pigIron||0)>=R.dynamoPigIron&&(it.steel||0)>=R.dynamoSteel&&may('castDynamo',R.powerAge)&&labour(10)){did('castDynamo');it.copperWire=(it.copperWire||0)-R.dynamoWire;it.pigIron=(it.pigIron||0)-R.dynamoPigIron;it.steel=(it.steel||0)-R.dynamoSteel;it.dynamo=(it.dynamo||0)+R.dynamoOut;}
  {
   if((it.arcLamp||0)<4&&(it.copperWire||0)>=R.lampWire+R.advanceWire&&(it.charcoal||0)>=R.lampCharcoal&&(it.steel||0)>=R.lampSteel&&may('makeArcLamp',R.electricAge)&&labour(6)){did('makeArcLamp');it.copperWire=(it.copperWire||0)-R.lampWire;it.charcoal=(it.charcoal||0)-R.lampCharcoal;it.steel=(it.steel||0)-R.lampSteel;it.arcLamp=(it.arcLamp||0)+R.lampOut;}
   if((it.telegraphSet||0)<2&&(it.copperWire||0)>=R.telegraphWire+R.advanceWire&&(it.steel||0)>=R.telegraphSteel&&may('makeTelegraphSet',R.electricAge)&&labour(8)){did('makeTelegraphSet');it.copperWire=(it.copperWire||0)-R.telegraphWire;it.steel=(it.steel||0)-R.telegraphSteel;it.telegraphSet=(it.telegraphSet||0)+R.telegraphOut;}
  }
 }
}
