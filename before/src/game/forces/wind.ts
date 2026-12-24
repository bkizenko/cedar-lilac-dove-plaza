/**
 * F0: adapter over E2's src/game/wind.ts. The world has one wind; this file adds no wind model of its own.
 * windHere is E2's windAt (via seaStorms.seaWindAt, so storm gales count) — the exact value sailing reads.
 */
import type {Game} from '../sim';
import {seaWindAt} from '../seaStorms';
import {windmillPowerIndex} from '../waterWorks';
import {FORCES} from './rules';
export {windAt,windNow,WIND_RULES,windSummary,windForce,type Wind} from '../wind';

export type WindHere={toward:number;strength:number;gale:boolean};
/** The wind at a place now: same toward/strength/gale that boatSailing.sailingWind reports there. */
export function windHere(g:Game,x:number,z:number):WindHere{const w=seaWindAt(g,x,z);return{toward:w.toward,strength:w.strength,gale:w.gale};}
const exposureCache=new WeakMap<object,{rev:number;map:Map<string,number>}>();
const EXPOSURE_CELL=2,EXPOSURE_CACHE_MAX=8192;
/** 0..1 site exposure from terrain shelter (waterWorks.windmillSite powerIndex, terrain part only: no tree scan).
 *  Cached per world by 2 m cell; the cache drops when the terrain revision (excavations) changes. */
export function exposure(g:Pick<Game,'height'|'world'>&{terrainRevision?:()=>number},x:number,z:number):number{
 const rev=typeof g.terrainRevision==='function'?g.terrainRevision():0;let c=exposureCache.get(g.world);
 if(!c||c.rev!==rev){c={rev,map:new Map()};exposureCache.set(g.world,c);}
 const cx=Math.round(x/EXPOSURE_CELL),cz=Math.round(z/EXPOSURE_CELL),key=`${cx},${cz}`,hit=c.map.get(key);if(hit!==undefined)return hit;
 if(c.map.size>=EXPOSURE_CACHE_MAX)c.map.clear();
 const v=Math.max(0,Math.min(1,windmillPowerIndex(g,cx*EXPOSURE_CELL,cz*EXPOSURE_CELL)/FORCES.wind.fullExposureMetres));c.map.set(key,v);return v;
}
/** Wind load on a structure: strength^2 * exposure * height factor (1 at referenceHeightMetres). */
export function windLoad(strength:number,exposureIndex:number,heightM:number):number{
 return Math.max(0,strength)**2*Math.max(0,Math.min(1,exposureIndex))*Math.max(0,heightM)/FORCES.wind.referenceHeightMetres;
}
/** Windmill power multiplier from the shared wind: 1 at E2's clear-weather strength. */
export function millWindFactor(strength:number){return Math.max(0,strength)/FORCES.wind.millReferenceStrength;}
