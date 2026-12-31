/** What the troops of each age commonly wore, for the battle page. In the village every piece is made (armourers.ts).
 *  Hide, then bronze scales, mail, plate; bare cloth once powder made metal useless; a steel helmet, a vest, and at the last a shell. */
import type {Unit} from './types';
import type {ArmorKind} from './armorRules';
export type ArmourRole='spear'|'blade'|'bow'|'gun'|'light'|'horse'|'knight'|'chariot'|'crew';
export const armourRole=(u:Unit):ArmourRole=>u.gunId!==undefined||u.type==='gunner'||u.type==='fieldGun'?'crew':u.type==='cavalry'?u.horse==='light'||u.horse==='bow'?'light':u.horse==='lancer'?'knight':u.horse==='chariot'?'chariot':'horse':u.firearm||u.type==='arquebusier'||u.type==='rifleman'?'gun':u.range>=8||u.type==='archer'||u.type==='ranger'?'bow':u.type==='swordsman'||u.type==='warden'?'blade':'spear';
type Worn=Partial<Record<ArmourRole,ArmorKind>>;
const all=(k:ArmorKind):Worn=>({spear:k,blade:k,bow:k,gun:k,light:k,horse:k,knight:k,chariot:k,crew:k});
/** By age, 0 to 10. */
export const ISSUE:readonly Worn[]=[{},
 {spear:'hideCuirass',blade:'hideCuirass',horse:'hideCuirass',knight:'hideCuirass',chariot:'scaleCuirass'},
 {spear:'scaleCuirass',blade:'scaleCuirass',bow:'paddedTorso',light:'hideCuirass',horse:'scaleCuirass',knight:'scaleCuirass',chariot:'scaleCuirass'},
 {spear:'scaleCuirass',blade:'mail',bow:'paddedTorso',light:'paddedTorso',horse:'mail',knight:'mail',chariot:'scaleCuirass',crew:'paddedTorso'},
 {spear:'mail',blade:'mail',bow:'paddedTorso',light:'paddedTorso',horse:'plate',knight:'plate',chariot:'mail',crew:'paddedTorso'},
 {spear:'plate',blade:'plate',bow:'paddedTorso',horse:'plate',knight:'plate'},
 {},all('helmet'),all('vest'),all('vest'),all('shell')];
