/**
 * Civs package entry (claude/DESIGN-languages-civs-settlements.md). Package C1: schema, vigour, phases, arrivals, rumours (all pure).
 * Later packages register their hooks here through ../extensions.ts. No runtime wiring in C1.
 * civs/measure.ts (reads a live Game) is imported directly, not re-exported, to keep this entry light.
 */
import type {GameState} from '../types';
import {registerStateSanitizer} from '../extensions';
import {sanitizeCivsState,emptyCivsState} from './schema';
export * from './schema';
export * from './vigour';
export * from './phase';
export * from './arrivals';
export * from './rumours';

/** True when this game keeps civs records (new-game world option civsVersion 1). */
export const civsEnabled=(s:Pick<GameState,'civs'>)=>s.civs!==undefined;
/** Switch the feature on for a game (idempotent). */
export function ensureCivsState(s:GameState){s.civs??=emptyCivsState();return s.civs;}

registerStateSanitizer('civs:schema',sanitizeCivsState);
// C2 runtime: tick hook 'civs:review' and society event hook 'civs:events' (both inert while state.civs is absent)
import './runtime';import './seasons';import './reign';
