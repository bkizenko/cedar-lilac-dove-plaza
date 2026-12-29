/** Goods of the ages after steam that peoples trade, and what each people keeps for itself. Leaf rows; the amounts follow what stands in its land. */
import type {Game} from '../sim';
type Row={worth:number;lot:number;maxLot:number;name:string};
export const FUTURE_GOODS={
 crudeOil:{worth:2.6,lot:4,maxLot:24,name:'Crude oil'},motorFuel:{worth:4.4,lot:2,maxLot:18,name:'Motor fuel'},fertiliser:{worth:2.2,lot:4,maxLot:24,name:'Fertiliser'},
 shell:{worth:5,lot:2,maxLot:12,name:'Shells'},uraniumOre:{worth:5,lot:2,maxLot:16,name:'Uranium ore'},fuelRod:{worth:26,lot:1,maxLot:3,name:'Fuel rods'},
 microchip:{worth:16,lot:1,maxLot:8,name:'Chips'},solarPanel:{worth:18,lot:1,maxLot:4,name:'Solar panels'},battery:{worth:12,lot:1,maxLot:4,name:'Batteries'},
} as const satisfies Record<string,Row>;
export type FutureGood=keyof typeof FUTURE_GOODS;
export const FUTURE_GOOD_KINDS=Object.keys(FUTURE_GOODS) as FutureGood[];
export const isFutureGood=(k:string):k is FutureGood=>Object.hasOwn(FUTURE_GOODS,k);
/** The age from which a people has any use for it. */
const FROM:Record<FutureGood,number>={crudeOil:7,motorFuel:7,fertiliser:7,shell:7,uraniumOre:8,fuelRod:7,microchip:8,solarPanel:9,battery:9};
export const futureGoodUsable=(g:Game,team:number,k:FutureGood)=>g.state.ladderG===1&&(g.tribe(team)?.age??0)>=FROM[k];
/** What a people keeps back and asks for: enough for the works, engines and fields it has. The player sets no reserve, as with every other good. */
export function futureReserve(g:Game,team:number,k:FutureGood):number{
 if(team===0||!futureGoodUsable(g,team,k))return 0;
 let n=0;const has:Record<string,number>={};for(const b of g.state.buildings)if(b.team===team&&b.hp>0)has[b.type]=(has[b.type]??0)+1;
 const it=(g.tribe(team).items??{}) as Record<string,number|undefined>,h=(t:string)=>has[t]??0;
 switch(k){
  case 'crudeOil':n=h('refinery')*16;break;
  case 'motorFuel':n=6*(it.tank??0)+4*(it.aeroplane??0)+4*(it.engineSet??0)+4*(it.tractor??0)+h('airfield')*8+h('airport')*10+h('rocketBase')*10;for(const u of g.state.units)if(u.team===team&&u.hp>0&&u.type==='tank')n+=6;break;
  case 'fertiliser':n=Math.min(48,h('farm')*3);break;
  case 'shell':n=h('airfield')*8+h('arsenal')*4;break;
  case 'uraniumOre':n=h('enrichmentWorks')*16;break;
  case 'fuelRod':n=h('reactor')*3;break;
  case 'microchip':n=h('dataHall')*3+h('robotWorks')*4+h('panelWorks')*2+h('spaceport')*8;break;
  case 'solarPanel':n=h('solarField')*4+h('spaceport')*4;break;
  case 'battery':n=h('batteryHouse')*4;break;
 }
 return n;
}
/** Room each thing takes in a store, in litres. */
export const FUTURE_LITERS={crudeOil:4,motorFuel:3,fertiliser:2,engineSet:50,shell:2,tank:110,reaper:60,tractor:110,aeroplane:110,uraniumOre:4,fuelRod:4,spentFuel:4,bombCore:6,warhead:30,rocket:90,microchip:.2,robot:40,livingSoil:6,solarPanel:8,battery:8,starship:300,duskglass:1,airTank:8} as const;
