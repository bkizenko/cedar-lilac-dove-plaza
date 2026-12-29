/** What the troops of each time wore into battle, for the battle page: bronze and hide, then mail with knights in plate, then breastplates on pikemen and horse, then nothing but cloth, and at last vests that stop a bullet.
 *  The pieces are the very ones the peoples of the game make for themselves (armorRules.ts). */
import type {Unit} from './types';
import type {Game} from './sim';
import {wearArmor} from './armor';
import type {ArmorKind} from './armorRules';
type Role='spear'|'blade'|'bow'|'gun'|'light'|'horse'|'knight'|'chariot'|'crew';
const role=(u:Unit):Role=>u.gunId!==undefined||u.type==='gunner'?'crew':u.type==='cavalry'?u.horse==='light'?'light':u.horse==='lancer'?'knight':u.horse==='chariot'?'chariot':'horse':u.firearm?'gun':u.range>=8?'bow':u.type==='swordsman'?'blade':'spear';
/** By the seven times of the battle page. */
const WORN:readonly Partial<Record<Role,ArmorKind>>[]=[
 {spear:'scaleCuirass',blade:'scaleCuirass',bow:'paddedTorso',light:'hideCuirass',horse:'scaleCuirass',knight:'scaleCuirass',chariot:'scaleCuirass'},
 {spear:'mail',blade:'mail',bow:'paddedTorso',light:'paddedTorso',horse:'mail',knight:'plate',chariot:'scaleCuirass',crew:'paddedTorso'},
 {spear:'plate',blade:'mail',bow:'paddedTorso',horse:'plate',knight:'plate',light:'hideCuirass'},
 {horse:'plate',knight:'plate'},
 {knight:'plate'},
 {gun:'vest',blade:'vest',crew:'vest'},{gun:'vest',blade:'vest',crew:'vest',spear:'vest',bow:'vest'}];
export const wornAt=(time:number,u:Unit)=>WORN[Math.max(0,Math.min(WORN.length-1,time))][role(u)];
export function armFor(g:Game,u:Unit,time:number){const k=wornAt(time,u);if(k)wearArmor(g,u,k);}
