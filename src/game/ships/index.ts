/**
 * Ships package entry (sectional hulls). P0 seam: types and the boat planId sanitizer.
 * SHP1: sectional design data (sections.ts), state.ships save record (state.ts), yard builds in sections (yard.ts).
 * Everything is inert without state.ships (new-game world option shipsVersion 1).
 */
import type {GameState} from '../types';
import {registerStateSanitizer,registerTickHook} from '../extensions';
import {validPlanId} from './schema';
import {sanitizeShipsState,sanitizeShipWorkers,emptyShipsState} from './state';
import {shipsTick} from './yard';
export * from './schema';
export * from './sections';
export * from './state';
export * from './yard';

/** Drops a malformed boat planId (the boat falls back to its hullClass, as before). Never rejects a save. */
export function sanitizeBoatPlanIds(s:GameState){if(!Array.isArray(s.boats))return;for(const b of s.boats){if(!b||typeof b!=='object')continue;const r=b as {planId?:unknown};if(r.planId!==undefined&&!validPlanId(r.planId))delete r.planId;}}
/** Switch sectional ships on for a game (idempotent). */
export function ensureShipsState(s:GameState){s.ships??=emptyShipsState();return s.ships;}

registerStateSanitizer('ships:planId',sanitizeBoatPlanIds);
registerStateSanitizer('ships:state',sanitizeShipsState);
registerStateSanitizer('ships:workers',sanitizeShipWorkers);
/** SHP1: sections on the slips. Returns at once without state.ships. */
registerTickHook('ships:yard',shipsTick);
