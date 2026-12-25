/** FAT YEARS AND LEAN. The rain is one sky for everybody, but it does not treat all ground alike: when it fails, dry fields bear little and wet bottoms carry their people through;
 *  when it never stops, the wet bottoms rot and the dry hills have their best year. Bad years like company, so a people with one full barn can stand one of them and not three.
 *  Nothing is stored: the sky is read from the world's seed and the calendar. The first years are kind. The same sky hangs over the lands abroad (abroad.ts). */
import type {Game} from '../sim';
import {registerFarmYieldModifier,registerTickHook} from '../extensions';
import {hash32,makeRng} from '../rulerCore';
import {ecologicalConditionsAt} from '../ecologicalProvinces';
import {fieldTerrain} from '../fieldTerrain';
import {yearSecondsOf} from '../calendarPacing';
import {lifeEvent} from '../communities';
export const SKY={/** how much of a year's rain follows the year before */stays:.55,/** years looked back */back:7,/** kind years at the start */kind:2,/** most a failed or drowned year takes, and a good one gives */dry:.42,wet:.3,good:.14,/** water led to a field saves this share */led:.6,/** crops other than corn stand it better */hardy:.7,/** worth telling from here */news:.45} as const;
/** -1 no rain, 0 an ordinary year, 1 it never stops. */
export function rains(seed:number,year:number):number{
 if(year<SKY.kind)return 0;let v=0,w=1,sum=0;for(let k=0;k<SKY.back;k++){v+=w*(makeRng(hash32(seed,'sky',year-k))()*2-1);sum+=w*w;w*=SKY.stays;}
 return Math.max(-1,Math.min(1,v/Math.sqrt(sum)*1.35))*Math.min(1,(year-SKY.kind+1)/3);
}
export const yearOf=(g:Game)=>Math.floor(g.state.time/yearSecondsOf(g.state));
/** What this year's sky does to ground of this wetness (0 dry .. 1 wet). `led`: how much water is brought to it. */
export function skyYield(r:number,moist:number,led=0,hardy=false):number{
 const k=hardy?SKY.hardy:1,dry=Math.max(0,Math.min(1,1.25-moist*1.25));
 return r<0?1+r*SKY.dry*(.3+.7*dry)*(1-SKY.led*Math.max(0,Math.min(1,led)))*k+(moist>.72?-r*SKY.good*.6:0):1+r*(SKY.good*dry*1.2-(moist>.55?SKY.wet*(moist-.55)/.45*k:0));
}
registerFarmYieldModifier('sky:year',(g,b,kind)=>{
 if(!g.state.civs)return 1;const r=rains(g.state.seed,yearOf(g));if(Math.abs(r)<.05)return 1;
 const moist=g.world.ecology?ecologicalConditionsAt(g.world.ecology,b.x,b.z).moisture:.55;return skyYield(r,moist,r<0?fieldTerrain(g,b).droughtWater:0,kind!=='grain');
});
/** Told as summer begins, while there is still time to fish, trade and put by. */
export function skyNews(r:number):string|null{return r<=-SKY.news?(r<-.75?'The rains have failed. Dry fields will bear very little this year':'A dry year. Fields away from water will bear less'):r>=SKY.news?(r>.75?'It rains without end. Low, wet fields are rotting':'A wet year. Low fields suffer, dry ones thrive'):null;}
registerTickHook('sky:news',(g,dt)=>{
 if(!g.state.civs)return;const Y=yearSecondsOf(g.state),t=g.state.time,at=Math.floor(t/Y)*Y+Y*.27;if(!(t>=at&&t-dt<at))return;
 const line=skyNews(rains(g.state.seed,yearOf(g)));if(!line)return;g.banner(line,6);const h=g.campOf(0);lifeEvent(g,0,line,h.x,h.z);
});
