/** F0: one weather table for every reader. Callers ask weatherFactors, never `weather==='storm'`. */
import type {Weather} from '../types';
import {WIND_RULES} from '../wind';
import {weatherWaterLevel} from '../hydrology';
import {FORCES} from './rules';

export type WeatherFactors={/** E2 weather-to-wind multiplier */wind:number;/** 0..1 */wet:number;/** metres added to the water level */waterRise:number;/** 0..1 */dry:number};
/** Four factors for a weather value. Unknown or absent weather reads as E2's default wind and clear ground. */
export function weatherFactors(weather?:Weather|string|null):WeatherFactors{
 const w=(weather??'') as Weather,row=(FORCES.weather as Record<string,{wet:number;dry:number}>)[w]??FORCES.weather.clear;
 return{wind:WIND_RULES.weather[w]??WIND_RULES.defaultWeather,wet:row.wet,waterRise:+weatherWaterLevel(0,w).toFixed(3),dry:row.dry};
}

const clamp01=(v:number)=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):0;
/** F5: one step of the global wet level. Rises with the weather's wet factor, falls with its dry factor; stays in 0..1. */
export function stepWet(wet:number,weather:Weather|string|null|undefined,seconds:number):number{
 const f=weatherFactors(weather),M=FORCES.mud,s=Math.max(0,Number.isFinite(seconds)?seconds:0);
 return clamp01(clamp01(wet)+s*(f.wet*M.risePerSecond-f.dry*M.fallPerSecond));
}
/** F5: true when the wet level has the ground saturated. */
export const isSaturated=(wet:number)=>clamp01(wet)>=FORCES.mud.saturatedFrom;
/** F5: rig wear multiplier for a raised sail in this wind strength: 1 at or below the gale line. */
export function galeRigWear(strength:number):number{
 return 1+Math.max(0,(Number.isFinite(strength)?strength:0)-FORCES.sail.galeStrength)*FORCES.sail.galeRigWear;
}
/** F5: storm damage multiplier for a hull carrying this load fraction (vesselLoad.fraction). */
export function stormLoadFactor(loadFraction:number):number{
 return 1+FORCES.sail.stormLoadExtra*clamp01(loadFraction);
}
