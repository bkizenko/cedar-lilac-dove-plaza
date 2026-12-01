/** Language distance (design 3.2 "Distance"). Symmetric, cheap, explainable. */
import type {LangGenome} from './schema';
import {LANG_SLOTS,MAP_STOCKS} from './schema';

type G=Pick<LangGenome,'stock'|'feats'>;
export const OUTLAND_FLOOR=0.8;
export function differingSlots(a:G,b:G){let n=0;for(let i=0;i<LANG_SLOTS;i++)if(a.feats[i]!==b.feats[i])n++;return n;}
const outland=(g:G)=>g.stock>=MAP_STOCKS;
/** 0.35*(different stock)+0.65*differingSlots/16. A pair of different stocks where either is an outland stock is at least .8 (people from beyond the map). */
export function distance(a:G,b:G){
 const diff=a.stock!==b.stock,d=Math.min(1,Math.max(0,(diff?0.35:0)+0.65*differingSlots(a,b)/LANG_SLOTS));
 return diff&&(outland(a)||outland(b))?Math.max(d,OUTLAND_FLOOR+(1-OUTLAND_FLOOR)*differingSlots(a,b)/LANG_SLOTS):d;
}
/** "different sound stock; 9 of 16 habits differ" */
export function explainDistance(a:G,b:G){
 const n=differingSlots(a,b);return `${a.stock!==b.stock?'different sound stock':'same sound stock'}; ${n} of ${LANG_SLOTS} habits differ`;
}
