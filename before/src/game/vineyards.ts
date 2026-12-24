import type {Game} from './sim';
import type {Building,Unit} from './types';
import {calendar} from './settlement';
import {carryingCapacity} from './haulage';
import {regionalSuitability} from './regionalGoods';
/** Vineyard: a field-like plot of vines, Bronze Age and up, only where the measured climate suits wine (regionalSuitability).
 * Vines take a full year to establish, then ripen once each autumn if the climate still suits; the crop waits to be picked and is lost
 * with the winter turn. Pickers carry grapes as food to the stores, where the existing pressing turns fruit into jars of wine. */
export const VINEYARD_RULES={version:1,capacityFood:14,establishYears:1,/** Olive trees take longer to bear than vines. */oliveEstablishYears:2} as const;
/** What a plot grows: vines where wine suits the climate, otherwise olive trees where oil suits; fixed when first planted. */
export type VineCrop='wine'|'oil';
export type VineState={plantedYear:number;ripenedYear:number;grapes:number;crop?:VineCrop};
type Place={x:number;z:number};
export function plotCrop(g:Game,team:number,site?:Place):VineCrop|null{return regionalSuitability(g,team,'wine',site).ok?'wine':regionalSuitability(g,team,'oliveOil',site).ok?'oil':null;}
export const vineyardReady=(g:Game,b:Building)=>b.type==='vineyard'&&b.hp>0&&g.finished(b);
export function vineyardIssue(g:Game,team:number,site?:Place):string|null{if(plotCrop(g,team,site))return null;const s=regionalSuitability(g,team,'wine',site);return `Neither vines nor olives suit this land: ${s.reason.charAt(0).toLowerCase()+s.reason.slice(1)}`;}
export function vineyardGrapes(g:Game,b:Building){return vineyardReady(g,b)?b.vine?.grapes??0:0;}
export function tickVineyards(g:Game){
 const cal=calendar(g);
 for(const b of g.state.buildings){
  if(!vineyardReady(g,b))continue;const v=b.vine??={plantedYear:cal.year,ripenedYear:-1,grapes:0};
  if(cal.phase===3&&v.grapes>0)v.grapes=0; // unpicked fruit does not keep through winter
  v.crop??=plotCrop(g,b.team,b)??'wine';
  const need=v.crop==='oil'?VINEYARD_RULES.oliveEstablishYears:VINEYARD_RULES.establishYears;
  if(cal.phase===2&&v.ripenedYear<cal.year&&cal.year>=v.plantedYear+need&&regionalSuitability(g,b.team,v.crop==='oil'?'oliveOil':'wine',b,true).ok){
   v.grapes=VINEYARD_RULES.capacityFood;v.ripenedYear=cal.year;}
 }
}
export function pickVineyard(g:Game,u:Unit,b:Building){
 const have=vineyardGrapes(g,b),room=Math.max(0,carryingCapacity(u,'food')-u.carry),take=Math.min(have,room);
 if(have<=0){u.node=null;u.order=u.carry>0?'return':'idle';u.workReason='Nothing ripe in the rows';return 0;}
 if(take<=0){u.order='return';return 0;}
 b.vine!.grapes=have-take;u.carry+=take;u.carryType='food';u.carryFood='berries';u.workReason=b.vine?.crop==='oil'?'Gathering olives — carrying the harvest home':'Picking grapes — carrying the harvest home';
 if(u.team===0)g.onSfx('rustle');
 if(b.vine!.grapes<=0||u.carry>=carryingCapacity(u,'food')){u.order='return';u.node=null;}
 return take;
}
/** Years are bounded loosely: the calendar length may change between versions, so a saved year is only checked for sanity. */
export function validVineState(v:unknown,type:string,year=1e6):boolean{
 if(v===undefined)return true;if(type!=='vineyard'||!v||typeof v!=='object'||Array.isArray(v))return false;
 const s=v as VineState;
 return Number.isSafeInteger(s.plantedYear)&&s.plantedYear>=0&&s.plantedYear<=year&&Number.isSafeInteger(s.ripenedYear)&&s.ripenedYear>=-1&&s.ripenedYear<=year&&
  (s.crop===undefined||s.crop==='wine'||s.crop==='oil')&&Number.isFinite(s.grapes)&&s.grapes>=0&&s.grapes<=VINEYARD_RULES.capacityFood&&(s.grapes===0||s.ripenedYear>=0);
}
/** A finished press building gives the existing pressing a better yield and a proper place to work. */
export function pressHouseFor(g:Game,team:number){return g.state.buildings.some(b=>b.team===team&&b.type==='press'&&b.hp>0&&g.finished(b));}
export const PRESS_BONUS_JARS=1;
