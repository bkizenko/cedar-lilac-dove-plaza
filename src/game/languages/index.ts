/**
 * Languages package entry (claude/DESIGN-languages-civs-settlements.md). L0 seam: schema and save sanitizer only.
 * Later packages register their hooks here through ../extensions.ts. No gameplay change.
 */
import type {GameState} from '../types';
import {registerStateSanitizer} from '../extensions';
import {sanitizeLanguagesState,emptyLanguagesState} from './schema';
export * from './schema';

/** True when this game keeps languages records (new-game world option languagesVersion 1). */
export const languagesEnabled=(s:Pick<GameState,'languages'>)=>s.languages!==undefined;
/** Switch the feature on for a game (idempotent). */
export function ensureLanguagesState(s:GameState){s.languages??=emptyLanguagesState();return s.languages;}

registerStateSanitizer('languages:schema',sanitizeLanguagesState);
