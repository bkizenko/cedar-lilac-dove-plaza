/**
 * Ships package entry (sectional hulls). P0 seam: types and the boat planId sanitizer.
 * SHP1: sectional design data (sections.ts), state.ships save record (state.ts), yard builds in sections (yard.ts).
 * Everything is inert without state.ships (new-game world option shipsVersion 1).
 */
import type {GameState} from '../types';
import {registerStateSanitizer,registerTickHook} from '../extensions';
import {validPlanId} from './schema';
import {planBoatProfile} from './profile';
import {BOAT_CLASSES} from '../boatClasses';
import {sanitizeShipsState,sanitizeShipWorkers,emptyShipsState} from './state';
import {shipsTick} from './yard';
export * from './schema';
export * from './sections';
export * from './state';
export * from './yard';
export * from './legacy';
export * from './profile';

/** Drops a malformed or unknown boat planId and restores the class row's seats and hit-point ceiling (the boat falls back
 * to its hullClass, as before). A known yard plan sets seats to its profile and caps hit points (SHP2). Never rejects a save. */
export function sanitizeBoatPlanIds(s:GameState){if(!Array.isArray(s.boats))return;for(const b of s.boats){if(!b||typeof b!=='object'||b.planId===undefined)continue;
 const p=validPlanId(b.planId)?planBoatProfile(b.planId):undefined;if(!p)delete b.planId;const row=p??BOAT_CLASSES[b.hullClass??'riverboat'];
 b.capacity=row.seats;if(typeof b.hp==='number'&&b.hp>row.maxHp)b.hp=row.maxHp;}}
/** Switch sectional ships on for a game (idempotent). */
export function ensureShipsState(s:GameState){s.ships??=emptyShipsState();return s.ships;}

registerStateSanitizer('ships:planId',sanitizeBoatPlanIds);
registerStateSanitizer('ships:state',sanitizeShipsState);
registerStateSanitizer('ships:workers',sanitizeShipWorkers);
/** SHP1: sections on the slips. Returns at once without state.ships. */
registerTickHook('ships:yard',shipsTick);
