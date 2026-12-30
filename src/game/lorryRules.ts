import type {Unit} from './types';
export const LORRIES={/** first age, and the first that needs no fuel */age:7,current:10,cost:{engineSet:1,steel:3},/** loads carried on one measure of fuel */trips:16,/** times a handcart's load, and a walker's pace */load:2.5,pace:1.75} as const;
type M=Pick<Unit,'haulage'|'motor'|'type'|'militia'>;
export const motorOf=(u:M)=>u.haulage==='cart'&&u.motor!==undefined;
/** its engine goes */
export const motorRuns=(u:M)=>motorOf(u)&&u.motor!>0&&u.type==='worker'&&!u.militia;
export const sumAllowed=(u:M)=>u.type==='worker'&&!u.militia;
/** What is left of the pace of one who drives behind another, 1 when the road before him is free. */
export const roomAhead=new WeakMap<object,number>();
/** One who drives and moves: he needs the width of a lorry to himself. */
export const underWay=(u:M&{vx:number;vz:number})=>u.motor!==undefined&&motorRuns(u)&&Math.hypot(u.vx,u.vz)>.4;
export const ABREAST=2.5;
const NAMES=['Motor lorry','Truck','Electric truck','Hover carrier'] as const;
export const lorryName=(age:number)=>NAMES[Math.max(0,Math.min(3,age-7))];
