/** Per-year climate variation: some winters are colder and some summers hotter than the mean year.
 * Deterministic from the world seed and the calendar year (no stored state, so saves need nothing new). */
/** yearSeconds is the DEFAULT (Classic) year; live games pass yearSecondsOf(state) to seasonalTemperature. */
export const YEAR_CLIMATE_RULES={yearSeconds:1800,/** the seasonal swing (15 C) is scaled by 1+amplitude, amplitude in [-.22,.3] */amplitudeMin:-.22,amplitudeMax:.3,/** plus a whole-year offset in C */offsetMax:1.6} as const;
function hash(seed:number,year:number,salt:number){let h=(seed^0x9e3779b9)+Math.imul(year+1,0x85ebca6b)+Math.imul(salt,0xc2b2ae35);h^=h>>>15;h=Math.imul(h,0x2c1b3c6d);h^=h>>>12;h=Math.imul(h,0x297a2d39);h^=h>>>15;return (h>>>0)/4294967296;}
/** THE LONG SWINGS. Beyond good and bad years the whole climate may change for many years: an ice age, a cold time or a warm time, or nothing at all. It is the seed's chance, so every
 *  world has its own and a loaded game has the same. It comes and goes over a few years, and it is the same air for every people. */
export const EPOCH_RULES={/** no change before this year */first:4,/** one chance in every so many years */span:26,/** chance of each */ice:.2,cold:.2,warm:.24,/** degrees at the height of it */depth:{ice:[-6.5,-4.5],cold:[-3,-1.8],warm:[1.8,3]} as const,/** years it lasts, and years to come and to go */years:{ice:[7,14],cold:[4,8],warm:[5,10]} as const,ease:2} as const;
export type EpochKind='ice'|'cold'|'warm';
export type ClimateEpoch={kind:EpochKind;from:number;to:number;depth:number};
/** What the seed has in store in one stretch of years. */
export function epochOf(seed:number|undefined,stretch:number):ClimateEpoch|null{
 if(stretch<0)return null;const E=EPOCH_RULES,s=Number.isFinite(seed)?Math.floor(seed as number):0,k=hash(s,stretch,11),kind:EpochKind|null=k<E.ice?'ice':k<E.ice+E.cold?'cold':k<E.ice+E.cold+E.warm?'warm':null;if(!kind)return null;
 const [a,b]=E.depth[kind],[m,n]=E.years[kind],long=Math.round(m+(n-m)*hash(s,stretch,12)),from=E.first+stretch*E.span+Math.floor(hash(s,stretch,13)*(E.span-long-1));
 return{kind,from,to:from+long,depth:a+(b-a)*hash(s,stretch,14)};
}
/** The change this year belongs to, and how far it has come, 0 to 1. */
export function epochAt(seed:number|undefined,year:number):(ClimateEpoch&{share:number})|null{
 const E=EPOCH_RULES,e=epochOf(seed,Math.floor((year-E.first)/E.span));if(!e||year<e.from||year>=e.to)return null;return{...e,share:Math.min(1,(year-e.from+1)/(E.ease+1),(e.to-year)/(E.ease+1))};
}
/** Every change up to this year, oldest first. */
export function epochsUntil(seed:number|undefined,year:number):ClimateEpoch[]{const E=EPOCH_RULES,out:ClimateEpoch[]=[];for(let i=0;i<=Math.floor((year-E.first)/E.span)&&i<40;i++){const e=epochOf(seed,i);if(e&&e.from<=year)out.push(e);}return out;}
export function yearClimate(seed:number|undefined,year:number){
 const R=YEAR_CLIMATE_RULES,s=Number.isFinite(seed)?Math.floor(seed as number):0,y=Math.max(0,Math.floor(year));
 if(y===0)return{amplitude:0,offset:0};// the first year is the plain baseline
 return{amplitude:R.amplitudeMin+(R.amplitudeMax-R.amplitudeMin)*hash(s,y,1),offset:(hash(s,y,2)*2-1)*R.offsetMax+(e=>e?e.depth*e.share:0)(epochAt(s,y))};
}
/** Temperature (C) of the seasonal curve for this time, with the year's variation applied. */
export function seasonalTemperature(seed:number|undefined,time:number,yearSeconds:number=YEAR_CLIMATE_RULES.yearSeconds){
 const R=YEAR_CLIMATE_RULES,year=Math.floor(time/yearSeconds),phase=(time%yearSeconds)/yearSeconds,v=yearClimate(seed,year);
 return 11+v.offset+15*(1+v.amplitude)*Math.sin((phase-.07)*Math.PI*2);
}

