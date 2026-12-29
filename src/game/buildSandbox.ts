import {followBuildings} from './movedBuilding';
import {Game} from './sim';
import {ensureForcesState} from './forces/index';
import {storeysOf} from './forces/buildings';
import {routeCorridors,roadSurfaced,touchRoutes,type RouteWearState} from './routeWear';
import {buildSkins} from './skinState';
import {PEOPLES,DEFAULT_PEOPLE_SKIN_ID} from './peoples';
import {commitEraUpgrade,newBuildingFabric} from './buildingFabric';
import {growOption,dropGrowth} from './biggerTaller';
import {reservedPlot} from './plots';
import {MASONRY_RULES} from './masonry';
import {AGES} from './constants';
import type {Building,ResourceNode} from './types';
/** The ground behind /?sandbox=build: a few houses, twelve people and full stores on ground of your choice. Made by hand, so it opens in a moment.
 *  No rivals, animals, weather, hunger or saves: only drawing, and the people who build what was drawn. Everything placed goes through the game's own code.
 *  The map keeps the ordinary size, so ground, walking and building work on the same grids as in the game; the land is an island in the middle of it. */
export const BUILD_GROUND={size:1040,segs:256,land:125,water:.42,people:12} as const;
export const GROUNDS=['river','flat','slope','coast'] as const;
export type Ground=typeof GROUNDS[number];
export type BuildSettings={ground:Ground;age:number;people:string;/** what the houses standing at the start are made of */houses:'timber'|'stone';goods:'plenty'|'little'};
export const DEFAULT_BUILD:BuildSettings={ground:'river',age:2,people:DEFAULT_PEOPLE_SKIN_ID.slice(4),houses:'timber',goods:'plenty'};
const G=BUILD_GROUND,clamp=(v:number)=>Math.max(0,Math.min(1,v)),smooth=(v:number)=>{const t=clamp(v);return t*t*(3-2*t);},hill=(x:number,z:number,cx:number,cz:number,r:number,h:number)=>h*Math.exp(-((x-cx)**2+(z-cz)**2)/(r*r));
/** Settings from the page address; anything unknown falls back to the ordinary choice. */
export function readSettings(search:string):BuildSettings{
 const q=new URLSearchParams(search),D=DEFAULT_BUILD,one=<T extends string>(k:string,all:readonly T[],d:T)=>all.includes(q.get(k) as T)?q.get(k) as T:d,age=Number(q.get('age')??D.age);
 return{ground:one('ground',GROUNDS,D.ground),age:Number.isInteger(age)&&age>=0&&age<AGES.length?age:D.age,people:one('people',PEOPLES.map(p=>p.id as string),D.people),houses:one('houses',['timber','stone'] as const,D.houses),goods:one('goods',['plenty','little'] as const,D.goods)};
}
export const settingsQuery=(s:BuildSettings)=>`?sandbox=build&ground=${s.ground}&age=${s.age}&people=${s.people}&houses=${s.houses}&goods=${s.goods}`;
/** Middle of the river at this z. */
export const sandboxRiver=(z:number)=>46+9*Math.sin(z/27);
export function sandboxHeight(x:number,z:number,ground:Ground='river'){
 let y=G.water+3.2;
 if(ground==='slope')y+=16*smooth((-z+70)/150)+.6*Math.sin(x/23);
 else if(ground!=='flat')y+=.5*Math.sin(x/17)*Math.cos(z/21)+hill(x,z,-62,-48,30,13)+hill(x,z,-20,ground==='coast'?-90:70,26,8)+hill(x,z,92,30,28,9);
 if(ground==='river')y=G.water-1.6+(y-G.water+1.6)*smooth((Math.abs(x-sandboxRiver(z))-5)/7);
 if(ground==='coast')y=G.water-4+(y-G.water+4)*smooth((56+5*Math.sin(x/19)-z)/20);
 return y+(G.water-5-y)*clamp((Math.max(Math.abs(x),Math.abs(z))-G.land)/28);
}
export function buildGround(set:BuildSettings=DEFAULT_BUILD):Game{
 const g=new Game();g.testMode=true;g.reset(777,3);g.enterIsland();
 const n=G.segs+1,heights=new Float32Array(n*n);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++)heights[j*n+i]=sandboxHeight((i/G.segs-.5)*G.size,(j/G.segs-.5)*G.size,set.ground);
 const none={trees:[],stones:[],forage:[],fish:[],copper:[],iron:[],megaliths:[],dockSites:[],rivers:[],biomes:[]};
 g.world={...g.world,...none,size:G.size,segs:G.segs,heights,waterY:G.water,baseWaterY:G.water,islandR:G.land,camps:[{x:0,z:0,team:0}],features:[],waterBodies:[],waterfalls:[],waterHeights:undefined};
 g.sizeGrids();
 const s=g.state;
 for(const k of ['units','buildings','trees','stones','forage','copper','iron','fish','wildlife','projectiles','regions'] as const)s[k]=[];
 s.rivalMissions=[];s.campSites=[];for(const t of s.tribes)if(t.id!==0)Object.assign(t,{alive:false,thinkT:1e9});
 Object.assign(s,{autoWorkEnabled:false,fullAutonomy:undefined,conflict:'quiet',weather:'clear',time:300,nightWork:true});g.calamityT=1e9;
 ensureForcesState(s);(s as {routeWear?:RouteWearState}).routeWear={version:1,enabled:true,nextId:1,corridors:[]};
 Object.assign(g.tribe(0),{alive:true,cultivated:['grain','pulses','tubers']});
 const hall=g.makeBld('townhall',0,0,0);s.buildings.push(hall);
 for(const [x,z] of [[-22,6],[-20,-14],[18,-16],[14,22]])s.buildings.push(g.makeBld('house',x,z,0));
 for(const b of s.buildings){b.build=1;b.hp=b.maxHp;}
 let seed=11;const rand=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const node=(kind:'tree'|'stone',x:number,z:number):ResourceNode=>({kind,id:s.nextId++,x,z,y:g.height(x,z),amount:32,maxAmt:32,regenT:0,scale:.85+rand()*.35,rich:1} as ResourceNode);
 for(let i=0;i<150;i++){const x=(rand()-.5)*220,z=(rand()-.5)*220;if(Math.hypot(x,z)<44||g.height(x,z)<G.water+1.5||rand()<.45&&x>-40)continue;(i%19?s.trees:s.stones).push(node(i%19?'tree':'stone',x,z));}
 for(let i=0;i<G.people;i++){const u=g.spawnUnit('worker',-8+(i%6)*3,12+Math.floor(i/6)*3,0);u.homeHall=hall.id;u.order='idle';}
 g.vision.fill(2);g.territory.fill(255);applyLook(g,set);stock(g,set,true);s.walkDirty=true;g.rebuildWalk();s.paused=false;
 return g;
}
/** Age, people and what the houses are made of, changed on the ground that is open now. What was drawn stays. */
export function applyLook(g:Game,set:BuildSettings){
 const s=g.state,t=g.tribe(0);s.age=t.age=set.age;if(set.age>=2)t.ironMetallurgyVersion=1;
 s.skins=buildSkins(s.seed,s.tribes.length,{mode:'preset',skinId:`civ:${set.people}`},true) as typeof s.skins;
 for(const b of s.buildings){if(b.hp<=0)continue;if(b.type==='house')face(b,set.houses==='stone');
  if(b.fabric&&!b.fabric.upgrades.length||!b.fabric&&['house','townhall'].includes(b.type))b.fabric=newBuildingFabric(set.age,b.faced?b.maxHp/(1+MASONRY_RULES.faceHpFraction):b.maxHp);}
}
function face(b:Building,on:boolean){if(!!b.faced===on)return;const k=1+MASONRY_RULES.faceHpFraction;b.maxHp=Math.round(on?b.maxHp*k:b.maxHp/k);b.hp=b.maxHp;if(on)b.faced=true;else delete b.faced;}
/** Fed people and quiet days, again and again. Plenty also keeps the stores full; little is given once, so running short can be tried. */
export function stock(g:Game,set:BuildSettings,first=false){
 const t=g.tribe(0),rich=set.goods==='plenty',n=rich?3000:120;
 if(rich||first)Object.assign(t,{wood:n,stone:n,seeds:n,copper:rich?300:0,iron:rich?300:0,items:rich?{...t.items,dressedStone:400,lime:400,plantFibre:400}:{}});
 Object.assign(t,{food:3000,foodLots:{provisions:3000}});if(t.survival)t.survival.waterLiters=3000;
 Object.assign(g.state,{visitorTimer:1000,weather:'clear',weatherT:10000,raidT:10000,birthT:10000});
 for(const u of g.state.units)if(u.team===0){u.hunger=0;if(u.hp>0)u.hp=u.maxHp;}
}
/** Everything begun or planned stands finished at once: sites, wider buildings, new floors, roads. */
export function finishAll(g:Game){
 const s=g.state;let done=0;
 for(const b of s.buildings){if(b.hp<=0||b.team!==0)continue;
  if(b.build<1){b.build=1;b.hp=b.maxHp;delete b.plannedCost;delete b.sitePreparation;done++;
   const clear=(n:ResourceNode)=>Math.abs(n.x-b.x)>=b.w/2+.8||Math.abs(n.z-b.z)>=b.d/2+.8;s.trees=s.trees.filter(clear);s.stones=s.stones.filter(clear);}
  if(b.growWish){const o=growOption(g,b,b.growWish.kind,0);for(const n of o.clear)n.amount=0;if(o.run?.()){dropGrowth(g,b);done++;}}
  if(b.expansion){const e=reservedPlot(b);b.x=e.x;b.z=e.z;b.w=e.w;b.d=e.d;delete b.expansion;followBuildings(g.state,b.id);done++;}
  if(b.frameJob){if(b.frameJob==='raise')b.storeys=storeysOf(b)+1;else b.braced=true;delete b.frameJob;delete b.repair;done++;}
  const p=b.renovation,maker=p&&(s.units.find(u=>u.id===p.actorId)??s.units.find(u=>u.team===0&&u.hp>0&&u.housingWorkId===undefined));
  if(p?.paid&&p.eraChange&&maker){ // a home's new floor or wing goes in through the game's own last step
   p.actorId=maker.id;p.progress=p.duration;p.delivered={...p.quote};
   if(commitEraUpgrade(g,b,p,maker.id)===null){delete b.planPaused;delete maker.housingWorkId;delete maker.buildOrder;maker.node=null;maker.order='idle';done++;}
  }
 }
 for(const c of routeCorridors(g))if(c.surface&&!roadSurfaced(c)){c.surface.progress=c.surface.need;done++;}
 if(done){touchRoutes(g);for(const u of s.units)if(u.order==='build'&&u.housingWorkId===undefined||u.roadWorkId!==undefined){u.order='idle';u.node=null;delete u.roadWorkId;delete u.buildOrder;}
  s.walkDirty=true;g.rebuildWalk();}
 return done;
}
/** A few lines to paste into a message: the address that opens the same ground, and what was put on it. */
export function describeBuild(g:Game,set:BuildSettings,base:string,view:{x:number;z:number;dist:number;yaw:number;pitch:number}){
 const r=Math.round,by=new Map<string,Building[]>();for(const b of g.state.buildings)if(b.hp>0&&b.team===0)by.set(b.type,[...(by.get(b.type)??[]),b]);
 const one=(b:Building)=>`${r(b.x)},${r(b.z)} ${r(b.w)}x${r(b.d)}${b.type==='gate'&&b.gateFacing?' '+b.gateFacing:''}${storeysOf(b)>1?` ${storeysOf(b)} floors`:''}${b.faced?' stone':''}${b.build<1?' planned':''}`;
 const lines=[...by].map(([type,list])=>{const wall=['palisade','stonewall'].includes(type),x=list.map(b=>b.x),z=list.map(b=>b.z);
  return `${type} ${list.length}: ${wall?`from ${r(Math.min(...x))},${r(Math.min(...z))} to ${r(Math.max(...x))},${r(Math.max(...z))}`:list.slice(-8).map(one).join('; ')+(list.length>8?' …':'')}`;});
 for(const c of routeCorridors(g))if(c.surface)lines.push(`road ${r(c.len)} m: ${r(c.ax)},${r(c.az)} to ${r(c.bx)},${r(c.bz)}${roadSurfaced(c)?'':' planned'}`);
 return [`Hearthwild build sandbox`,base+settingsQuery(set),`view ${r(view.x)},${r(view.z)} distance ${r(view.dist)} turn ${view.yaw.toFixed(2)} tilt ${view.pitch.toFixed(2)}`,...lines,...(g.state.placeIssue?[`refused: ${g.state.placeIssue}`]:[]),...(g.state.banner?[`last message: ${g.state.banner}`]:[])].join('\n');
}
