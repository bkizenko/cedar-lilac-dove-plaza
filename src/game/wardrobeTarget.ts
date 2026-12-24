import type {Game} from './sim';
import type {Garment} from './textiles';
import {clothedPeople,WARM_KINDS,WEAR_BELOW} from './clothingDemand';

export const usableSet=(garment:Garment|undefined,light:boolean)=>!!garment&&garment.condition>WEAR_BELOW&&(garment.item==='lightClothes')===light;
/** One warm and one light option per resident. Never count duplicate outfits on
 * one person toward another's need. A paid or packed batch is not usable stock. */
export function wardrobeTarget(g:Game,team=0){
 const people=clothedPeople(g,team),total=people.length,items=g.tribe(team).items;
 const count=(light:boolean)=>people.filter(u=>usableSet(u.garment,light)||usableSet(u.spareGarment,light)||usableSet(u.garmentRepair?.garment,light)).length;
 const warm=count(false),light=count(true),readyWarm=WARM_KINDS.reduce((n,k)=>n+Math.floor(items?.[k]??0),0),readyLight=Math.floor(items?.lightClothes??0);
 return {total,warm,light,readyWarm,readyLight,missingWarm:Math.max(0,total-warm-readyWarm),missingLight:Math.max(0,total-light-readyLight)};
}