/** Desert river campaigns have a short rainy season, a dry summer and an
 * occasional flood from mountain runoff. Resolve the same event after a load
 * from calendar time alone. An alert comes before water rises or wells fall. */
import type { Weather } from './types';
import { pacedSolarHour } from './daylight';
import { simulationDaySeconds } from './calendarPacing';

type DesertSpell = { weather: Exclude<Weather, 'frost' | 'mist'>; remaining: number; message?: string };
export function desertWeatherAt(seed:number, time:number, yearSeconds:number):DesertSpell {
  const year = Math.floor(time / yearSeconds), elapsed = time % yearSeconds;
  const roll = (salt:number) => hash(seed, year, salt);
  const rains = (0.18 + roll(3) * 0.05) * yearSeconds;
  const heat = (0.31 + roll(4) * 0.04) * yearSeconds;
  const storm = (0.61 + roll(5) * 0.08) * yearSeconds;
  const until = (end:number, weather:DesertSpell['weather'] = 'clear', message?:string):DesertSpell =>
    ({ weather, remaining:Math.max(0.01, end - elapsed), message });

  if (roll(6) < 0.68) {
    const flood = roll(7) < 0.32;
    if (elapsed < rains) return until(rains);
    if (elapsed < rains + 0.025 * yearSeconds) return until(rains + 0.025 * yearSeconds, 'rain',
      flood ? 'Rain in the hills. Move people away from low crossings before the river rises.' : undefined);
    if (flood && elapsed < rains + 0.06 * yearSeconds) return until(rains + 0.06 * yearSeconds, 'flood',
      'The river has risen. Use high routes until the water recedes.');
  }
  if (roll(8) < 0.78) {
    const dryEnd = heat + (0.1 + roll(9) * 0.095) * yearSeconds;
    if (elapsed < heat) return until(heat);
    if (elapsed < heat + 0.03 * yearSeconds) return until(heat + 0.03 * yearSeconds, 'golden',
      'Hot winds are drying the soil. Sow near fresh water and dry fresh food.');
    if (elapsed < dryEnd) return until(dryEnd, 'drought');
  }
  if (roll(10) < 0.36) {
    const stormEnd = storm + Math.min(45, 0.025 * yearSeconds);
    if (elapsed < storm) return until(storm);
    if (elapsed < stormEnd) return until(stormEnd, 'storm', 'A short storm has stopped building work.');
  }
  return until(yearSeconds);
}

/** Regional air temperature, before each site's shade, elevation and moisture.
 * The clock, work and preservation use the same front and daily cycle. */
export function desertTemperature(seed:number,time:number,yearSeconds:number,weather:Weather,seaTemp=29,solarHour?:number){
  const v=yearClimate(seed,Math.floor(time/yearSeconds));
  const season=Math.sin((time/yearSeconds-.07)*Math.PI*2);
  const hour=solarHour??pacedSolarHour(time,86400/simulationDaySeconds,time,yearSeconds);
  const diurnal=4*Math.cos((hour-15)*Math.PI/12);
  const front=weather==='drought'?4:weather==='golden'?2:weather==='storm'?-5:weather==='rain'?-3:weather==='flood'?-1:0;
  return Math.max(6,seaTemp-5+v.offset+8*(1+v.amplitude)*season+diurnal+front);
}
