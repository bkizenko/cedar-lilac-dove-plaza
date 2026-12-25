/** What a hull can carry, and what a trading hull has in it now. Holds are counted in loads: one load is what one person can carry on
 * their back, so a ship that holds twelve loads saves twelve people the walk. Pure reads; the goods themselves are kept on the offer. */
import type {Game} from './sim';
import {GATHER} from './constants';
import {TRADE_GOODS,type GoodKind,type TradeOffer} from './tradeNeeds';
import {planBoatProfile} from './ships/profile';
import type {BoatClass,NewBoatClass} from './boatClasses';

export const HOLD_LOADS:Readonly<Record<BoatClass,number>>=Object.freeze({scoutCanoe:2,riverboat:5,freightPunt:12});
/** Cargo units of a hull built in sections, to loads. */
const PLAN_LOADS=.5;
export type Hull={hullClass?:NewBoatClass;planId?:string};
export function holdLoads(b:Hull){const p=planBoatProfile(b.planId);return p?Math.max(4,Math.round((p.cargo??0)*PLAN_LOADS)):HOLD_LOADS[b.hullClass??'riverboat'];}
export const loadOf=(k:GoodKind)=>TRADE_GOODS[k].cat==='resource'?GATHER[k as keyof typeof GATHER].carry:Math.max(1,TRADE_GOODS[k].perCarrier);
/** How much of one good fits in this many loads of room. */
export const holdOf=(loads:number,k:GoodKind)=>Math.max(TRADE_GOODS[k].maxLot,Math.floor(loads*loadOf(k)));
/** Most crossings one hull is asked to make for one bargain. */
export const VOYAGES_MOST=12;
const AFLOAT=['loading','outbound','returning','aborting'];
export const tradeOfHull=(g:Pick<Game,'state'>,boatId:number):TradeOffer|undefined=>g.state.tradeNeeds?.offers.find(o=>o.water?.boatId===boatId&&AFLOAT.includes(o.phase));
/** Loads of goods lying in the hold of a hull that is out trading. */
export function freightLoads(g:Pick<Game,'state'>,boatId:number){const w=tradeOfHull(g,boatId)?.water;return w?w.hold.reduce((n,l)=>n+l.amount/loadOf(l.kind),0):0;}
