/** Ladder E (LATE1) rules shared by the age advance, placement, production, trade, ships and rivals. Pure data plus small Game helpers
 * (types only from sim). Every function returns the legacy answer when state.ladderE is absent, so default games are unchanged. */
import {knowsStockWork,noteStockWork} from '../methods/stockWork';
import type {Game} from '../sim';
import type {GameState,Cost} from '../types';
import {AGE_COST} from '../constants';
import {planFoodWithdrawal,commitFoodWithdrawal} from '../tradeFood';
import {groundHolds,drawGround} from './ground';
import {ladderHash,type LodeKindE} from './tinLode';
import {INDUSTRY_RULES as R,INDUSTRIAL_AGE_CHOICE,isLadderEBuilding} from './industry';
import {erasPlaceIssue} from '../eras/seams';
import {ageHas} from '../ageBenefits';
import {ELECTRIC_RULES,isLadderFBuilding} from './electric';
import {FUTURE,FUTURE_COST,FUTURE_SEAMS,SEAM_METRES,isFutureBuilding} from '../eras/ages';

export const LADDER_E_RULES={version:1,
 perKm2:{coal:1.0} as Record<LodeKindE,number>,
 min:{coal:2} as Record<LodeKindE,number>,
 maxPerKind:8,
 nodesPerSite:{coal:4} as Record<LodeKindE,number>,
 amount:{coal:[600,900]} as Record<LodeKindE,[number,number]>,
 /** Coal sits in upland and hill seams away from the start (a fraction of the map side). */
 startAvoid:{coal:.16} as Record<LodeKindE,number>} as const;

export const ladderEActive=(g:Pick<Game,'state'>)=>g.state.ladderE===1;
export const ladderEState=(s:Pick<GameState,'ladderE'>)=>s.ladderE===1;
/** Highest age index this world allows: 6 (Industrial) with ladder E, else 5 (Renaissance) exactly as before. */
const topAge=(g:Pick<Game,'state'>)=>g.state.ladderG===1?FUTURE.last:g.state.ladderF===1&&ladderEActive(g)?ELECTRIC_RULES.electricAge:ladderEActive(g)?R.industrialAge:5;
export const finalAge=(g:Pick<Game,'state'>)=>Math.min(topAge(g),g.state.lastAge??99);
/** Readiness row for entering `age`: AGE_COST, plus the Industrial row in ladder E worlds. null = no such age here. */
export function ageCostFor(g:Pick<Game,'state'>,age:number):Cost|null{
 if(age===R.industrialAge)return ladderEActive(g)?R.cost:null;
 if(age===ELECTRIC_RULES.electricAge)return g.state.ladderF===1&&ladderEActive(g)?ELECTRIC_RULES.cost:null;
 if(age>ELECTRIC_RULES.electricAge)return g.state.ladderG===1?FUTURE_COST[age]??null:null;
 return AGE_COST[age]??null;
}
/** Age multiplier on hit points and damage; frozen at the Renaissance value for the Industrial Age (D3 b). */
export const ageStatFor=(stat:readonly number[],age:number)=>stat[age]??R.stat;
/** Name and hint of the benefit offered for the step into age ageIndex+1 when that is the Industrial Age; undefined otherwise. */
export const industrialChoiceFor=(ageIndex:number)=>ageIndex===R.industrialAge-1?INDUSTRIAL_AGE_CHOICE:undefined;

const SALT:Record<LodeKindE,number>={coal:101},SHARE:Record<LodeKindE,number>={coal:300};
/** Seeded: does this rival society hold a coal seam? Never the player (the player finds seams on the map). */
export function holdsLodeE(g:Game,team:number,kind:LodeKindE){
 if(team===0||team===3||!ladderEActive(g))return false;
 return groundHolds(g,team,kind,()=>ladderHash(g.state.seed,team+113,SALT[kind])%1000<SHARE[kind]);
}
/** The extra step into the Industrial Age, for every society alike: a finished ironworks and a working coke and pig iron trade held in store
 * (adopted practice, not a payment: the stock is kept). null when ready or when this is not that step. */
