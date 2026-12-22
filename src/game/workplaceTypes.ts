import type {BldType} from './types';

/** New clothing shelters use the tailor blueprint. A legacy fibre shelter
 * keeps its building ID, geometry, costs, paid projects and saved recipe IDs.
 * Either building can staff both crafts, using the site's one shared queue. */
export const isClothingShelter=(type:string|undefined)=>type==='tailor'||type==='fibreWorkshop';
export const matchesWorkplace=(actual:string,required:string)=>
 actual===required||isClothingShelter(actual)&&isClothingShelter(required);
export const workplaceBlueprint=(type:BldType):BldType=>isClothingShelter(type)?'tailor':type;
