import {DRAINS,filth} from './eras/industrial/drains';
import {pipedWater} from './ages/serving';
import type {Game} from './sim';
import {livestockCrowding} from './livestockCrowding';
import {cisternsOf,cisternStored} from './cisterns';
/** Water quality: how fouled a society's drinking water is. A pure read of live state (no new save field).
 * Open river and lake banks are fouled by animals that stand at them and by crowded people and pens; a finished well
 * and, better, a cistern that holds water are covered sources and cut the effect. The number (0 clean .. 1 foul) feeds
 * healthRisk's water term next to scarcity, so it raises illness and nothing else. Tunable guesses, not medicine. */
export const WATER_QUALITY_RULES={
 /** An animal this close to open water (metres, ring-sampled) fouls it. */
 bankReach:14,
 /** Animals at open water at which that term saturates. */
 foulingAnimals:8,
 peopleStart:.9,peopleFull:1.4,pensStart:.8,pensFull:1.3,
 weights:{animals:.55,people:.3,pens:.2},
 /** Share of the effect removed by a covered source: a finished well, or a cistern that holds water. */
 wellProtection:.55,cisternProtection:.8,cisternMinLiters:200,
} as const;
const clamp=(n:number,a=0,b=1)=>Math.max(a,Math.min(b,n)),ramp=(v:number,a:number,b:number)=>clamp((v-a)/(b-a));
function openWaterNear(g:Game,x:number,z:number,r:number){
 for(const d of [r*.5,r])for(let i=0;i<8;i++){const a=i*Math.PI/4,px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d;if(g.withinWorld(px,pz,1)&&g.height(px,pz)<g.waterAt(px,pz)+.15)return true;}
 return false;
}
export type WaterQuality={contamination:number;animalsAtWater:number;peopleCrowding:number;penCrowding:number;protection:number;source:'open'|'well'|'cistern';factors:string[]};
export function waterQuality(g:Game,team=0):WaterQuality{
 const R=WATER_QUALITY_RULES,people=g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner&&u.type!=='leader').length;
 const peopleCrowding=ramp(people/Math.max(1,g.popCap(team)),R.peopleStart,R.peopleFull);
 const penCrowding=ramp(livestockCrowding(g,team),R.pensStart,R.pensFull);
 let atWater=0;for(const a of g.state.livestock??[])if(a.team===team&&a.hp>0&&a.ledBy===undefined&&openWaterNear(g,a.x,a.z,R.bankReach))atWater++;
 const animals=clamp(atWater/R.foulingAnimals);
 const hasCistern=cisternsOf(g,team).some(b=>cisternStored(b)>=R.cisternMinLiters),hasWell=g.state.buildings.some(b=>b.team===team&&b.type==='well'&&b.hp>0&&g.finished(b));
 const protection=hasCistern?R.cisternProtection:hasWell?R.wellProtection:0;
 const raw=R.weights.animals*animals+R.weights.people*peopleCrowding+R.weights.pens*penCrowding;
 const foul=filth(g,team),contamination=clamp(clamp(raw)*(1-protection)*pipedWater(g,team)+foul*DRAINS.foul);
 const factors:string[]=[];if(foul>.15)factors.push('The town has outgrown its drains');if(contamination>.15){if(animals>.3)factors.push('Animals foul the water');if(peopleCrowding>.3||penCrowding>.3)factors.push('Crowding fouls the water');}
 return{contamination,animalsAtWater:atWater,peopleCrowding,penCrowding,protection,source:hasCistern?'cistern':hasWell?'well':'open',factors};
}
