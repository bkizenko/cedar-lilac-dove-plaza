import {clearWildPlantStanding} from './ecology';
import type {Game} from './sim';
import type {BldType} from './types';
import {crop} from './settlement';
import {BUILDINGS} from './constants';
import type {ItemStock} from './production';
import {receiveFood} from './pantry';

/** World tools only: a whole town of the chosen age, so that every age can be tried and not only the first. Plain gifts, never used by play itself. */
/** Goods by the age that first makes them: what its workshops use, sell and fight with. */
export const LAB_GOODS:readonly ItemStock[]=[
 {clay:60,plantFibre:60,cordage:30,flint:30,charcoal:20},{arrows:120,rawHide:30,leather:30,rawWool:40,coins:40,bronzeBlade:8,cloth:20,charcoal:40},{nails:40,ironBlade:12,saltLoaf:20,broadcloth:10},{marble:20,silver:12,lead:20,tablet:6},
 {heavyPlough:4,steelBlade:12,glassPane:10,alum:10,ink:6},{gunpowder:120,sulphur:30,saltpetre:30,cotton:40,mercury:8,coal:80},
 {coal:160,coke:60,pigIron:40,steel:40,brick:80,rifle:40,fieldGun:4,steamEngine:4,guano:20},{steel:120,copperWire:80,dynamo:4,crudeOil:60,motorFuel:80,fertiliser:20,engineSet:8,shell:60,tank:3,aeroplane:3,tractor:3,reaper:2},
 {uraniumOre:20,fuelRod:8,rocket:4},{microchip:60,robot:6,livingSoil:10},{solarPanel:20,battery:20,airTank:20,starship:1},
];
/** Lines, ground works and what must stand at water or on ore are left to the player's own hand. */
const BY_HAND:ReadonlySet<string>=new Set(['palisade','gate','trench','moat','stonewall','canal','aqueduct','bridge','cornerstone','cairn','grove','dome','airWorks','iceWorks','growHouse','closedGarden']);
/** What any people lives by. */
const PLAIN:ReadonlySet<string>=new Set(['warehouse','farm','pen','hearth','well','workshop','forge','barracks','market','temple','granary','watermill','windmill','stables']);
export type LabTown={built:string[];/** no room or no fit ground */left:string[];people:number};
export function labGoods(g:Game,age:number,team=0){
 const t=g.tribe(team),items=(t.items??={}) as Record<string,number>;
 receiveFood(g,team,500);t.wood+=600;t.stone+=600;t.copper+=120;t.iron+=60+60*age;
 for(let a=0;a<=Math.min(age,LAB_GOODS.length-1);a++)for(const [k,n] of Object.entries(LAB_GOODS[a]))items[k]=Math.max(items[k]??0,n);
}
/** One of each building this age and the last ones know, finished, round the hall; homes and people enough to work them. */
export function labTown(g:Game,age=g.tribe(0).age,team=0,/** a plain town: homes and what the age lives by */plain=false):LabTown{
 const out:LabTown={built:[],left:[],people:0},t=g.tribe(team),home=g.state.buildings.find(b=>b.team===team&&b.type==='townhall'&&b.hp>0)??g.campOf(team);
 Object.assign(t,{wood:t.wood+4000,stone:t.stone+4000,iron:t.iron+800,copper:t.copper+400});labGoods(g,age,team);
 const seen=g.revealMap;g.revealMap=true;g.updateVision(0);// the ground is looked at as if already walked
 const have=(k:string)=>g.state.buildings.filter(b=>b.team===team&&b.type===k&&b.hp>0).length;
 const wanted=(Object.keys(BUILDINGS) as BldType[]).filter(k=>(!plain||PLAIN.has(k))&&!BY_HAND.has(k)&&BUILDINGS[k].age<=age&&(plain||BUILDINGS[k].age>=age-1||['warehouse','workshop','forge','barracks','well','market','temple','university','stables'].includes(k)))
  .sort((a,b)=>BUILDINGS[a].age-BUILDINGS[b].age||BUILDINGS[b].w*BUILDINGS[b].d-BUILDINGS[a].w*BUILDINGS[a].d);
 const list:BldType[]=[...(have('townhall')?[]:['townhall' as BldType]),...Array.from({length:Math.max(0,(plain?5+age:10+age*2)-have('house')-have('hut'))},()=>'house' as BldType),...wanted.filter(k=>!have(k)),...(plain&&age>0?Array.from({length:Math.min(9,1+age)},()=>'farm' as BldType):[])/* land enough for most of its bread */];
 for(const k of list){if(put(k))out.built.push(k);else out.left.push(k);}
 g.state.walkDirty=true;g.rebuildWalk();
 const need=Math.max(0,Math.min(plain?14+age*5:30+age*8,g.popCap(team))-g.popNow(team)),hall=g.state.buildings.find(b=>b.team===team&&b.type==='townhall'&&b.hp>0);
 for(let i=0;i<need*12&&out.people<need;i++){const a=i*2.4,r=8+Math.sqrt(i)*2.2,at={x:home.x+Math.cos(a)*r,z:home.z+Math.sin(a)*r};if(!g.walkable(at.x,at.z))continue;const u=g.spawnUnit('worker',at.x,at.z,team);u.maturesAt=0;if(hall)u.homeHall=hall.id;out.people++;}
 g.revealMap=seen;g.workBoard.reset();g.updateVision(0);return out;
 function put(k:BldType):boolean{
  const step=3,d=BUILDINGS[k],home1=k==='house',ask:BldType=home1?'hut':k;
  for(let r=Math.max(9,d.w);r<=150;r+=step)for(let i=0,n=Math.ceil(r*6.283/6);i<n;i++){const a=i/n*6.283+r,x=Math.round(home.x+Math.cos(a)*r),z=Math.round(home.z+Math.sin(a)*r);
   if(!g.withinWorld(x,z,8)||g.placementIssue(ask,x,z,team)!==null||home1&&[[3,0],[-3,0],[0,3],[0,-3]].some(([p,q])=>g.placementIssue(ask,x+p,z+q,team)!==null))continue;
   const b=g.makeBld(k,x,z,team);b.build=1;b.hp=b.maxHp;delete b.plannedCost;if(k==='farm'){b.cropType='grain';crop(g,b);}for(const n of [...g.state.trees,...g.state.stones,...g.state.forage])if(n.amount>0&&Math.abs(n.x-x)<d.w/2+1.5&&Math.abs(n.z-z)<d.d/2+1.5){if(n.kind==='forage')clearWildPlantStanding(g,n);else n.amount=0;}g.state.buildings.push(b);g.state.walkDirty=true;g.rebuildWalk();return true;}
  return false;
 }
}
