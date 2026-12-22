/** Per-year climate variation: some winters are colder and some summers hotter than the mean year.
 * Deterministic from the world seed and the calendar year (no stored state, so saves need nothing new). */
/** yearSeconds is the DEFAULT (Classic) year; live games pass yearSecondsOf(state) to seasonalTemperature. */
export const YEAR_CLIMATE_RULES={yearSeconds:1800,/** the seasonal swing (15 C) is scaled by 1+amplitude, amplitude in [-.22,.3] */amplitudeMin:-.22,amplitudeMax:.3,/** plus a whole-year offset in C */offsetMax:1.6} as const;
function hash(seed:number,year:number,salt:number){let h=(seed^0x9e3779b9)+Math.imul(year+1,0x85ebca6b)+Math.imul(salt,0xc2b2ae35);h^=h>>>15;h=Math.imul(h,0x2c1b3c6d);h^=h>>>12;h=Math.imul(h,0x297a2d39);h^=h>>>15;return (h>>>0)/4294967296;}
export function yearClimate(seed:number|undefined,year:number){
 const R=YEAR_CLIMATE_RULES,s=Number.isFinite(seed)?Math.floor(seed as number):0,y=Math.max(0,Math.floor(year));
 if(y===0)return{amplitude:0,offset:0};// the first year is the plain baseline
 return{amplitude:R.amplitudeMin+(R.amplitudeMax-R.amplitudeMin)*hash(s,y,1),offset:(hash(s,y,2)*2-1)*R.offsetMax};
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
