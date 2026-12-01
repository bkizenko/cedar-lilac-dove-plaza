/**
 * Ships package entry (sectional hulls). P0 seam: types and the boat planId sanitizer only.
 * P5 adds sections, plans, deriveHull, envelope and yard builds in sibling files.
 */
import type {GameState} from '../types';
import {registerStateSanitizer} from '../extensions';
import {validPlanId} from './schema';
export * from './schema';

/** Drops a malformed boat planId (the boat falls back to its hullClass, as before). Never rejects a save. */
export function sanitizeBoatPlanIds(s:GameState){if(!Array.isArray(s.boats))return;for(const b of s.boats){if(!b||typeof b!=='object')continue;const r=b as {planId?:unknown};if(r.planId!==undefined&&!validPlanId(r.planId))delete r.planId;}}

registerStateSanitizer('ships:planId',sanitizeBoatPlanIds);
