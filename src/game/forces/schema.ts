/** F0: optional saved state of the forces layer. Absent = the layer is off and every legacy code path runs. */
import type {GameState} from '../types';
import {sanitizeFireState} from './fire';
export type ForcesState={version:1;/** 0..1 global ground wet level; updated on the weather tick by F5 (stays 0 until then) */wet:number;/** F6: fire records; absent until the first ignition (src/game/forces/fire.ts) */fires?:import('./fire').FireState};
export const emptyForcesState=():ForcesState=>({version:1,wet:0});
/** Repairs state.forces in place: non-object dropped, version forced to 1, wet clamped to 0..1. Never throws. */
export function sanitizeForcesState(s:GameState){
 const f=(s as {forces?:unknown}).forces;if(f===undefined)return;
 if(!f||typeof f!=='object'||Array.isArray(f)){delete (s as {forces?:unknown}).forces;return;}
 const r=f as Record<string,unknown>,wet=typeof r.wet==='number'&&Number.isFinite(r.wet)?Math.max(0,Math.min(1,r.wet)):0;
 const fires=sanitizeFireState(r.fires);
 (s as {forces?:ForcesState}).forces={version:1,wet,...(fires?{fires}:{})};
}
