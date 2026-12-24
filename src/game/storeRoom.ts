/** How much food each kind of building keeps safe (food units in a Classic year; multiply by yearScaleOf). One table for every society, read by the storage cap,
 *  spoilage, the planners and the cards, so they can never disagree.
 *  Design values, checked against history: a year's grain for one person is about 250-300 kg, a third of a cubic metre. A 6.6 x 6 m granary filled two metres deep
 *  therefore feeds a hundred people or more; here one storehouse (600) keeps roughly ten people for a whole year, so a hamlet needs one and a town a few big ones.
 *  Families also keep their own jars, chests and a pit by the house, which is where most food in a village really lay. */
import type {Building} from './types';
import {plotArea} from './plots';
export const FOOD_ROOM={/** pits and baskets of the camp itself */camp:140,townhall:120,/** jars, chests and the family's own pit */home:90,/** one storehouse plot; larger stores hold in proportion */warehouse:600} as const;
export const homeKeepsFood=(type:string)=>type==='hut'||type==='house';
/** Food room under a storehouse roof, by floor area. */
export const storeFoodRoom=(b:Pick<Building,'type'|'w'|'d'>)=>Math.floor(FOOD_ROOM.warehouse*plotArea(b));
/** Food room of any one finished building (0 for those that keep none). */
export const buildingFoodRoom=(b:Pick<Building,'type'|'w'|'d'>)=>b.type==='warehouse'?storeFoodRoom(b):b.type==='townhall'?FOOD_ROOM.townhall:homeKeepsFood(b.type)?FOOD_ROOM.home:0;
