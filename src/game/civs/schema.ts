/**
 * Civs save schema (claude/DESIGN-languages-civs-settlements.md: civ life cycle, rumours and arrivals from beyond the map (section 4)).
 * L0 seam: an empty versioned record. Package C1 adds the fields and their repair rules.
 *
 * state.civs is optional: absent means the feature is off and today's behaviour applies.
 * The sanitizer repairs or drops; it never rejects a save.
 */
import type {GameState} from '../types';

export type CivsState={version:1};
export function emptyCivsState():CivsState{return{version:1};}

/** Repairs state.civs in a decoded save. A record that is not a version-1 object is dropped (feature off). */
export function sanitizeCivsState(s:GameState){
 const raw=(s as {civs?:unknown}).civs;if(raw===undefined)return;
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||(raw as {version?:unknown}).version!==1)delete (s as {civs?:unknown}).civs;
}
