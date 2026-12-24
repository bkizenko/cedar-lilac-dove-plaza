/** Winter as weather, not as a white season. Owner, 2026-12-24: "Shouldn't always be snowing during winter."
 *
 *  Before, the ground turned white because it was winter, whatever the weather, and a clear day was called snow. Now snow is something that falls: rain or a storm
 *  at freezing point. It lies while it is cold and goes in a thaw. Mild and hard spells follow each other within a winter; the year, the climate where the people live and
 *  the difficulty move the thermometer, so one land is white for a season and another sees frost and rain. High ground keeps some snow all winter.
 *  Rules (paths, fire, footsteps, grazing) and the picture read the same two numbers: state.snow (how much lies) and state.snowfall (it is falling now). */
import {SNOW_LIES} from './snow';
import type {Game} from './sim';
import type {GameState,Weather} from './types';
import {registerStateSanitizer} from './extensions';
import {localAirTemperature} from './survivalNeeds';
import {seasonSecondsOf} from './calendarPacing';
import {calendar} from './settlement';
export const WINTER_RULES={/** rain falls as snow at or below this, C */snowAt:1,/** a season of steady snowfall lays this many full covers */fallPerSeason:9,/** covers lost in a season for each degree above freezing */meltPerSeason:1.5,/** covers lost to sun and wind in a season of frost */settle:.15,
 /** a mild or hard spell moves the air this far either way, C, and lasts about this share of a season */spell:5,spellSeason:.17,/** share of the ground on heights that stays white through winter */heights:.24,lies:SNOW_LIES,checkSeconds:2} as const;
const R=WINTER_RULES;
const hash=(a:number,b:number)=>{let h=(Math.imul(a|0,374761393)^Math.imul((b|0)+13,668265263))>>>0;h=Math.imul(h^(h>>>13),1274126177)>>>0;return((h^(h>>>16))>>>0)/4294967296;};
/** Mild and hard spells, C. Read from the clock, so a loaded game has the same winter. Full strength in the cold half of the year. */
export function spellTemperature(s:Pick<GameState,'seed'|'time'|'yearLength'>,winter:number):number{
 if(winter<=0)return 0;const t=s.time/(seasonSecondsOf(s)*R.spellSeason),i=Math.floor(t),f=t-i,k=f*f*(3-2*f),a=hash(s.seed??0,i),b=hash(s.seed??0,i+1);
 return (a+(b-a)*k-.5)*2*R.spell*winter;
}
/** How often each weather comes in a winter spell: clear frost, grey days, rain (or snow, by the thermometer), hard frost, a storm now and then. No drought, flood or golden days. */
export const winterWeights=(kind:Weather):number=>({clear:.3,mist:.2,rain:.25,storm:.06,frost:.19,golden:0,flood:0,drought:0})[kind]??0;
const last=new WeakMap<object,number>();
export function tickSnow(g:Game):void{
 const s=g.state,was=last.get(s);if(was!==undefined&&s.time>=was&&s.time-was<R.checkSeconds)return;last.set(s,s.time);
 if(was===undefined&&s.snow===undefined&&calendar(g).phase!==3)return;
 const dt=was===undefined||s.time<was?0:Math.min(20,s.time-was),camp=g.campOf(0),air=localAirTemperature(g,camp?.x??0,camp?.z??0),season=seasonSecondsOf(s);
 const falls=(s.weather==='rain'||s.weather==='storm')&&air<=R.snowAt;if(falls)s.snowfall=true;else delete s.snowfall;
 let n=s.snow??0;if(falls)n+=dt/season*R.fallPerSeason*(s.weather==='storm'?1.6:1);else n-=dt/season*(Math.max(0,air)*R.meltPerSeason*(s.weather==='rain'?1.8:1)+R.settle);
 n=Math.max(0,Math.min(1,n));if(n>0)s.snow=n;else delete s.snow;
}
registerStateSanitizer('winter:snow',s=>{if(s.snow!==undefined&&!(typeof s.snow==='number'&&s.snow>=0&&s.snow<=1))delete s.snow;if(s.snowfall!==undefined&&s.snowfall!==true)delete s.snowfall;});
