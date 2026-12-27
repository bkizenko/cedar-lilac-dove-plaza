/**
 * Incentives (DESIGN 2.6): pure functions of live state, each 0..1. Multiplier = 1 + sum(weight x value), capped at 3.
 * They change how fast insight grows and how likely a trial is; they never grant anything on their own.
 */
import {CROP_ITEMS} from '../eras/society/crops';
import type {Game} from '../sim';
import type {MethodDef,IncentiveId} from './schema';
import {stageWorks} from './state';
import {contactsOf} from './minds';
import {tradeNeed,type GoodKind} from '../tradeNeeds';
import {PRODUCTION_RECIPES} from '../production';

export const INCENTIVE_WEIGHTS:Record<IncentiveId,number>={scarcity:.6,loss:.5,rivalry:.4,market:.3,patronage:.8,problem:.5,slack:.3};
export const INCENTIVE_CAP=3;
const clamp01=(v:number)=>v<0?0:v>1?1:v;
const TRADE_GOODS=new Set<string>([...CROP_ITEMS,'mercury','cotton','guano','spears','bows','blades','paddedArmor','cordage','basket','pottery','cloth','leather','skinClothes','hideCoat','woolCloth','woolCoat','coins','oliveOil','wine','tinOre','tin','bronze','saltLoaf','lead','silver','gold','pitch','heavyRope','sailcloth','saltpetre','sulphur','blueCloth','purpleCloth','marbleSlab','broadcloth','glassPane','ink','coal','coke','pigIron','copperWire','dynamo','arcLamp','telegraphSet','flint','crudeOil','motorFuel','fertiliser','shell','uraniumOre','fuelRod','microchip','solarPanel','battery','food','wood','stone','copper','iron']);

function stock(g:Game,team:number,k:string){const t=g.tribe(team) as unknown as Record<string,unknown>&{items?:Record<string,number>};if(!t)return 0;const v=t.items?.[k]??t[k];return typeof v==='number'&&Number.isFinite(v)?v:0;}
/** Shortage of the goods listed in def.scarce: 1 when none in store, 0 at 20 or more of each. */
function scarcity(g:Game,team:number,d:MethodDef){const s=d.scarce;if(!s?.length)return 0;let sum=0;for(const k of s)sum+=1-clamp01(stock(g,team,k)/20);return sum/s.length;}
/** Recent damage read from live state: fort/build/arms = share of this society's buildings below 60% hit points. */
/** Forces layer (F3): a structural collapse is a loss event for its family (the ruin's saved stress record, tagged build or fort)
 *  for this long after it fell. Absent without the layer, so other games read exactly as before. */
export const STRUCTURE_LOSS_SECONDS=2400;
function loss(g:Game,team:number,d:MethodDef){
 if(d.family!=='fort'&&d.family!=='build'&&d.family!=='arms')return 0;
 let n=0,hurt=0,fallen=0;for(const b of g.state.buildings){if(b.team!==team)continue;
  if(b.hp>0&&g.finished(b)){n++;if(b.hp<.6*b.maxHp)hurt++;}
  else if(b.stress?.state==='collapsed'&&b.stress.tag===d.family&&g.state.time-b.stress.since<=STRUCTURE_LOSS_SECONDS)fallen++;}
 return n?clamp01(3*(hurt+fallen)/n):fallen?1:0;
}
/** A people we know already works it. */
function rivalry(g:Game,team:number,d:MethodDef){
 const teams=g.state.methods?.teams;if(!teams)return 0;let v=0;
 for(const c of contactsOf(g,team)){const m=teams[String(c.team)]?.[d.id];if(m&&stageWorks(m.stage))v+=.5;}
 return clamp01(v);
}
/** Unmet demand among other societies for what the method's trial recipe makes. */
function market(g:Game,team:number,d:MethodDef){
 if(!('recipe' in d.trial))return 0;const outs=Object.keys(PRODUCTION_RECIPES[d.trial.recipe]?.outputs??{}).filter(k=>TRADE_GOODS.has(k));if(!outs.length)return 0;
 let need=0;for(const t of g.state.tribes){if(t.id===team||!t.alive)continue;for(const k of outs){try{need+=tradeNeed(g,t.id,k as GoodKind);}catch{/* goods unknown to the trade table count as no demand */}}}
 return clamp01(need/20);
}
function patronage(g:Game,team:number,d:MethodDef){
 const b=g.state.methods?.bounties??[];return b.some(x=>x.team===team&&('methodId' in x.target?x.target.methodId===d.id:x.target.family===d.family)&&(x.expiresAt===undefined||x.expiresAt>g.state.time))?1:0;
}
/** Player problem board (team 0 only): rank 1 = 1, rank 2 = 0.66, rank 3 = 0.33. A problem matches a method id or family. */
function problem(g:Game,team:number,d:MethodDef){
 if(team!==0)return 0;const p=g.state.methods?.problems??[];const i=p.findIndex(x=>x===d.id||x===d.family);return i<0?0:1-i/3;
}
/** Food above a one-season reserve for the population frees hands. */
function slack(g:Game,team:number){
 const t=g.tribe(team);if(!t)return 0;const pop=g.state.units.filter(u=>u.team===team&&u.hp>0).length||1;return clamp01((t.food-pop*20)/(pop*40));
}
const READERS:Record<IncentiveId,(g:Game,team:number,d:MethodDef)=>number>={scarcity,loss,rivalry,market,patronage,problem,slack:(g,t)=>slack(g,t)};
export function incentiveValues(g:Game,team:number,d:MethodDef):Partial<Record<IncentiveId,number>>{
 const out:Partial<Record<IncentiveId,number>>={};for(const id of d.incentives){const v=clamp01(READERS[id](g,team,d));if(v>0)out[id]=v;}return out;
}
export function incentiveMultiplier(g:Game,team:number,d:MethodDef){
 let m=1;for(const[id,v]of Object.entries(incentiveValues(g,team,d)))m+=INCENTIVE_WEIGHTS[id as IncentiveId]*(v||0);return Math.min(INCENTIVE_CAP,m);
}
