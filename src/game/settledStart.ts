import {collectedWaterDemand} from './survivalNeeds';
import {foodDemand,reserveSeconds} from './settlement';
import {receiveFood} from './pantry';
/** Begin where you like: a world whose peoples already have towns, at an age you choose, beside neighbours who are level, behind, ahead or mixed. It can also end at an age you choose. */
import {FACED_HP,fabricStrength} from './buildingFabric';
import type {Game} from './sim';
import {isRivalTeam} from './factions';
import {defenderWorth} from './fieldIntel';
import {lastWorldAge} from './ladder/industry';
import {beginRaiderLife} from './raiderLife';
import {labTown} from './testTown';
import {faunaAvailableAt,faunaSpec} from './fauna';
import {penAnimals} from './husbandry';
import {penHousingCapacity} from './penGeometry';
import {herdMaturity,herdRules} from './animalSpecies';
import {knownCoastalLaunchSites} from './coastalStrategy';
import {openWater} from './waterNavigation';
import {ensureNaval} from './navalPorts';
import {siteOf} from './sea/harbour';
import {methodsOn} from './methods/state';
import {clothe,handDown} from './methods/handDown';
export {clothe};

export const OTHERS=['same','behind','mixed','ahead'] as const;
export type Others=typeof OTHERS[number];
export const OTHERS_WORD:Record<Others,string>={same:'Level with you',behind:'Behind you',mixed:'Mixed',ahead:'Ahead of you'};
export type SettledRequest={startAge?:number;others?:Others;lastAge?:number;/** live as a raider band among settled peoples */raiders?:boolean};
/** How old the way of life of one neighbour is. */
export function neighbourAge(seed:number,team:number,start:number,others:Others,last:number){
 const r=((Math.imul(seed^team*7919,0x45d9f3b)>>>8)%1000)/1000,d=others==='behind'?-1-Math.round(r):others==='ahead'?1:others==='mixed'?Math.floor(r*4)-2:0;return Math.max(0,Math.min(last,start+d));
}
/** Everything their forebears worked out by then. */
function knowing(g:Game,team:number,age:number){
 const t=g.tribe(team);t.age=age;if(team===0)g.state.age=age;if(age<1)return;t.cultivated=['grain','pulses','tubers'];t.cropTrial=undefined;t.seeds=Math.max(t.seeds??0,120);(t as {footLoads?:number}).footLoads=age>1?400:80; // baskets and pack frames are no news to them
 if(methodsOn(g))handDown(g,team,age); // the book of what a people knows is otherwise opened on the first day, after this, and empty
}
/** Their pen is not empty either: a small herd that breeds, and from the age of stables one that carries. */
export function herdFor(g:Game,team:number){
 const pen=g.state.buildings.find(b=>b.team===team&&b.type==='pen'&&b.hp>0&&g.finished(b));if(!pen||penAnimals(g,pen.id).length)return 0;
 const stable=g.state.buildings.some(b=>b.team===team&&b.type==='stables'&&b.hp>0),kind=stable?(['cattle','donkey'] as const)[(g.state.seed+team)%2]:'goat' as const,rules=herdRules(kind),n=Math.min(5,Math.floor(penHousingCapacity(pen)/rules.places)),hp=kind==='goat'?2:6;
 for(let i=0;i<n;i++){const x=pen.x+(i%3-1)*pen.w*.2,z=pen.z+(Math.floor(i/3)-.5)*pen.d*.25;(g.state.livestock??=[]).push({id:g.id(),species:kind,x,y:g.height(x,z),z,facing:i,vx:0,vz:0,wanderT:i,fly:0,hp,maxHp:hp,scale:1,adultScale:1,team,pen:pen.id,sex:i%3?'female':'male',born:g.state.time-herdMaturity(kind,g.state),tamedAt:g.state.time,hunger:5,milk:0,pregnancy:0});}
 return n;
}
/** A town that stands at such an age was not built in a day: the middle is new and high, the edge older and lower. */
export const TOWN_FLOORS:readonly (readonly [number,number])[]=[[1,1],[1,1],[1,2],[1,2],[1,3],[1,4],[2,5],[2,7],[3,8],[3,9],[3,8]];
export function growTown(g:Game,team:number,age:number){
 const hall=g.campOf(team),own=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&g.finished(b)),reach=Math.max(1,...own.filter(b=>b.type==='house').map(b=>Math.hypot(b.x-hall.x,b.z-hall.z))),[low,high]=TOWN_FLOORS[Math.min(TOWN_FLOORS.length-1,age)];
 for(const b of own){
  const r=((Math.imul(b.id^g.state.seed,0x9e3779b1)>>>9)%1000)/1000,mid=1-Math.min(1,Math.hypot(b.x-hall.x,b.z-hall.z)/reach);
  if(b.fabric&&!b.fabric.upgrades.length&&!b.fabric.built.camp&&b.type!=='townhall'&&r>.55+.4*mid)b.fabric.built.era=Math.max(1,age-(r>.9?2:1));
  const tall=b.type==='house'?1:b.type==='townhall'?.9:TOWN_WORK.has(b.type)?.55:0;if(!tall||age<2)continue;
  const n=Math.max(1,Math.round((low+(high-low)*Math.min(1,mid*.75+((r*7.3)%1)*.45))*tall));if(n<=1)continue;b.storeys=n;
  if(n>3){b.faced=true;if(b.fabric)b.maxHp=fabricStrength(b,b.fabric);else b.maxHp=Math.round(b.maxHp*FACED_HP);b.hp=b.maxHp;}
 }
}
const TOWN_WORK=new Set<string>(['workshop','barracks','inn','guildHall','schoolhouse','university','weavingHall']);
/** From the classical age on a town with open water near has a dock already: its fathers sailed. */
const HARBOUR={age:3,reach:170} as const;
export function harbourFor(g:Game,team:number,age:number):boolean{
 if(age<HARBOUR.age||g.state.buildings.some(b=>b.team===team&&b.type==='dock'))return false;const home=g.campOf(team),seen=g.revealMap;g.revealMap=true;
 try{// where big ships are to lie, deep water beside the quay is worth a longer walk to town
  const deep=(s:{x:number;z:number})=>age<6?0:Math.min(2.6,siteOf(g,s).depth.deepQuay),site=knownCoastalLaunchSites(g,team,(x,z)=>Math.hypot(x-home.x,z-home.z)<HARBOUR.reach).filter(s=>openWater(g,s.launch)).slice(0,16).map((s,i)=>({s,v:deep(s)-i*.04})).sort((p,q)=>q.v-p.v)[0]?.s;if(!site)return false;
  const b=g.makeBld('dock',site.x,site.z,team);b.build=1;b.hp=b.maxHp;delete b.plannedCost;g.state.buildings.push(b);
  // the port grew with the town: a landing stage, then a breakwater, and from the age of the cog a slipway to build on
  const at={builtAt:g.state.time};ensureNaval(g).ports.push({dockId:b.id,team,works:{jetty:{...at},...(age>=4?{breakwater:{...at},slipway:{...at}}:{}),...(age>=6?{deepQuay:{...at},crane:{...at},dredge:{...at}}:{})}});return true;}finally{g.revealMap=seen;}
}
/** From the age of steam a town prints: a shop near its hall, and paper for the first years. */
export function printerFor(g:Game,team:number,age:number):boolean{
 const h=g.campOf(team);if(age<6||!h||g.state.buildings.some(b=>b.team===team&&b.type==='printShop'))return false;
 const at=g.findDryFoundation('printShop',h.x,h.z,140);if(!at)return false;const b=g.makeBld('printShop',at.x,at.z,team);b.build=1;b.hp=b.maxHp;delete b.plannedCost;g.state.buildings.push(b);
 const items=g.tribe(team).items??={};items.paper=Math.max(items.paper??0,16);return true;
}
/** Beasts that died out long before are gone, and those that attack people do not graze at the edge of an old town. */
export function clearBeasts(g:Game,start:number){
 const towns=g.state.buildings.filter(b=>b.type==='townhall'&&b.hp>0&&(g.tribe(b.team)?.age??0)>=2);
 g.state.wildlife=g.state.wildlife.filter(c=>{const f=faunaSpec(c.species);if(!f)return true;if(!faunaAvailableAt(c.species,start))return false;return f.temper!=='aggressive'||!towns.some(t=>Math.hypot(t.x-c.x,t.z-c.z)<190);});
}
/** A town that has stood for generations has bread till its harvest and full water jars, whoever lives in it. */
export const LARDER={/** share of a year until the first harvest is home */food:.65,water:1500} as const;
export function provision(g:Game,team:number){
 const t=g.tribe(team),want=LARDER.food*(g.state.yearLength??1800);for(let i=0;i<4;i++){const short=want-reserveSeconds(g,team);if(short<20)break;receiveFood(g,team,Math.ceil(short*Math.max(.055,foodDemand(g,team))));}
 // a third of the grown-ups have lived in such houses and can build another: nobody goes back to straw
 const home=g.state.buildings.find(b=>b.team===team&&b.type==='house'&&b.hp>0&&g.finished(b));if(home)for(const u of g.state.units)if(u.team===team&&u.type==='worker'&&u.hp>0&&u.id%3===0)u.housingSkill={version:1,sourceHouseId:home.id,originTeam:team,demonstratedAt:g.state.time};
 if(t.survival)t.survival.waterLiters=Math.max(t.survival.waterLiters,collectedWaterDemand(g,team)*LARDER.water);
}
/** They know the land their fathers farmed and hunted: the farther, the later the age. */
export const homeland=(age:number)=>62+age*8;
function knowsHomeland(g:Game,team:number,age:number){
 const h=g.campOf(team),r=homeland(age);if(!h)return;
 if(team===0){g.stampVision(h.x,h.z,r,1);return;}
 const size=g.world.size,step=size/32,list=g.state.rivalKnowledge??=[],own=list.find(m=>m.team===team)??(list.push({team,cells:[]}),list[list.length-1]),cells=new Set(own.cells);
 for(let i=0;i<32;i++)for(let j=0;j<32;j++)if(Math.hypot(-size/2+(i+.5)*step-h.x,-size/2+(j+.5)*step-h.z)<=r)cells.add(j*32+i);
 own.cells=[...cells].sort((a,b)=>a-b);
}
export function settleWorld(g:Game,q:SettledRequest){
 const top=lastWorldAge(g.state),last=q.lastAge===undefined?top:Math.max(1,Math.min(top,q.lastAge));if(last<top)g.state.lastAge=last;else delete g.state.lastAge;
 const start=Math.max(q.raiders?1:0,Math.min(last,Math.floor(q.startAge??0))),others=q.others??'same';
 if(q.raiders){knowing(g,0,start);beginRaiderLife(g);}
 else if(start>0){knowing(g,0,start);labTown(g,start,0,true);growTown(g,0,start);herdFor(g,0);clothe(g,0,start);provision(g,0);knowsHomeland(g,0,start);g.state.founding=false;g.state.placing=null;}
 for(const t of g.state.tribes){if(!isRivalTeam(t.id)||!t.alive)continue;const age=neighbourAge(g.state.seed,t.id,start,others,last);if(age<1)continue;knowing(g,t.id,age);labTown(g,age,t.id,true);growTown(g,t.id,age);herdFor(g,t.id);clothe(g,t.id,age);provision(g,t.id);knowsHomeland(g,t.id,age);}
 g.state.walkDirty=true;g.rebuildWalk();g.workBoard.reset();
 if(start>1)clearBeasts(g,start);
 for(const t of g.state.tribes)if(t.alive&&t.id!==3&&t.age>=HARBOUR.age&&!(t.id===0&&q.raiders)){harbourFor(g,t.id,t.age);printerFor(g,t.id,t.age);}
 g.state.walkDirty=true;g.rebuildWalk();g.workBoard.reset();
}
