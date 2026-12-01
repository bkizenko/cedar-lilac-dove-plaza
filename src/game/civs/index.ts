/**
 * Civs package entry (claude/DESIGN-languages-civs-settlements.md). L0 seam: schema and save sanitizer only.
 * Later packages register their hooks here through ../extensions.ts. No gameplay change.
 */
import type {GameState} from '../types';
import {registerStateSanitizer} from '../extensions';
import {sanitizeCivsState,emptyCivsState} from './schema';
export * from './schema';

/** True when this game keeps civs records (new-game world option civsVersion 1). */
export const civsEnabled=(s:Pick<GameState,'civs'>)=>s.civs!==undefined;
/** Switch the feature on for a game (idempotent). */
export function ensureCivsState(s:GameState){s.civs??=emptyCivsState();return s.civs;}

registerStateSanitizer('civs:schema',sanitizeCivsState);
