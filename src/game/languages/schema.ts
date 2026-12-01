/**
 * Languages save schema (claude/DESIGN-languages-civs-settlements.md: dialect continuum, understanding and interpreters (section 3)).
 * L0 seam: an empty versioned record. Package L1 adds the fields and their repair rules.
 *
 * state.languages is optional: absent means the feature is off and today's behaviour applies.
 * The sanitizer repairs or drops; it never rejects a save.
 */
import type {GameState} from '../types';

export type LanguagesState={version:1};
export function emptyLanguagesState():LanguagesState{return{version:1};}

/** Repairs state.languages in a decoded save. A record that is not a version-1 object is dropped (feature off). */
export function sanitizeLanguagesState(s:GameState){
 const raw=(s as {languages?:unknown}).languages;if(raw===undefined)return;
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||(raw as {version?:unknown}).version!==1)delete (s as {languages?:unknown}).languages;
}
