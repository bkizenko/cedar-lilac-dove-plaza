/** THE LANDS BEYOND THE EDGE. Nobody comes ashore because a clock has struck. Four countries lie past the four sides of the map, each with people, fields, a store and neighbours of
 *  its own, reckoned once a season in a few numbers: the harvest is good or bad, families grow, the land fills up, the hungry fall on the next country, somebody loses. When life there gets
 *  hard, some leave, and those who leave are gone from there, so it eases again. They go where there is room, and sooner where people are known to live well.
 *  Many come after a great famine or a lost war, few in good years; a rich coast draws traders and younger sons even then. */
import type {ArrivalKind,RumourSide} from './schema';
import {RUMOUR_SIDES} from './schema';
import {rains} from './seasons';
import {hash32,makeRng,clamp01} from '../rulerCore';
export type Country={side:RumourSide;/** how many the land feeds */land:number;people:number;/** years of food put by */store:number;/** seasons since they lost a war, 0 = none */beaten:number};
export type Abroad={v:1;season:number;lands:Country[]};
export const ABROAD={/** a family's growth in a good season */growth:.018,/** harvest of a year against need, worst and best */harvest:[.55,1.42],/** a whole region shares part of its weather */shared:.6,/** least and most who set out together */party:[9,34],/** share who go when things are at their worst */go:.2,
 /** below this nobody leaves */stir:.3,/** too few to send anybody */few:40,/** seasons before word of a new land has got round */from:9} as const;
export type Leaving={side:RumourSide;kind:ArrivalKind;why:'hunger'|'war'|'crowding'|'riches';people:number};
export function newAbroad(seed:number):Abroad{return{v:1,season:0,lands:RUMOUR_SIDES.map(side=>{const r=makeRng(hash32(seed,'abroad',side)),land=70+Math.floor(r()*110);return{side,land,people:Math.round(land*(.72+r()*.3)),store:.2+r()*.5,beaten:0};})};}
/** The harvest of one country in one year, against what it needs when full. */
export function harvestAbroad(seed:number,side:RumourSide,year:number){const [lo,hi]=ABROAD.harvest,a=(rains(seed,year)+1)/2,b=makeRng(hash32(seed,'abroad:field',side,year))();return lo+(hi-lo)*(ABROAD.shared*a+(1-ABROAD.shared)*b);}
/** One season over there. `draw` 0..1: how good this land looks from outside (room, stores, fame). Returns those who set out, if any. Mutates `A`. */
export function seasonAbroad(A:Abroad,seed:number,draw:number,open:boolean,coastal:boolean):Leaving|null{
 A.season++;const year=Math.floor(A.season/4),quarter=A.season%4,r=makeRng(hash32(seed,'abroad:season',A.season));
 for(const c of A.lands){
  if(quarter===3)c.store=Math.min(1.2,c.store+harvestAbroad(seed,c.side,year)*c.land/Math.max(1,c.people)); // the year's crop comes in once
  c.store-=.25;const fed=c.store>0;
  c.people=Math.max(12,c.people*(fed?1+ABROAD.growth*(1.35-c.people/c.land):1-.035));if(c.store<0)c.store=0;if(c.beaten>0&&++c.beaten>6)c.beaten=0;}
 // the hungry and the crowded take from the weaker next door
 const strong=[...A.lands].sort((a,b)=>b.people-a.people),raider=strong.find(c=>(c.store<.05||c.people>c.land*1.02)&&!c.beaten);
 if(raider&&r()<.22){const prey=A.lands.filter(c=>c!==raider&&!c.beaten&&c.people<raider.people*1.1).sort((a,b)=>b.store-a.store)[0];if(prey){const got=prey.store*.5;prey.store-=got;raider.store+=got*prey.people/raider.people;prey.people*=.93;raider.people*=.97;prey.beaten=1;}}
 if(!open||A.season<ABROAD.from)return null;
 let best:{c:Country;why:Leaving['why'];force:number}|null=null;
 for(const c of A.lands){if(c.people<ABROAD.few)continue;const causes:[Leaving['why'],number][]=[['hunger',clamp01((.12-c.store)/.12)],['war',c.beaten===1?.95:c.beaten?.35:0],['crowding',clamp01((c.people/c.land-.98)/.14)],['riches',Math.max(0,draw-.55)*.9]];
  for(const [why,x] of causes){const force=x*(.55+.45*draw);if(!best||force>best.force)best={c,why,force};}}
 if(!best||best.force<ABROAD.stir||r()>best.force*.55)return null;
 const {c,why,force}=best,n=Math.round(Math.max(ABROAD.party[0],Math.min(ABROAD.party[1],c.people*ABROAD.go*force*(why==='riches'?.5:1))));c.people=Math.max(12,c.people-n*1.6); // not all who set out arrive
 const x=r(),kind:ArrivalKind=why==='war'?'exiles':why==='riches'?(coastal&&x<.6?'tradersPost':'veteransColony'):why==='crowding'?(x<.3&&coastal?'seaRaiders':x<.6?'veteransColony':'landSeekers'):x<.18&&coastal?'seaRaiders':'landSeekers';
 return{side:c.side,kind,why,people:n};
}
export function repairAbroad(raw:unknown):Abroad|undefined{
 const a=raw as Abroad,fin=(n:unknown,lo:number,hi:number)=>typeof n==='number'&&Number.isFinite(n)&&n>=lo&&n<=hi;
 return a&&a.v===1&&fin(a.season,0,1e7)&&Array.isArray(a.lands)&&a.lands.length===4&&a.lands.every((c,i)=>c&&c.side===RUMOUR_SIDES[i]&&fin(c.land,10,1e4)&&fin(c.people,0,1e5)&&fin(c.store,-1,10)&&fin(c.beaten,0,100))?{v:1,season:Math.floor(a.season),lands:a.lands.map(c=>({side:c.side,land:c.land,people:c.people,store:c.store,beaten:c.beaten}))}:undefined;
}
