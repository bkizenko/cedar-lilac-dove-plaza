/** What one try takes from the stores, and where it is made. */
import type {MethodDef} from './schema';
import type {ItemStock} from '../production';
import {PRODUCTION_RECIPES} from '../production';
export type TrialCost={wood:number;stone:number;copper:number;items:ItemStock;seconds:number;site?:string};
export function trialCost(d:MethodDef):TrialCost|undefined{
 const t=d.trial;
 if('recipe' in t){const r=PRODUCTION_RECIPES[t.recipe];if(!r)return undefined;return{wood:r.wood||0,stone:r.stone||0,copper:r.copper||0,items:{...r.inputs},seconds:r.workSeconds,site:r.workplace};}
 if('prototype' in t){const p=t.prototype;return{wood:p.wood||0,stone:p.stone||0,copper:p.copper||0,items:{...(p.items||{})},seconds:p.seconds,site:p.site};}
 return undefined; // hull trials belong to the ships package (P5)
}
