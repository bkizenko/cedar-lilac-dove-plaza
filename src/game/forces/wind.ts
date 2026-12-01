/**
 * F0: adapter over E2's src/game/wind.ts. The world has one wind; this file adds no wind model of its own.
 * windHere is E2's windAt (via seaStorms.seaWindAt, so storm gales count) — the exact value sailing reads.
 */
import type {Game} from '../sim';
import {seaWindAt} from '../seaStorms';
import {windmillSite} from '../waterWorks';
import {FORCES} from './rules';
export {windAt,windNow,WIND_RULES,windSummary,windForce,type Wind} from '../wind';

export type WindHere={toward:number;strength:number;gale:boolean};
/** The wind at a place now: same toward/strength/gale that boatSailing.sailingWind reports there. */
export function windHere(g:Game,x:number,z:number):WindHere{const w=seaWindAt(g,x,z);return{toward:w.toward,strength:w.strength,gale:w.gale};}
/** 0..1 site exposure from terrain shelter (waterWorks.windmillSite powerIndex). Not cached here: callers cache by position. */
export function exposure(g:Game,x:number,z:number):number{return Math.max(0,Math.min(1,windmillSite(g,x,z).powerIndex/FORCES.wind.fullExposureMetres));}
/** Wind load on a structure: strength^2 * exposure * height factor (1 at referenceHeightMetres). */
export function windLoad(strength:number,exposureIndex:number,heightM:number):number{
 return Math.max(0,strength)**2*Math.max(0,Math.min(1,exposureIndex))*Math.max(0,heightM)/FORCES.wind.referenceHeightMetres;
}
/** Windmill power multiplier from the shared wind: 1 at E2's clear-weather strength. */
export function millWindFactor(strength:number){return Math.max(0,strength)/FORCES.wind.millReferenceStrength;}
