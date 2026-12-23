import type {Building} from './types';
export const houseWallLimits={timberFrame:3,dressedStone:6} as const;
export function receiptFloors(b:Pick<Building,'fabric'>){
 return 1+(b.fabric?.upgrades.filter(u=>u.mode==='rebuild'&&u.targetEra>=1).length??0);
}
/** Older saves can record the same floor through both construction routes. */
export function homeStoreys(b:Pick<Building,'type'|'fabric'|'storeys'>){
 return b.type==='house'?Math.min(6,Math.max(b.storeys??1,receiptFloors(b))):1;
}