export function industrialAdvanceIssue(g:Game,team:number,nextAge:number):string|null{
 if(nextAge!==R.industrialAge||!ladderEActive(g))return null;
 const ironworks=g.state.buildings.some(b=>b.team===team&&b.type==='ironworks'&&b.hp>0&&g.finished(b));
 if(!ironworks)return 'Complete an Ironworks before advancing';
 const it=(g.tribe(team)?.items??{}) as Record<string,number|undefined>,coke=it.coke||0,pig=it.pigIron||0;
 if(coke<R.advanceCoke||pig<R.advancePigIron)return `Show a working coke and iron trade: hold ${R.advanceCoke} coke and ${R.advancePigIron} pig iron (${Math.floor(coke)} and ${Math.floor(pig)} now). Reserves are kept.`;
 return null;
}
/** The ironworks and the rifleman exist only in ladder E worlds. */
export function ladderEBuildingIssue(g:Pick<Game,'state'>,type:string):string|null{return isLadderEBuilding(type)&&!ladderEActive(g)?'This world has no coal seams':isLadderFBuilding(type)&&g.state.ladderF!==1?'This world has no electric power':isFutureBuilding(type)&&g.state.ladderG!==1?'This world stops at the Electric Age':null;}
/** A colliery stands beside a coal seam site (worked or run dry: the shaft goes down under it). Null elsewhere or for other building types. */
export function collieryPlacementIssue(g:Pick<Game,'state'|'world'|'height'|'waterAt'|'withinWorld'>,type:string,x:number,z:number):string|null{
 const seam=FUTURE_SEAMS[type];if(seam)return(g.state.lodes??[]).some(n=>n.kind===seam&&Math.hypot(n.x-x,n.z-z)<=SEAM_METRES)?null:`Build it within ${SEAM_METRES} m of ${seam==='oil'?'an oil seep':'a uranium vein'}`;
 if(type!=='colliery')return erasPlaceIssue(g,type,x,z);
 return(g.state.lodes??[]).some(n=>n.kind==='coal'&&Math.hypot(n.x-x,n.z-z)<=R.collierySeamMetres)?null:`A colliery must stand within ${R.collierySeamMetres} m of a coal seam`;
}
export function ladderEUnitIssue(g:Pick<Game,'state'>,type:string):string|null{return(type==='rifleman'||type==='fieldGun')&&!ladderEActive(g)?'This world has no coal or rifled arms':type==='tank'&&g.state.ladderG!==1?'This world stops at the Electric Age':null;}
/** Steam packet: needs a held steam engine and coal for the voyage. null when it may sail (or this is not a steam hull). */
export function steamerShortfall(g:Game,team:number,shipId:string):string|null{
 if(shipId!=='steamer')return null;if(!ladderEActive(g))return 'This world has no steam';
 const it=(g.tribe(team)?.items??{}) as Record<string,number|undefined>;
 if((it.steamEngine||0)<R.steamerEngines)return `A steam packet needs ${R.steamerEngines} steam engine in store`;
 if((it.coal||0)<R.steamerCoal)return `A steam packet burns ${R.steamerCoal} coal a voyage`;
 return null;
}
export function spendSteamerCoal(g:Game,team:number,shipId:string){
 if(shipId!=='steamer'||!ladderEActive(g))return;const it=g.tribe(team).items as Record<string,number>;it.coal=Math.max(0,(it.coal||0)-R.steamerCoal);
}
/** Prestige rows for the Industrial works (ladder E worlds only): a finished ironworks and steam engines held. */
export function industryPrestige(g:Game,team=0):{total:number;rows:{id:string;points:number}[]}|null{
 if(!ladderEActive(g))return null;
 const rows:{id:string;points:number}[]=[];
 if(g.state.buildings.some(b=>b.team===team&&b.type==='ironworks'&&b.hp>0&&g.finished(b)))rows.push({id:'industry:ironworks',points:R.prestigeIronworks});
 const engines=Math.min(R.prestigeEngineCap,Math.floor(((g.tribe(team)?.items??{}) as Record<string,number|undefined>).steamEngine||0));
 if(engines>0)rows.push({id:`industry:steamEngines:${engines}`,points:engines*R.prestigePerEngine});
 return{total:rows.reduce((n,r)=>n+r.points,0),rows};
}

/** Rival stock work (same pattern as ladders A to D: food-fed labour, small caps, no finished workplace needed for the goods themselves):
 * coal seam holders cut coal and coke it; any rival with coke and iron smelts pig iron; at the Industrial Age they cast steam engines and bore rifles
 * from their own pig iron and steel. Non-holders get coal and coke only by trade. Coal seams refill with the steam pumps pick. */
