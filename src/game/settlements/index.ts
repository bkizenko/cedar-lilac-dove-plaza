/**
 * Settlements package entry (claude/DESIGN-languages-civs-settlements.md). L0 seam: schema and save sanitizer only.
 * Later packages register their hooks here through ../extensions.ts. No gameplay change.
 */
import type {GameState} from '../types';
import {registerStateSanitizer} from '../extensions';
import {sanitizeSettlementsState,emptySettlementsState} from './schema';
export * from './schema';
export * from './charters';
export * from './capacity';
export * from './terms';
export * from './project';

/** True when this game keeps settlements records (new-game world option settlementsVersion 1). */
export const settlementsEnabled=(s:Pick<GameState,'settlements'>)=>s.settlements!==undefined;
/** Switch the feature on for a game (idempotent). */
export function ensureSettlementsState(s:GameState){s.settlements??=emptySettlementsState();return s.settlements;}

registerStateSanitizer('settlements:schema',sanitizeSettlementsState);
