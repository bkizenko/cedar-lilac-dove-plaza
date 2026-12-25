import type {Unit} from '../types';
import {hash32} from '../skills';
import {combatLevel} from '../warfare';
/** No two smiths made the same spear. What each fighter carries is a little better or worse than the next one's, and among raw, poorly kept people the differences are wider and the usual thing is worse.
 *  It belongs to the person, so it is the same every time one looks. The same rule for every people. */
export const QUALITY_RULES={/** half the spread for raw people, and what each step of experience takes off it */spread:.2,narrows:.022,/** the middle for raw people, and what each step adds */middle:.95,better:.018} as const;
const R=QUALITY_RULES;
export type Kit='weapon'|'armour'|'shield';
const SALT:Record<Kit,number>={weapon:11,armour:23,shield:37};
/** About .75 to 1.15: what this piece is worth beside a decent one. */
export function worthOf(u:Unit,kit:Kit):number{const l=combatLevel(u),a=hash32(u.id,SALT[kit])/4294967296,b=hash32(u.id,SALT[kit],5)/4294967296;return R.middle+R.better*l+(a+b-1)*Math.max(.06,R.spread-R.narrows*l);}
/** 0..1 for the eye: rusty and patched to bright and whole. */
export const looksOf=(u:Unit,kit:Kit)=>Math.max(.12,Math.min(1,(worthOf(u,kit)-.76)/.32));
