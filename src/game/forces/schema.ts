/** F0: optional saved state of the forces layer. Absent = the layer is off and every legacy code path runs. */
import type {GameState} from '../types';
import {sanitizeGridFireState} from './fireGrid';
export type ForcesState={version:1;/** 0..1 global ground wet level; updated on the weather tick by F5 (stays 0 until then) */wet:number;/** F6: grid wildfire records; absent until the first grid ignition (src/game/forces/fireGrid.ts). Only used when state.fires exists. */fires?:import('./fireGrid').GridFireState};
export const emptyForcesState=():ForcesState=>({version:1,wet:0});
/** Repairs state.forces in place: non-object dropped, version forced to 1, wet clamped to 0..1. Never throws. */
export function sanitizeForcesState(s:GameState){
 const f=(s as {forces?:unknown}).forces;if(f===undefined)return;
 if(!f||typeof f!=='object'||Array.isArray(f)){delete (s as {forces?:unknown}).forces;return;}
 const r=f as Record<string,unknown>,wet=typeof r.wet==='number'&&Number.isFinite(r.wet)?Math.max(0,Math.min(1,r.wet)):0;
 const fires=sanitizeGridFireState(r.fires);
 (s as {forces?:ForcesState}).forces={version:1,wet,...(fires?{fires}:{})};
}
