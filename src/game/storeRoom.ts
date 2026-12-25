/** How much food each kind of building keeps safe (food units in a Classic year; multiply by yearScaleOf). One table for every society, read by the storage cap,
 *  spoilage, the planners and the cards, so they can never disagree.
 *  Design values, checked against history: a year's grain for one person is about 250-300 kg, a third of a cubic metre. A 6.6 x 6 m granary filled two metres deep
 *  therefore feeds a hundred people or more; here one storehouse (600) keeps roughly ten people for a whole year, so a hamlet needs one and a town a few big ones.
 *  Families also keep their own jars, chests and a pit by the house, which is where most food in a village really lay. */
import type {Building} from './types';
import {plotArea} from './plots';
import {AGE_RULES} from './ages/table';
import {addedFloors} from './tallBuildings';
import {rebuiltTimes,storeFloorFactor} from './homeFloors';
export const FOOD_ROOM={/** pits and baskets of the camp itself */camp:140,townhall:120,/** jars, chests and the family's own pit */home:90,/** one storehouse plot; larger stores hold in proportion */warehouse:600,/** the store on a harbour quay */quay:300} as const;
export const homeKeepsFood=(type:string)=>type==='hut'||type==='house';
/** Floor area of a storehouse in plots, lofts included: the one number food, logs, stone and goods room all follow. */
export const storeArea=(b:Pick<Building,'type'|'w'|'d'>&{storeys?:number})=>plotArea(b)*storeFloorFactor(b);
/** A town hall rebuilt in better materials gains cellars and lofts: half its room again each time. */
export const hallRoom=(b:Pick<Building,'fabric'>)=>1+.5*rebuiltTimes(b);
/** Food room under a storehouse roof, by floor area. */
export const storeFoodRoom=(b:Pick<Building,'type'|'w'|'d'>&{storeys?:number})=>Math.floor(FOOD_ROOM.warehouse*storeArea(b));
const wings=(b:{fabric?:Building['fabric']})=>b.fabric?.upgrades.filter(u=>u.mode==='extend').length??0;
/** Food room of any one finished building (0 for those that keep none). */
export const buildingFoodRoom=(b:Pick<Building,'type'|'w'|'d'>&{storeys?:number;fabric?:Building['fabric']})=>b.type==='warehouse'?storeFoodRoom(b):b.type==='townhall'?Math.floor(FOOD_ROOM.townhall*hallRoom(b)*(1+.5*addedFloors(b))):homeKeepsFood(b.type)?FOOD_ROOM.home:b.type==='raisedGranary'?Math.floor(AGE_RULES.granaryRoom*storeFloorFactor(b)*(1+.5*wings(b))):b.type==='titheBarn'?Math.floor(AGE_RULES.barnRoom*storeFloorFactor(b)*(1+.5*wings(b))):0;
