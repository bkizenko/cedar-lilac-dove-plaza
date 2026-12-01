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