export function tickLadderEGoods(g:Game){
 if(!ladderEActive(g))return;
 if(ageHas(g.state,R.industrialAge-1,'econ'))for(const n of g.state.lodes??[])if(n.kind==='coal'&&n.amount<n.maxAmt)n.amount=Math.min(n.maxAmt,n.amount+300*R.pumpRefillPerSecond);
 for(const t of g.state.tribes){
  if(!t.alive||t.id===0)continue;const may=(recipe:string,age:number)=>knowsStockWork(g,t.id,recipe,t.age>=age),did=(recipe:string)=>noteStockWork(g,t.id,recipe);
  if(t.age<R.cokeAge&&!may('cokeCoal',R.cokeAge)&&!may('smeltPigIron',R.cokeAge))continue;
  const it=(t.items??={}) as Record<string,number|undefined>;
  const labour=(food:number)=>{if((t.food||0)<food*40)return false;const lots=planFoodWithdrawal(g,t.id,food);return!!lots&&commitFoodWithdrawal(g,t.id,lots);};
  if(holdsLodeE(g,t.id,'coal')){
   if((it.coal||0)<16&&labour(6)){it.coal=(it.coal||0)+R.cokeCoal;drawGround(g,t.id,'coal',R.cokeCoal);}
   if((it.coke||0)<16&&(it.coal||0)>=R.cokeCoal&&may('cokeCoal',R.cokeAge)&&labour(6)){it.coal=(it.coal||0)-R.cokeCoal;it.coke=(it.coke||0)+R.cokeOut;did('cokeCoal');}
  }
  // LATE2: a rival at the Industrial Age with a seam works the deep shaft (the pump burns coal, net gain), and any rival with spare coal fires bricks
  if(may('windDeepCoal',R.industrialAge)&&holdsLodeE(g,t.id,'coal')&&(it.coal||0)>=R.deepCoalBurn&&(it.coal||0)<16&&labour(8)){it.coal=(it.coal||0)+R.deepCoalOut-R.deepCoalBurn;did('windDeepCoal');}
  if((it.brick||0)<18&&(it.coal||0)>=R.brickCoal+R.cokeCoal&&may('fireBricks',R.cokeAge)&&labour(6)){it.coal=(it.coal||0)-R.brickCoal;it.brick=(it.brick||0)+R.brickOut;did('fireBricks');}
  if((it.pigIron||0)<12&&(it.coke||0)>=R.pigCoke+(t.age>=R.industrialAge?0:R.advanceCoke)&&(t.iron||0)>=R.pigOre+8&&may('smeltPigIron',R.cokeAge)&&labour(8)){did('smeltPigIron');it.coke=(it.coke||0)-R.pigCoke;t.iron-=R.pigOre;it.pigIron=(it.pigIron||0)+R.pigOut;}
  {
   if((it.steamEngine||0)<2&&(it.pigIron||0)>=R.engineIron+R.advancePigIron&&(it.coke||0)>=R.engineCoke&&may('castSteamEngine',R.industrialAge)&&labour(10)){did('castSteamEngine');it.pigIron=(it.pigIron||0)-R.engineIron;it.coke=(it.coke||0)-R.engineCoke;it.steamEngine=(it.steamEngine||0)+R.engineOut;}
   if((it.fieldGun||0)<2&&(it.pigIron||0)>=R.fieldGunIron+R.advancePigIron&&(it.steel||0)>=R.fieldGunSteel+R.rifleSteel&&(it.coke||0)>=R.fieldGunCoke&&may('castFieldGun',R.industrialAge)&&labour(12)){did('castFieldGun');it.pigIron=(it.pigIron||0)-R.fieldGunIron;it.steel=(it.steel||0)-R.fieldGunSteel;it.coke=(it.coke||0)-R.fieldGunCoke;it.fieldGun=(it.fieldGun||0)+R.fieldGunOut;}
   if((it.rifle||0)<8&&(it.steel||0)>=R.rifleSteel&&(it.coke||0)>=R.rifleCoke&&may('boreRifles',R.industrialAge)&&labour(6)){did('boreRifles');it.steel=(it.steel||0)-R.rifleSteel;it.coke=(it.coke||0)-R.rifleCoke;it.rifle=(it.rifle||0)+R.rifleOut;}
  }
 }
}
