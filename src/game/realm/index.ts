/**
 * Realm package entry (stewards, standing orders, reports, regions; later ledger villages).
 * P0 seam: types, empty state and save sanitizer only. P6 adds regions/policy/orders/steward/reports
 * and registers its tick hook here through ../extensions.ts; P8 adds ledgers. No gameplay change.
 */
import type {GameState} from '../types';
import {registerStateSanitizer} from '../extensions';
import {sanitizeRealmState,emptyRealmState} from './schema';
export * from './schema';

/** True when this game keeps realm records (new-game world option realmVersion 1). */
export const realmEnabled=(s:Pick<GameState,'realm'>)=>s.realm!==undefined;
/** Switch the feature on for a game (idempotent). */
export function ensureRealmState(s:GameState){s.realm??=emptyRealmState();return s.realm;}

registerStateSanitizer('realm:schema',sanitizeRealmState);
