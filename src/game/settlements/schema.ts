/**
 * Settlements save schema (claude/DESIGN-languages-civs-settlements.md: per-hall Allegiance, charters and hearth capacity (section 5)).
 * L0 seam: an empty versioned record. Package S1 adds the fields and their repair rules.
 *
 * state.settlements is optional: absent means the feature is off and today's behaviour applies.
 * The sanitizer repairs or drops; it never rejects a save.
 */
import type {GameState} from '../types';

export type SettlementsState={version:1};
export function emptySettlementsState():SettlementsState{return{version:1};}

/** Repairs state.settlements in a decoded save. A record that is not a version-1 object is dropped (feature off). */
export function sanitizeSettlementsState(s:GameState){
 const raw=(s as {settlements?:unknown}).settlements;if(raw===undefined)return;
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||(raw as {version?:unknown}).version!==1)delete (s as {settlements?:unknown}).settlements;
}
