/** The ages after Electric: Atomic (8), Information (9) and Solar (10). One flag, state.ladderG, opens them; a world without it stops at Electric exactly as before.
 *  Leaf file: rows and numbers only, so the ladder, the menus, saves and constants can all read it. How the ages work is in the four folders beside it. */
import {ELECTRIC_ERA_BUILDINGS,ELECTRIC_ERA_RECIPE_SPECS,ELECTRIC_ERA_KW} from './electric/table';
import {ATOMIC_BUILDINGS,ATOMIC_RECIPE_SPECS,ATOMIC_KW} from './atomic/table';
import {INFORMATION_BUILDINGS,INFORMATION_RECIPE_SPECS,INFORMATION_KW} from './information/table';
import {SOLAR_BUILDINGS,SOLAR_RECIPE_SPECS,SOLAR_KW} from './solar/table';
export const FUTURE={atomic:8,information:9,solar:10,last:10} as const;
/** Only for worlds without discovery by practice: what a people shows in its stores before it is counted into the age. Kept, never paid. */
export const FUTURE_COST:Record<number,{food:number;wood:number;stone:number;copper:number;iron:number;pop:number}>={
 8:{food:1250,wood:480,stone:400,copper:140,iron:120,pop:240},9:{food:1400,wood:500,stone:440,copper:170,iron:150,pop:270},10:{food:1550,wood:520,stone:480,copper:200,iron:180,pop:300}};
/** The course a people may set on entering each age. The effects are read where they work: grid.ts, flights.ts, rockets.ts, information/index.ts, colony.ts. */
export const FUTURE_CHOICES=[
 {econ:{name:'Power for all',hint:'Reactors give 25% more current'},army:{name:'Second line',hint:'Half of your rockets survive a first blow; soldiers are stronger'}},
 {econ:{name:'Careful makers',hint:'A third fewer chips are spoiled'},army:{name:'Signals',hint:'Lies about you fade faster; soldiers are stronger'}},
 {econ:{name:'Settlers first',hint:'A colony ship carries four more people'},army:{name:'Watch on the sky',hint:'More planes and rockets are stopped; soldiers are stronger'}},
] as const;
export const FUTURE_BUILDINGS={...ELECTRIC_ERA_BUILDINGS,...ATOMIC_BUILDINGS,...INFORMATION_BUILDINGS,...SOLAR_BUILDINGS} as const;
export type FutureBld=keyof typeof FUTURE_BUILDINGS;
export const FUTURE_RECIPES={...ELECTRIC_ERA_RECIPE_SPECS,...ATOMIC_RECIPE_SPECS,...INFORMATION_RECIPE_SPECS,...SOLAR_RECIPE_SPECS} as const;
export type FutureRecipe=keyof typeof FUTURE_RECIPES;
export const isFutureBuilding=(t:string):t is FutureBld=>Object.hasOwn(FUTURE_BUILDINGS,t);
export const isFutureRecipe=(r:string):r is FutureRecipe=>Object.hasOwn(FUTURE_RECIPES,r);
/** Current drawn by every building of these ages (kW, the unit of ladder/power.ts). */
export const FUTURE_KW:Readonly<Record<string,number>>={...ELECTRIC_ERA_KW,...ATOMIC_KW,...INFORMATION_KW,...SOLAR_KW};
/** Buildings that stand on something in the ground, and how near. */
export const FUTURE_SEAMS:Readonly<Record<string,'oil'|'uranium'>>={oilWell:'oil',uraniumMine:'uranium'};
export const SEAM_METRES=34;
/** Oil in few hands: rare fields, each rich. Uranium rarer still. Kept clear of the player's door like coal. */
export const FUTURE_GROUND={perKm2:{oil:.7,uranium:.5},min:{oil:2,uranium:1},max:6,nodes:{oil:3,uranium:3},amount:{oil:[260,420],uranium:[140,220]} as Record<'oil'|'uranium',[number,number]>,avoid:.14} as const;
export const futureOn=(s:{ladderG?:1})=>s.ladderG===1;
