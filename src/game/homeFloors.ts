import type {Building} from './types';
import {TALL} from './tallBuildings';
import {HOUSING_RULES} from './housingRules';
export const houseWallLimits={timberFrame:3,dressedStone:6} as const;
export function receiptFloors(b:Pick<Building,'fabric'>){
 return 1+(b.fabric?.upgrades.filter(u=>u.mode==='rebuild'&&u.targetEra>=1).length??0);
}
/** Older saves can record the same floor through both construction routes. */
export function homeStoreys(b:Pick<Building,'type'|'fabric'|'storeys'>){
 return b.type==='house'?Math.min(TALL.towerFloors,Math.max(b.storeys??1,receiptFloors(b))):1;
}
/** Paid rebuilds of any building: each puts the walls on stone and renews the frame. */
export const rebuiltTimes=(b:Pick<Building,'fabric'>)=>b.fabric?.upgrades.filter(u=>u.mode==='rebuild').length??0;
/** Loft floors of a store hold less than the ground floor: joists bear less and the ladder needs room. */
export const LOFT_SHARE=.75;
/** Storehouse room for its floors, in ground floors (1 for a plain store, 2.5 for one of three floors). */
export const storeFloorFactor=(b:{storeys?:number})=>1+LOFT_SHARE*(Math.max(1,Math.min(6,b.storeys??1))-1);
/** Warmth a home adds over bare shelter (degrees): close walls on a stone footing (a timber home, or a hut rebuilt), rooms stacked over one hearth, thick stone. */
export function housingShelterBonus(b:Pick<Building,'type'|'fabric'|'storeys'|'faced'|'hp'|'build'>|undefined){
 if(!b||b.hp<=0||b.build<1||b.type!=='house'&&b.type!=='hut')return 0;
 return (b.type==='house'||rebuiltTimes(b)>0?HOUSING_RULES.shelterWarmthCelsius:0)+.5*Math.min(2,homeStoreys(b)-1)+(b.faced?.5:0);
}
