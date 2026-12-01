/**
 * Methods package entry (discovery by practice). P0 seam: types, empty state and save sanitizer only.
 * P1 (method core) and P2 (channels) add defs, insight, trials, incentives and lapse in sibling files
 * and register their hooks here through ../extensions.ts. Nothing here changes gameplay.
 */
import type {GameState} from '../types';
import {registerStateSanitizer} from '../extensions';
import {sanitizeMethodsState,emptyMethodsState} from './schema';
export * from './schema';

/** True when this game tracks methods (new-game world option methodsVersion 1). Absent = legacy age gates. */
export const methodsEnabled=(s:Pick<GameState,'methods'>)=>s.methods!==undefined;
/** Switch the feature on for a game (idempotent). Called from Game.reset when the world request asks for it. */
export function ensureMethodsState(s:GameState){s.methods??=emptyMethodsState();return s.methods;}

registerStateSanitizer('methods:schema',sanitizeMethodsState);
