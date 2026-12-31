/** What the troops of each time wore into battle, for the battle page: bronze and hide, then mail with knights in plate, then breastplates on pikemen and horse, then nothing but cloth, a steel helmet, vests that stop a bullet, and at last a shell.
 *  The pieces are the very ones the peoples of the game make for themselves (armorRules.ts). */
import type {Unit} from './types';
import type {Game} from './sim';
import {wearArmor} from './armor';
import type {ArmorKind} from './armorRules';
import {armourRole as role,ISSUE,type ArmourRole as Role} from './armorIssue';
/** By the seven times of the battle page. */
const WORN:readonly Partial<Record<Role,ArmorKind>>[]=[
 {spear:'scaleCuirass',blade:'scaleCuirass',bow:'paddedTorso',light:'hideCuirass',horse:'scaleCuirass',knight:'scaleCuirass',chariot:'scaleCuirass'},
 {spear:'mail',blade:'mail',bow:'paddedTorso',light:'paddedTorso',horse:'mail',knight:'plate',chariot:'scaleCuirass',crew:'paddedTorso'},
 {spear:'plate',blade:'mail',bow:'paddedTorso',horse:'plate',knight:'plate',light:'hideCuirass'},
 {},ISSUE[7],ISSUE[8],ISSUE[10]];
export const wornAt=(time:number,u:Unit)=>WORN[Math.max(0,Math.min(WORN.length-1,time))][role(u)];
export function armFor(g:Game,u:Unit,time:number){const k=wornAt(time,u);if(k)wearArmor(g,u,k);}
