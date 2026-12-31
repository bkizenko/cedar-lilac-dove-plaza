import {layoutPiers} from './bridgeSpans';
import type {BridgeSpan} from './transport';
import {Game} from './sim';
import {AGE_STAT,UNITS} from './constants';
import {ensureForcesState} from './forces/index';
import {buildSkins} from './skinState';
import {DEFAULT_PEOPLE_SKIN_ID} from './peoples';
import {newBuildingFabric} from './buildingFabric';
import {commanderOf,COMMANDER_RULES,promoteCommander} from './commanders';
import {raiseLeader,rulerChoice,tickCompanies} from './company/life';
import {assignCompanies,blowWatch,enableCombatDoctrine,suitedFormation} from './combatDoctrine';
import {declareSocietyHostility} from './societyRelations';
import {dismissHost,fighter,marchAsHost,strength} from './battle';
import {clearFled,fledFrom,leavingField} from './fieldStep';
import {highGround,holdHeights,leaveHeights} from './heed';
import {createRaidPlan} from './raidIntent';
import {QUIVER_RULES,bowman,gunner} from './arms/quiver';
import {putPile} from './arms/piles';
import {pressOn} from './fieldPress';
import {tuneCombat,type CombatTuning} from './combatTuning';
import {FORMATION_RULES} from './formations';
import {ageOfShip,bringFleets,crewOf,fleetOrders,isShipKind,lostAtSea,mostShips,SHIP_KINDS,shipKindOf,shipName,shipSays,tickFleets,type ShipKind} from './battleSea';
import {MELEE,MELEE_KINDS,isMeleeKind,type MeleeFieldKind} from './meleeKinds';
import {HORSES,HORSE_KINDS,isHorseKind,type HorseFieldKind} from './horseKinds';
import {AIRCRAFT,AIR_KINDS,craftOf,isAirKind,launchCraft,type AirKind,type Craft} from './air';
import {GUNS,GUN_KINDS,isGunKind,placeGun,type Gun,type GunKind} from './guns';
import {manWall} from './wallTop';
import {armFor} from './battleArmour';
import {ensureFireState} from './forces/fire';
import {FIREARMS,FIREARM_KINDS,gunOfAge,isFirearm,takeGun,type FirearmKind} from './arms/firearms';
import {PROVINCE_KINDS,type ProvinceKind} from './ecologicalProvinces';
import {GROUNDS_MORE,VILLAGE_GROUNDS,groundOf,type Goal} from './battleGrounds';
import type {BldType,ResourceNode,Unit,UnitType} from './types';

/** The ground and the two armies behind /?sandbox=battle. Everything after that is the game itself: its engine, orders, rules and rival commanders.
 * North is -z. The player is team 0; the other side is a rival people, or raiders. */
export const FIELD={size:1040,segs:512,land:150,water:.42,/** most on one side */most:500,rival:1,raiders:3} as const;
/** Timber on legs first, stone arches from the Classical age, a truss once there is iron enough. */
const bridgeOfAge=(g:Game,span:BridgeSpan,age:number):BridgeSpan=>{const kind=age<3?'trestle' as const:age<7?'arch' as const:'truss' as const,l=Math.hypot(span.bx-span.ax,span.bz-span.az),p=layoutPiers(g,span,kind);return{...span,kind,piers:p.ok?p.piers:[l/3,l*2/3]};};
export const PLACES=[['field','Open field'],['ford','River ford'],['hill','Take the hill'],['attack','Attack the walls'],['defend','Hold the walls'],['land','Raiders by land'],['boat','Raiders by boat'],['forest','Forest ambush'],['pass','Mountain pass'],['bridge','The bridges'],['beach','Beach landing'],['desert','Escort in the desert'],['street','Village streets'],['night','Night rescue'],['sea','Open sea']] as const;
export type Place=typeof PLACES[number][0];
export const FIELD_KINDS=['spearman','archer','swordsman',...MELEE_KINDS,...HORSE_KINDS,'cavalry','hoplite','pikeman','arquebusier','rifleman','tank',...FIREARM_KINDS] as const satisfies readonly (UnitType|FirearmKind|HorseFieldKind|MeleeFieldKind)[];
/** People by the head, artillery by the piece: each comes with its whole crew. */
export type FieldKind=typeof FIELD_KINDS[number]|GunKind|AirKind|ShipKind;
/** From stone to the age of rifles and tanks; later ones bring no new arms for people on foot. */
export const FIELD_AGES=9;
export type Group={type:FieldKind;count:number};
export type Army={groups:Group[];/** goes in armour, as of this one of the seven times (battleTimes.ts) */armour?:number;/** 0 green to 5 hardened */skill:number};
/** What decides how a fight feels. 1 is the game as it is; company is people. Both sides alike. */
export const TUNES=[['walk','Walking speed',.5,2],['run','Running speed',.5,2],['reach','Spear and blade reach',.6,2],['bowRange','Bow and gun range',.5,2.5],['reload','Time between shots',.4,2.5],
 ['damage','Damage',.25,3],['health','Health',.25,3],['nerve','Courage',.25,4],['chase','Length of a chase',.25,4],['charge','Weight of a horse charge',.25,4]] as const;
export type TuneKey=typeof TUNES[number][0];
export type Tune=Record<TuneKey,number>&{company:number};
export const PLAIN_COMPANY=FORMATION_RULES.maximumMembers;
export const plainTune=():Tune=>({...Object.fromEntries(TUNES.map(t=>[t[0],1])) as Record<TuneKey,number>,company:PLAIN_COMPANY});
export type FieldSettings={place:Place;age:number;armies:[Army,Army];/** 0 careful, 1 steady, 2 bold */bold:0|1|2;/** what the other side does; may change at any time */enemy:Enemy;tune:Tune};
export type Enemy='attack'|'hold'|'still';
export const ENEMY:[Enemy,string][]=[['attack','Attacks'],['hold','Holds its ground'],['still','Stands still']];
/** What fits the place until he says otherwise. */
export const usualEnemy=(p:Place):Enemy=>groundOf(p)?.enemy??(p==='hill'||p==='attack'?'hold':'attack');
export const plainField=():FieldSettings=>({place:'field',age:2,bold:1,enemy:'attack',tune:plainTune(),armies:[
 {groups:[{type:'spearman',count:24},{type:'archer',count:14},{type:'swordsman',count:10},{type:'lightHorse',count:10}],skill:2},{groups:[{type:'spearman',count:24},{type:'archer',count:14},{type:'swordsman',count:10},{type:'lightHorse',count:10}],skill:2}]});
/** Whoever has to climb a hill or break a wall needs more people than whoever stands there: a fair first try for each place. */
export const fairArmies=(place:Place):[Army,Army]=>{
 const some=(k:number):Army=>({skill:2,groups:[{type:'spearman',count:Math.round(24*k)},{type:'archer',count:Math.round(14*k)},{type:'swordsman',count:Math.round(10*k)}]}),more:[number,number]=groundOf(place)?.odds??(place==='hill'?[1.2,1]:place==='attack'?[1.8,1]:place==='defend'||place==='land'||place==='boat'?[1,1.6]:[1,1]);
 return[some(more[0]),some(more[1])];
};
/** Every hand gun is a kind of its own here. */
export const bodyOf=(k:Exclude<FieldKind,GunKind|AirKind|ShipKind>):UnitType=>isHorseKind(k)?'cavalry':isMeleeKind(k)?MELEE[k].body:isFirearm(k)?FIREARMS[k].body:k;
export const kindSays=(k:FieldKind)=>isShipKind(k)?shipSays(k):isAirKind(k)?AIRCRAFT[k].line:isGunKind(k)?GUNS[k].line:isFirearm(k)?FIREARMS[k].says:isHorseKind(k)?HORSES[k].says:isMeleeKind(k)?MELEE[k].says:k==='tank'?'Bullets do nothing to it. Rockets, guns and mines do':'';
/** The first age that has it. The old names for gunners still open a shared battle, but are not offered: they mean the usual gun of the age. */
export const ageOfKind=(k:FieldKind)=>isShipKind(k)?ageOfShip(k):isAirKind(k)?AIRCRAFT[k].age:isGunKind(k)?GUNS[k].age:isFirearm(k)?FIREARMS[k].age:isHorseKind(k)?HORSES[k].age:isMeleeKind(k)?MELEE[k].age:UNITS[k].age;
/** How many people one of this kind brings. */
export const heads=(k:FieldKind)=>isShipKind(k)?crewOf(k):isGunKind(k)?GUNS[k].crew:1;
/** Everybody, the gun crews too. */
export const armySize=(a:Army)=>a.groups.reduce((n,g)=>n+(isAirKind(g.type)?0:g.count*heads(g.type)),0);
/** Balloons and planes of one side; their people stay out of the count. */
export const mostCraft=8;
export const mostGuns=12;
export const kindsAt=(age:number):FieldKind[]=>[...FIELD_KINDS.filter(k=>k!=='arquebusier'&&k!=='rifleman'&&ageOfKind(k)<=Math.max(1,age)),...GUN_KINDS.filter(k=>GUNS[k].age<=age&&age<=GUNS[k].until),...AIR_KINDS.filter(k=>AIRCRAFT[k].age<=age&&age<=AIRCRAFT[k].until)];
export {isShipKind,mostShips,SHIP_KINDS};
/** For the setup: what it is called, by how many the buttons count, and what it becomes in another age. */
export const kindName=(k:FieldKind)=>isShipKind(k)?shipName(k):isAirKind(k)?AIRCRAFT[k].name:isGunKind(k)?GUNS[k].name:isFirearm(k)?FIREARMS[k].name:isHorseKind(k)?HORSES[k].name:isMeleeKind(k)?MELEE[k].name:UNITS[k].name;
export const kindStep=(k:FieldKind)=>isShipKind(k)||isGunKind(k)||isAirKind(k)||k==='tank'?1:5;
export const kindIn=(k:FieldKind,age:number):FieldKind=>{const all=kindsAt(age);if(all.includes(k))return k;if(isAirKind(k)){const c=all.filter(isAirKind);if(c.length)return c.find(o=>!!AIRCRAFT[o].bombs===!!AIRCRAFT[k].bombs)??c[0];}const guns=all.filter(isGunKind);return isGunKind(k)&&guns.length?guns.find(c=>GUNS[c].lay===GUNS[k].lay)??guns[0]:'spearman';};

const clamp=(v:number)=>Math.max(0,Math.min(1,v)),smooth=(v:number)=>{const t=clamp(v);return t*t*(3-2*t);},hill=(x:number,z:number,cx:number,cz:number,r:number,h:number)=>h*Math.exp(-((x-cx)**2+(z-cz)**2)/(r*r));
const river=(z:number)=>30+6*Math.sin(z/25),FORDS=[75,-30];
export const TOWN={x:100,z:-28,half:24} as const,STORE={x:113,z:-30} as const;
export function fieldHeight(x:number,z:number){
 const W=FIELD.water,away=Math.abs(x-river(z));
 let y=W+3+.35*Math.sin(x/17)*Math.cos(z/21)+hill(x,z,-80,-85,30,11)+hill(x,z,-146,30,13,7)+hill(x,z,120,110,26,7);
 const bank=smooth((away-6)/9),ford=Math.max(...FORDS.map(f=>1-smooth((Math.abs(z-f)-8)/6))),bed=W-1.7+2.15*ford;
 y=bed+(y-bed)*bank;
 return y+(W-5-y)*clamp((Math.max(Math.abs(x),Math.abs(z))-FIELD.land)/22);
}
type Stand={x:number;z:number};
/** Where each side stands, and where the view looks. */
export const STANDS:Record<Place,{mine:Stand;theirs:Stand;walls?:0|1;look:Stand;dist:number}>={
 field:{mine:{x:-75,z:58},theirs:{x:-75,z:6},look:{x:-75,z:32},dist:70},
 ford:{mine:{x:-12,z:75},theirs:{x:74,z:75},look:{x:22,z:75},dist:84},
 hill:{mine:{x:-78,z:-20},theirs:{x:-80,z:-84},look:{x:-79,z:-46},dist:80},
 attack:{mine:{x:100,z:42},theirs:{x:100,z:-10},walls:1,look:{x:100,z:26},dist:88},
 defend:{mine:{x:100,z:-10},theirs:{x:100,z:40},walls:0,look:{x:100,z:12},dist:84},
 land:{mine:{x:100,z:-10},theirs:{x:94,z:50},walls:0,look:{x:98,z:10},dist:84},
 boat:{mine:{x:112,z:-24},theirs:{x:141,z:-26},walls:0,look:{x:126,z:-24},dist:84},
 forest:GROUNDS_MORE.forest,pass:GROUNDS_MORE.pass,bridge:GROUNDS_MORE.bridge,beach:GROUNDS_MORE.beach,desert:GROUNDS_MORE.desert,street:VILLAGE_GROUNDS.street,night:VILLAGE_GROUNDS.night,
 sea:{mine:{x:0,z:44},theirs:{x:0,z:-44},look:{x:0,z:22},dist:66},
};
export const enemyTeam=(p:Place)=>p==='land'||p==='boat'?FIELD.raiders:FIELD.rival;

/** The same land from shore to shore. */
function oneLand(kind:ProvinceKind){
 const width=65,n=width*width,fill=(v:number)=>new Float32Array(n).fill(v),dry=kind==='arid';
 return{version:1,size:FIELD.size,width,cellMeters:FIELD.size/width,kinds:new Uint8Array(n).fill(PROVINCE_KINDS.indexOf(kind)),freshwaterDistanceMeters:fill(dry?900:60),soil:fill(dry?.15:.55),moisture:fill(dry?.08:.6),temperatureOffsetCelsius:fill(0),metrics:{landAreaSquareMeters:0,regions:[]}} as unknown as NonNullable<Game['world']['ecology']>;
}
/** Deep water with three rocks in it. */
const seaFloor=(x:number,z:number)=>FIELD.water-9+[[-118,8,15],[126,-30,18],[84,122,12]].reduce((n,[a,b,r])=>Math.max(n,13*(1-Math.hypot(x-a,z-b)/r/1.6)),0);
export function buildField(set:FieldSettings):Game{
 const g=new Game();g.testMode=true;g.reset(777,3);g.enterIsland();
 const land=groundOf(set.place),high=set.place==='sea'?seaFloor:land?.height??fieldHeight,n=FIELD.segs+1,heights=new Float32Array(n*n);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++)heights[j*n+i]=high((i/FIELD.segs-.5)*FIELD.size,(j/FIELD.segs-.5)*FIELD.size);
 const none={trees:[],stones:[],forage:[],fish:[],copper:[],iron:[],megaliths:[],dockSites:[],rivers:[],biomes:[]};
 const at=STANDS[set.place],back=(p:Stand,from:Stand,d:number)=>{const l=Math.hypot(p.x-from.x,p.z-from.z)||1,m=FIELD.land-8,c=(v:number)=>Math.max(-m,Math.min(m,v));return{x:c(p.x+(p.x-from.x)/l*d),z:c(p.z+(p.z-from.z)/l*d)};};
 const foe=enemyTeam(set.place),camps=[{...(at.walls===0?TOWN:back(at.mine,at.theirs,52)),team:0},{...(at.walls===1?TOWN:back(at.theirs,at.mine,52)),team:foe}].map(c=>({x:c.x,z:c.z,team:c.team}));
 g.world={...g.world,...none,size:FIELD.size,segs:FIELD.segs,heights,waterY:FIELD.water,baseWaterY:FIELD.water,islandR:FIELD.land,camps,features:[],waterBodies:[],waterfalls:[],waterHeights:undefined};
 g.sizeGrids();g.fieldOnly=true;g.fieldSea=set.place==='sea';if(at.walls===undefined&&foe!==FIELD.raiders&&!g.fieldSea)g.fieldLines=[at.mine,at.theirs];g.revealMap=true;
 if(land?.land)g.world.ecology=oneLand(land.land);if(land?.land==='arid')g.state.worldOptions={...g.state.worldOptions,region:'desert'} as typeof g.state.worldOptions;
 const s=g.state;
 for(const k of ['units','buildings','trees','stones','forage','copper','iron','fish','wildlife','projectiles','regions'] as const)s[k]=[];
 s.rivalMissions=[];s.campSites=[];s.formations=[];
 for(const t of s.tribes)if(t.id!==0&&t.id!==foe)Object.assign(t,{alive:false,thinkT:1e9});
 Object.assign(s,{autoWorkEnabled:false,fullAutonomy:undefined,conflict:'quiet',weather:'clear',time:300,nightWork:true,age:set.age});
 for(const id of [0,foe]){Object.assign(g.tribe(id),{alive:true,age:set.age});if(set.age>=2)g.tribe(id).ironMetallurgyVersion=1;}
 ensureForcesState(s);enableCombatDoctrine(g);
 s.skins=buildSkins(s.seed,s.tribes.length,{mode:'preset',skinId:DEFAULT_PEOPLE_SKIN_ID},true) as typeof s.skins;
 if(at.walls!==undefined){raiseTown(g,at.walls,set.age,foe===3);ensureFireState(s);s.raidWar=1;} // torches light what they strike, as in a village
 if(land?.village)raiseTown(g,foe,set.age,true);if(land?.night)for(let i=0;i<400&&!g.isNight();i++)s.time+=5;
 let seed=11;const rand=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const tree=(x:number,z:number)=>{if(g.height(x,z)<FIELD.water+1.2)return;s.trees.push({kind:'tree',id:s.nextId++,x,z,y:g.height(x,z),amount:32,maxAmt:32,regenT:0,scale:.85+rand()*.4,rich:1} as ResourceNode);};
 if(land){for(const p of land.woods(rand))tree(p.x,p.z);for(const p of land.rocks??[])s.stones.push({kind:'stone',id:s.nextId++,x:p.x,z:p.z,y:g.height(p.x,p.z),amount:200,maxAmt:200,regenT:0,scale:1.5,rich:1} as ResourceNode);
  for(const span of land.bridges??[]){const b=g.makeBld('bridge',(span.ax+span.bx)/2,(span.az+span.bz)/2,0,undefined,bridgeOfAge(g,span,set.age));b.build=1;b.hp=b.maxHp;s.buildings.push(b);}
  if(land.snow)s.snow=land.snow;}
 // The wood on the right of the open field, and scattered trees well off the fighting ground.
 else{for(let i=0;i<120;i++){const a=rand()*Math.PI*2,r=Math.sqrt(rand());tree(-20+Math.cos(a)*r*17,18+Math.sin(a)*r*38);}
 for(let i=0;i<90;i++){const x=(rand()-.5)*290,z=(rand()-.5)*290;if(Object.values(STANDS).some(p=>[p.mine,p.theirs,p.look].some(q=>Math.hypot(q.x-x,q.z-z)<34))||Math.hypot(x-TOWN.x,z-TOWN.z)<52)continue;tree(x,z);}}
 s.walkDirty=true;g.rebuildWalk();
 if(foe!==3){declareSocietyHostility(g,0,foe);g.makeHostile(foe);g.tribe(foe).aggro=[.15,.5,.95][set.bold];}
 s.banner='';s.bannerT=0;
 g.fieldStarted=()=>{const at=rosters.get(g)?.startedAt,e=told.get(g);return at==null||g.fieldQuiet&&foe!==3?null:{at,enemy:e==='attack'||e==='hold'?e:''};};
 g.fieldRule=(g,dt)=>{if(g.fieldSea){tickFleets(g,dt,foe,told.get(g)==='attack'&&rosters.get(g)?.startedAt!=null);return;}if(land)tickGoal(g,set,land.goal,dt);if(foe!==3&&rosters.get(g)?.startedAt!=null&&!g.fieldQuiet)pressOn(g,foe,told.get(g)==='attack');};deployArmies(g,set);g.updateVision(0);s.paused=false;
 return g;
}
/** `open`: a village without a wall, with a store: what raiders come for. */
function raiseTown(g:Game,team:number,age:number,open=false){
 const s=g.state,{x,z,half}=TOWN,wall:BldType=age>=3?'stonewall':'palisade';
 const put=(type:BldType,px:number,pz:number,facing?:'north'|'south'|'east'|'west')=>{const b=g.makeBld(type,px,pz,team);if(facing)b.gateFacing=facing;b.build=1;b.hp=b.maxHp;if(!b.fabric&&['house','townhall'].includes(type))b.fabric=newBuildingFabric(age,b.maxHp);s.buildings.push(b);return b;};
 put('townhall',x,z);
 for(const [dx,dz] of [[-14,-13],[-1,-15],[13,-13],[-15,2],[14,3],[-13,14],[13,15]])put('house',x+dx,z+dz);
 if(open)put('warehouse',STORE.x,STORE.z);else for(let d=-half;d<=half;d+=4)for(const [px,pz,f] of [[x+d,z-half,'north'],[x+d,z+half,'south'],[x-half,z+d,'west'],[x+half,z+d,'east']] as const){
  if(Math.abs(d)===half&&(f==='west'||f==='east'))continue; // corners belong to the long sides
  const gate=d===0&&f!=='north';put(gate?'gate':wall,px,pz,gate?f:undefined);
 }
 if(age>=1)for(const dx of [-half+5,half-5])put('watchtower',x+dx,z+half-5);
}

/** The stats a body was raised with, so that a changed dial bends them from the same place every time. */
type Base=Pick<Unit,'speed'|'range'|'dmg'|'rof'|'maxHp'>;
const bases=new WeakMap<Unit,Base>();
export function applyTune(g:Game,tune:Tune){
 const t:Partial<CombatTuning>={nerve:tune.nerve,chase:tune.chase,charge:tune.charge,run:tune.run,company:Math.round(tune.company)};
 for(const tribe of g.state.tribes)tuneCombat(g,tribe.id,t);
 for(const u of g.state.units){
  const b=bases.get(u);if(!b)continue;const far=b.range>=8,share=u.hp/Math.max(1,u.maxHp);
  u.speed=b.speed*tune.walk;u.range=b.range*(far?tune.bowRange:tune.reach);u.dmg=b.dmg*tune.damage;u.rof=b.rof*(far?tune.reload:1);
  const top=Math.max(1,Math.round(b.maxHp*tune.health));if(top!==u.maxHp){u.maxHp=top;u.hp=Math.max(1,top*share);}
 }
}
function raise(g:Game,kind:Exclude<FieldKind,GunKind|AirKind|ShipKind>|'gunner',team:number,x:number,z:number,skill:number,age:number,wear?:number){
 const type:UnitType=kind==='gunner'?kind:bodyOf(kind),u=g.spawnUnit(type,x,z,team),ride=isHorseKind(kind)?HORSES[kind]:undefined,d=ride??UNITS[type];if(ride){u.horse=ride.horse;if(ride.horse==='elephant')u.r=1.7;else if(ride.horse==='chariot')u.r=1.2;}if(isMeleeKind(kind))u.make=MELEE[kind].make;
 // The peoples of a village game start with small gifts of their own. Here the same arms are worth the same on both sides.
 u.hp=u.maxHp=Math.round(d.hp*AGE_STAT[age]);u.dmg=d.dmg*AGE_STAT[age];u.range=d.range;u.speed=d.speed;u.rof=d.rof;
 if(type==='arquebusier'||type==='rifleman')takeGun(u,isFirearm(kind)?kind:gunOfAge(type,age),age);
 u.combatXP=skill?6*Math.min(5,skill)**2:0;if(skill)u.discipline=Math.min(1,skill*.18);u.militia=true;u.garment={item:'lightClothes',condition:1} as Unit['garment'];
 bases.set(u,{speed:u.speed,range:u.range,dmg:u.dmg,rof:u.rof,maxHp:u.maxHp});if(wear!==undefined)armFor(g,u,wear);return u;
}
/** Everyone who took the field on each side, the fallen too. Read by the result. */
export type Roster={/** villagers who do not fight, and the houses that stood */folk:Unit[];houses:number;/** since when the storming side has held the town */heldAt?:number;mine:Unit[];theirs:Unit[];startedAt:number|null;/** what this ground is fought for: how far it has come, 0..1, and how it ended */goal?:{share:number;clock:number;lostFor:number;at:number;help?:true;end?:'won'|'lost'};/** a wagon's driver, or captives: they do not fight and do not count as fallen */guests?:Unit[];/** those who lay in wait have come out */sprung?:true;/** where his people stood when the field was laid out */spots:Map<number,Stand>};
const rosters=new WeakMap<Game,Roster>();
export const rosterOf=(g:Game)=>rosters.get(g)!;
/** Put both armies in their places. Before the fight this can be done again and again on the same ground. */
export function deployArmies(g:Game,set:FieldSettings){
 const s=g.state,at=STANDS[set.place],foe=enemyTeam(set.place);
 s.units=[];s.formations=[];delete (s as {armor?:unknown}).armor;s.commanders=undefined;s.guns=undefined;s.piles=undefined;s.air=undefined;s.ladders=undefined;s.projectiles=[];s.particles=[];s.floaters=[];g.clearSelect();watchBlows(g);
 // Strength and nerve belong to the person (people.ts reads them from the number they were born with): new people every time, so no fight is a copy of the last.
 for(let i=Math.floor(Math.random()*97);i>0;i--)g.id();
 const roster:Roster={folk:[],houses:s.buildings.filter(b=>['house','townhall','warehouse'].includes(b.type)).length,mine:[],theirs:[],startedAt:null,spots:new Map()};rosters.set(g,roster);clearFled(g);
 if(g.fieldSea){const of=(i:0|1)=>set.armies[i].groups.flatMap(q=>isShipKind(q.type)?Array.from({length:q.count},()=>q.type as ShipKind):[]);[roster.mine,roster.theirs]=bringFleets(g,[of(0),of(1)],[at.mine,at.theirs],[0,foe],[set.armies[0].skill,set.armies[1].skill]);for(const u of roster.mine){g.selectEntity(u,true);roster.spots.set(u.id,{x:u.x,z:u.z});}return roster;}
 s.boats=[];roster.mine=muster(g,set.armies[0],0,at.mine,at.theirs,set);
 roster.theirs=foe===3?band(g,set,at.theirs,at.mine):muster(g,set.armies[1],foe,at.theirs,at.mine,set);
 const land=groundOf(set.place);if(land)roster.goal={share:0,clock:0,lostFor:0,at:0};g.fieldQuiet=!!land?.lurk;
 if(land?.blocks)for(const [l,a,b] of [[roster.mine,at.mine,at.theirs],[roster.theirs,at.theirs,at.mine]] as const){const foot=l.filter(u=>u.gunId===undefined),f=Math.atan2(b.x-a.x,b.z-a.z),block=Math.max(land.blocks,Math.ceil(foot.length/12));for(let i=0;i<foot.length;i+=block)place(g,foot.slice(i,i+block),{x:a.x-Math.sin(f)*i/block*6.5,z:a.z-Math.cos(f)*i/block*6.5},f);
  // the pieces go behind the last block, between the cliffs
  const guns=[...new Set(l.map(u=>u.gunId))].map(id=>s.guns?.list.find(q=>q.id===id)).filter((q):q is Gun=>!!q),deep=Math.ceil(foot.length/block)*6.5+2;guns.forEach((q,i)=>{const x=a.x+((i%4)-(Math.min(4,guns.length)-1)/2)*6,z=a.z-Math.cos(f)*(deep+Math.floor(i/4)*7),dx=x-q.x,dz=z-q.z;q.x=x;q.z=z;for(const u of l)if(u.gunId===q.id){u.x+=dx;u.z+=dz;u.y=g.travelHeight(u.x,u.z);}});}
 if(land?.wings){const foot=roster.theirs.filter(u=>u.gunId===undefined);land.wings.forEach((w,k)=>{const part=foot.filter((_,i)=>i%land.wings!.length===k);if(part.length)place(g,part,w,w.facing);});}
 if(land?.goal.guests)roster.guests=land.goal.guests.map(p=>{const u=g.spawnUnit('worker',p.x,p.z,0),at=g.nearestWalk(u,p.x,p.z)??p;u.x=at.x;u.z=at.z;u.y=g.travelHeight(at.x,at.z);u.maturesAt=0;u.order='hold';u.garment={item:'lightClothes',condition:1} as Unit['garment'];if(land.goal.kind==='escort')u.haulage='cart';else u.workReason='Held captive';return u;});
 if(foe===3)roster.folk=settle(g);
 else if(at.walls!==undefined){ // bows onto the wall that will be struck, ladders for those who come
  const inside=at.walls?roster.theirs:roster.mine,front=g.state.buildings.filter(b=>b.team===(at.walls?foe:0)&&b.type==='gate').sort((a,b)=>b.z-a.z)[0];if(front){const bows=inside.filter(u=>u.range>=8),hands=inside.filter(u=>u.range<8&&u.type!=='leader');manWall(g,[...bows,...hands.slice(0,Math.ceil(hands.length*.3))],front,true);
   // the others close up, so that nobody has a gap to fill
   const rest=inside.filter(u=>!u.wallStand&&u.gunId===undefined),p=at.walls?at.theirs:at.mine,to=at.walls?at.mine:at.theirs,f=Math.atan2(to.x-p.x,to.z-p.z),block=16;
   // inside the walls there is room for blocks, not for one long line
   for(let i=0;i<rest.length;i+=block){const k=i/block;place(g,rest.slice(i,i+block),{x:p.x+(rest.length>block?(k%2?9:-9):0),z:p.z-Math.floor(k/2)*8},f);}}
  s.ladders={list:[],left:{[at.walls?0:foe]:set.age>=1?Math.max(3,Math.round(armySize(set.armies[at.walls?0:1])/6)):0}};}
 applyTune(g,set.tune);
 for(const u of roster.mine){if(u.gunId===undefined){u.stationOnArrival=true;u.workReason='Ready';}g.selectEntity(u,true);roster.spots.set(u.id,{x:u.x,z:u.z});}
 for(const [team,list,p,to] of [[0,roster.mine,at.mine,at.theirs],[foe,roster.theirs,at.theirs,at.mine]] as const)bringPile(g,team,list,p,to);
 holdStill(roster.theirs);tellGuns(g,set,pieces(g,foe),'still');for(const q of pieces(g,0))q.quiet=true; // nobody shoots before it begins
 return roster;
}
function muster(g:Game,army:Army,team:number,at:Stand,toward:Stand,set:FieldSettings):Unit[]{
 const units:Unit[]=[];
 const flies=army.groups.flatMap(p=>{const k=p.type;return isAirKind(k)?Array.from({length:p.count},()=>k):[];}).slice(0,mostCraft);flies.forEach((k,i)=>bringCraft(g,k,team,at,toward,i));
 for(const gr of army.groups)if(!isGunKind(gr.type)&&!isAirKind(gr.type)&&!isShipKind(gr.type))for(let i=0;i<gr.count&&units.length<FIELD.most;i++)units.push(raise(g,gr.type,team,at.x,at.z,army.skill,set.age,army.armour));
 applyTune(g,set.tune);place(g,units,at,Math.atan2(toward.x-at.x,toward.z-at.z));head(g,units,army.skill);place(g,units,at,Math.atan2(toward.x-at.x,toward.z-at.z));/* again, with the leaders before their people */units.push(...bringGuns(g,army,units,team,at,toward,set));return units;
}
/** One more quiver for every bowman and gunner, on a cart behind the middle. */
function bringPile(g:Game,team:number,list:readonly Unit[],at:Stand,toward:Stand){
 const bows=list.filter(bowman).length,guns=list.filter(gunner).length;if(!bows&&!guns||team===3)return;const f=Math.atan2(toward.x-at.x,toward.z-at.z),rear=list.reduce((n,u)=>Math.max(n,-((u.x-at.x)*Math.sin(f)+(u.z-at.z)*Math.cos(f))),0)+7,p=g.nearestWalk(list[0],at.x-Math.sin(f)*rear,at.z-Math.cos(f)*rear)??at;
 putPile(g,{team,x:p.x,z:p.z,arrows:bows*QUIVER_RULES.full,shots:guns*QUIVER_RULES.full,cart:1});
}
/** Balloons stand behind the middle; planes come in from behind their own line. Nobody attacks before the fight begins. */
function bringCraft(g:Game,k:AirKind,team:number,at:Stand,toward:Stand,i:number):Craft|null{
 const f=Math.atan2(toward.x-at.x,toward.z-at.z),side=(i%2?1:-1)*(8+Math.floor(i/2)*13),back=k==='balloon'?20:30,p={x:at.x-Math.sin(f)*back+Math.cos(f)*side,z:at.z-Math.cos(f)*back-Math.sin(f)*side},c=launchCraft(g,k,team,p,f);if(c)c.quiet=true;return c;
}
function tellCraft(g:Game,team:number,to:Enemy){for(const c of craftOf(g,team)){delete c.quiet;if(to==='still')c.quiet=true;else c.free=true;}}
/** A leader for every company, as tried as the people behind them. The last thing they learned is left for the player to choose. */
function head(g:Game,units:readonly Unit[],skill:number){
 tickCompanies(g,1);const seen=new Set<number>();
 for(const u of units){const c=commanderOf(g,u.id);if(!c||seen.has(c.id))continue;seen.add(c.id);
  c.level=Math.max(1,Math.min(5,skill));c.xp=COMMANDER_RULES.levelXp[c.level-1];c.promotionPoints=c.level-1;
  const far=units.filter(v=>commanderOf(g,v.id)===c&&v.range>=8).length*3>=c.memberIds.length;c.deeds=far?{shot:2,held:1.5,drilled:1}:{held:2,charged:1.5,drilled:1};
  while(c.promotionPoints>(u.team===0?1:0)){const p=rulerChoice(g,c);if(!p||!promoteCommander(g,c.id,p).accepted)break;}}
}
/** The guns stand behind the line: those that shoot straight behind its two ends, where they see past it, those that throw high behind its middle. Inside walls they stand among the houses
 *  and shoot through the openings. */
function bringGuns(g:Game,army:Army,foot:readonly Unit[],team:number,at:Stand,toward:Stand,set:FieldSettings):Unit[]{
 const kinds=army.groups.flatMap(p=>{const k=p.type;return isGunKind(k)?Array.from({length:p.count},()=>k):[];}).slice(0,mostGuns),out:Unit[]=[];if(!kinds.length)return out;
 const f=Math.atan2(toward.x-at.x,toward.z-at.z),fx=Math.sin(f),fz=Math.cos(f),walls=STANDS[set.place].walls,walled=walls!==undefined&&(walls===0)===(team===0);
 const along=(u:Unit)=>(u.x-at.x)*fz-(u.z-at.z)*fx,back=(u:Unit)=>-((u.x-at.x)*fx+(u.z-at.z)*fz),half=foot.reduce((n,u)=>Math.max(n,Math.abs(along(u))),0),rear=foot.reduce((n,u)=>Math.max(n,back(u)),0);
 for(const high of [false,true]){const row=kinds.filter(k=>(GUNS[k].lay==='high')===high);
  row.forEach((k,i)=>{if(foot.length+out.length+GUNS[k].crew>FIELD.most)return;const mid=(i-(row.length-1)/2)*7,across=high||walled||!foot.length?mid:(i%2?1:-1)*(half+5+Math.floor(i/2)*7),behind=!foot.length?0:walled?(high?14:3):high?rear+9:3;
   const crew=Array.from({length:GUNS[k].crew},()=>raise(g,'gunner',team,at.x,at.z,army.skill,set.age,army.armour)),p=g.nearestWalk(crew[0],at.x-fx*behind+fz*across,at.z-fz*behind-fx*across)??at;placeGun(g,k,team,p,f,crew);out.push(...crew);});}
 applyTune(g,set.tune);return out;
}
const pieces=(g:Game,team:number):Gun[]=>(g.state.guns?.list??[]).filter(q=>q.team===team&&q.phase!=='wreck');
/** A piece for one side at a clicked place. */
function bringGun(g:Game,set:FieldSettings,side:0|1,kind:GunKind,at:Stand):boolean{
 const team=side?enemyTeam(set.place):0,r=rosterOf(g),list=side?r.theirs:r.mine;if(!g.walkable(at.x,at.z)||pieces(g,team).length>=mostGuns||list.filter(u=>u.hp>0).length+GUNS[kind].crew>FIELD.most)return false;
 const near=g.state.units.filter(u=>u.team!==team&&fighter(u)).sort((a,b)=>Math.hypot(a.x-at.x,a.z-at.z)-Math.hypot(b.x-at.x,b.z-at.z))[0],crew=Array.from({length:GUNS[kind].crew},()=>raise(g,'gunner',team,at.x,at.z,set.armies[side].skill,set.age,set.armies[side].armour));
 applyTune(g,set.tune);const q=placeGun(g,kind,team,at,near?Math.atan2(near.x-at.x,near.z-at.z):side?0:Math.PI,crew);list.push(...crew);if(!side&&r.startedAt===null)q.quiet=true;if(side)tellGuns(g,set,[q],r.startedAt===null?'still':set.enemy);return true;
}
function tellGuns(g:Game,set:FieldSettings,list:readonly Gun[],to:Enemy){for(const q of list){q.want=undefined;delete q.quiet;delete q.advance;if(to==='still')q.quiet=true;else if(to==='attack'&&(set.place!=='defend'||q.kind==='ram'))q.advance=true;}}
/** Stand them in ranks round this spot, facing that way. */
function place(g:Game,units:Unit[],at:Stand,facing:number){
 const fx=Math.sin(facing),fz=Math.cos(facing);
 // One line of so many would reach into the sea: a big army stands in several lines, one behind the other, each with its share of every arm.
 const lines=Math.min(5,Math.ceil(units.length/WAVE.men));
 if(lines>1){for(let i=0;i<lines;i++)place1(g,units.filter((_,k)=>k%lines===i),{x:at.x-fx*WAVE.deep*i,z:at.z-fz*WAVE.deep*i},facing);return;}
 place1(g,units,at,facing);
}
const WAVE={men:100,deep:12} as const;
function place1(g:Game,units:Unit[],at:Stand,facing:number){
 const fx=Math.sin(facing),fz=Math.cos(facing);
 // Ten steps back in a row, so that the way "forward" to the spot is the way they are to look.
 units.forEach((u,i)=>{const across=(i-(units.length-1)/2)*.4;u.x=at.x-fx*10+fz*across;u.z=at.z-fz*10-fx*across;u.facing=facing;});
 const slots=units.length>=4?assignCompanies(g,units,at.x,at.z,'line',true):undefined;
 units.forEach((u,i)=>{const o=slots?.[i]??{ox:fz*(i-(units.length-1)/2)*2,oz:-fx*(i-(units.length-1)/2)*2},p=g.nearestWalk(u,at.x+o.ox,at.z+o.oz)??at;
  u.x=p.x;u.z=p.z;u.y=g.travelHeight(u.x,u.z);u.tx=u.x;u.tz=u.z;u.order='hold';g.invalidateRoute(u);});
}
const FOLK=14;
/** People at home, and something in the store. */
function settle(g:Game):Unit[]{
 const hall=g.state.buildings.find(b=>b.type==='townhall')!,t=g.tribe(0),out:Unit[]=[];t.food=260;t.foodLots={provisions:260};t.wood=160;
 for(let i=0;i<FOLK;i++){const a=i*2.399963,r=9+i%4*3,u=g.spawnUnit('worker',TOWN.x+Math.cos(a)*r,TOWN.z+Math.sin(a)*r,0),p=g.nearestWalk(u,u.x,u.z);if(p){u.x=p.x;u.z=p.z;u.y=g.travelHeight(p.x,p.z);}u.maturesAt=0;u.homeHall=hall.id;u.order='idle';u.garment={item:'lightClothes',condition:1} as Unit['garment'];out.push(u);}
 return out;
}
/** Raiders come the way raiders come: a band with a landing place, a goal and a plan of their own (frontierRaids.ts). */
const doesOf=(u:Unit)=>u.id%10<4?'loot':u.id%10<6?'capture':'destructive';
/** While the rest keep the fighters busy, those who came for goods and people come in from behind. */
const BEHIND:Stand={x:96,z:-118};
function raider(g:Game,u:Unit,id:number,count:number,clan:number,origin:Stand,spot:Stand,sea:boolean){
 const now=g.state.time,plan=createRaidPlan(g,id,count,1,u.id),does=doesOf(u);plan.selectedIntent=plan.intent=does; // some steal, some carry people off, the rest burn and keep the fighters busy
 u.frontierArrival={origin:{x:origin.x,z:origin.z},landing:{x:spot.x,z:spot.z},sea,phase:sea?'approach':'raid',clan};
 u.seaRaid={x:spot.x,z:spot.z,goalX:does==='loot'?STORE.x:TOWN.x,goalZ:does==='loot'?STORE.z:TOWN.z,phase:'raid',thinkAt:now,departAt:now+1800,plan};
 u.tx=sea?spot.x:TOWN.x;u.tz=sea?spot.z:TOWN.z;u.order=sea||does!=='destructive'?'move':'attackmove';u.workReason='Coming to raid';
}
function band(g:Game,set:FieldSettings,at:Stand,toward:Stand):Unit[]{
 const sea=set.place==='boat',count=armySize(set.armies[1]),id=g.id(),clan=set.bold===2?1:set.bold===1?3:0,origin=sea?{x:at.x+52,z:at.z+6}:at,out:Unit[]=[];
 let i=0;
 for(const gr of set.armies[1].groups)if(!isGunKind(gr.type)&&!isAirKind(gr.type)&&!isShipKind(gr.type))for(let k=0;k<gr.count&&out.length<FIELD.most;k++,i++){
  const u=raise(g,gr.type,3,at.x,at.z,set.armies[1].skill,set.age),a=i*2.399963,r=Math.sqrt(i)*1.5;
  const from=!sea&&doesOf(u)!=='destructive'?BEHIND:at,spot=g.nearestWalk(u,from.x+Math.cos(a)*r*(sea?.4:1),from.z+Math.sin(a)*r)??from;raider(g,u,id,count,clan,sea?origin:from,spot,sea);
  if(sea){u.x=origin.x+Math.cos(a)*r;u.z=origin.z+Math.sin(a)*r;u.y=g.waterAt(u.x,u.z)+.16;u.haulage='canoe';}else{u.x=spot.x;u.z=spot.z;u.y=g.height(u.x,u.z);}
  u.facing=Math.atan2(toward.x-u.x,toward.z-u.z);out.push(u);
 }
 for(let k=0;k<out.length;k+=48)raiseLeader(g,out.slice(k,k+48)); // a band has its chief, too
 head(g,out,set.armies[1].skill);return out;
}
/** Send a rival host at the player as a war host marches: on the attack, led by its own commander from there on (battle.ts judgeBands). */
function sendHost(g:Game,units:readonly Unit[],target:Stand){
 const foes=g.state.units.filter(u=>u.team===0),list=units.filter(u=>u.hp>0);if(!list.length)return;
 marchAsHost(g,list,target,rosterOf(g).theirs.find(u=>!list.includes(u)&&u.hp>0));
 const slots=list.length>=4?assignCompanies(g,list,target.x,target.z,suitedFormation(list,foes),true):undefined;
 list.forEach((u,i)=>{u.pillage=0;u.stationOnArrival=undefined;u.target=null;u.order='attackmove';u.tx=target.x+(slots?.[i].ox??0);u.tz=target.z+(slots?.[i].oz??0);u.attackDestination={x:u.tx,z:u.tz};u.workReason='Marching to battle';g.invalidateRoute(u);});
}
/** Stand where they are and strike only whoever comes within reach: something to try blows on. */
function holdStill(units:readonly Unit[]){units=units.filter(u=>u.gunId===undefined&&!u.wallStand);dismissHost(units);for(const u of units){if(u.hp<=0||u.seaRaid)continue;u.order='hold';u.stationOnArrival=true;u.pillage=-1;u.assault=undefined;u.target=null;u.attackDestination=null;u.tx=u.x;u.tz=u.z;u.workReason='Standing';}}
/** People in a town under attack stand ready behind the wall and go where it is struck, by the rules every town uses (defendHome, emergencyResponse). */
function guardTown(units:readonly Unit[]){units=units.filter(u=>!u.wallStand);dismissHost(units);for(const u of units){u.order='idle';u.stationOnArrival=undefined;u.workReason='Guarding the town';}}
/** Tell the other side what to do, before or in the middle of the fight. Raiders only ever come to raid. */
const told=new WeakMap<Game,Enemy>();
export function setEnemy(g:Game,set:FieldSettings,to:Enemy=set.enemy){
 told.set(g,to);
 if(g.fieldSea){const r=rosterOf(g);r.startedAt??=g.state.time;fleetOrders(g,enemyTeam(set.place),to);return;}
 if(groundOf(set.place)?.lurk&&to==='attack'&&!rosterOf(g).sprung)to='still';
 const r=rosterOf(g),up=r.theirs.filter(u=>u.hp>0&&!u.prisoner);if(r.startedAt===null){r.startedAt=g.state.time;for(const q of pieces(g,0))delete q.quiet;tellCraft(g,0,'hold');}tellCraft(g,enemyTeam(set.place),to);tellGuns(g,set,pieces(g,enemyTeam(set.place)),to);const crews=up.filter(u=>u.gunId!==undefined);if(crews.length)up.splice(0,up.length,...up.filter(u=>u.gunId===undefined));if(!up.length||enemyTeam(set.place)===3)return;
 if(to==='hold'&&highGround(g,up,r.mine))holdHeights(g,up);else leaveHeights(r.theirs);
 if(to==='still')holdStill(up);
 else if(to==='attack'){dismissHost(up);const mine=r.mine.filter(u=>u.hp>0),at=set.place==='defend'?TOWN:mine.length?{x:mine.reduce((n,u)=>n+u.x,0)/mine.length,z:mine.reduce((n,u)=>n+u.z,0)/mine.length}:STANDS[set.place].mine;sendHost(g,up.filter(u=>!u.rout),at);}
 else if(set.place==='attack')guardTown(up);
 else{holdStill(up);marchAsHost(g,up,{x:up.reduce((n,u)=>n+u.x,0)/up.length,z:up.reduce((n,u)=>n+u.z,0)/up.length},undefined,true);}
}
/** The two sides are one step from each other's throats until he moves: the first order that takes his people off their places, or a blow, begins it. */
export function stirred(g:Game):boolean{
 const r=rosterOf(g);if(r.startedAt!==null)return true;
 return r.mine.some(u=>{const s=r.spots.get(u.id);return u.order==='attack'||!!u.assault||u.hp<u.maxHp||!!s&&Math.hypot(u.x-s.x,u.z-s.z)>6;})||r.theirs.some(u=>u.hp<u.maxHp)||pieces(g,0).some(q=>q.fired>0)||craftOf(g,0).some(c=>!c.quiet);
}
export function beginFight(g:Game,set:FieldSettings){if(rosterOf(g).startedAt===null)setEnemy(g,set);g.state.paused=false;}
/** More people for one side at a clicked place, before or in the middle of the fight. Returns how many came. */
export function reinforce(g:Game,set:FieldSettings,side:0|1,type:FieldKind,count:number,at:Stand):number{
 if(isShipKind(type)||g.fieldSea)return 0; // a fleet has what it sailed with
 if(isAirKind(type)){const S=STANDS[set.place],team=side?enemyTeam(set.place):0;let n=0;for(let i=0;i<count&&craftOf(g,team).length<mostCraft;i++){const c=bringCraft(g,type,team,side?S.theirs:S.mine,side?S.mine:S.theirs,i);if(!c)break;n++;c.station={x:at.x,z:at.z};if(rosterOf(g).startedAt!==null){delete c.quiet;c.free=true;}}return n;}
 if(isGunKind(type)){let n=0;for(let i=0;i<Math.min(count,mostGuns);i++)if(bringGun(g,set,side,type,{x:at.x+(i-(Math.min(count,mostGuns)-1)/2)*7,z:at.z}))n++;return n;}
 const r=rosterOf(g),team=side?enemyTeam(set.place):0,list=side?r.theirs:r.mine,n=Math.min(count,FIELD.most-list.filter(u=>u.hp>0).length);
 if(n<=0||!g.walkable(at.x,at.z))return 0;
 const near=g.state.units.filter(u=>u.team!==team&&fighter(u)).sort((a,b)=>Math.hypot(a.x-at.x,a.z-at.z)-Math.hypot(b.x-at.x,b.z-at.z))[0],facing=near?Math.atan2(near.x-at.x,near.z-at.z):side?0:Math.PI;
 const units=Array.from({length:n},()=>raise(g,type,team,at.x,at.z,set.armies[side].skill,set.age));
 applyTune(g,set.tune);place(g,units,at,facing);list.push(...units);
 if(!side)for(const u of units){u.stationOnArrival=true;u.workReason='Ready';}
 else if(team===3){const id=g.id();for(const u of units)raider(g,u,id,n,1,at,at,false);}
 else if(r.startedAt===null||set.enemy==='still')holdStill(units);
 else if(set.enemy==='attack')sendHost(g,units,near??STANDS[set.place].mine);
 else if(set.place==='attack')guardTown(units);
 else{holdStill(units);marchAsHost(g,units,at,undefined,true);}
 return n;
}

/** Which of the kinds this one is; a gun's crew counts as the gun. */
export function kindOfUnit(g:Game,u:Unit):FieldKind|undefined{
 if(g.fieldSea)return shipKindOf(g,u);
 if(u.gunId!==undefined)return g.state.guns?.list.find(q=>q.id===u.gunId)?.kind;
 if(u.type==='cavalry')return u.horse==='light'?'lightHorse':u.horse==='lancer'?'lancer':u.horse==='chariot'?'chariot':u.horse==='bow'?'horseArcher':u.horse==='elephant'?'elephant':'cavalry';
 if(u.make&&(u.type==='spearman'||u.type==='swordsman'))return u.make==='long'?'longSpear':'curvedSword';
 return u.firearm??((FIELD_KINDS as readonly string[]).includes(u.type)?u.type as FieldKind:undefined);
}
/** Send some of a kind off the field, the worst hurt first. Returns how many went. */
export function sendAway(g:Game,side:0|1,type:FieldKind,count:number):number{
 const r=rosterOf(g),key=side?'theirs':'mine',list=r[key];let gone:Unit[],n=0;
 if(isAirKind(type)){const off=new Set(craftOf(g).filter(c=>(c.team===0)===!side&&c.kind===type).slice(0,count).map(c=>c.id));if(g.state.air)g.state.air.list=g.state.air.list.filter(c=>!off.has(c.id));return off.size;}
 if(isGunKind(type)){
  const team=side?list[0]?.team??FIELD.rival:0,pieces=(g.state.guns?.list??[]).filter(q=>q.team===team&&q.kind===type&&q.phase!=='wreck').slice(0,count),ids=new Set(pieces.map(q=>q.id));n=pieces.length;
  gone=list.filter(u=>u.gunId!==undefined&&ids.has(u.gunId));if(g.state.guns)g.state.guns.list=g.state.guns.list.filter(q=>!ids.has(q.id));
 }else{gone=list.filter(u=>u.hp>0&&kindOfUnit(g,u)===type).sort((a,b)=>a.hp-b.hp).slice(0,count);n=gone.length;}
 if(!gone.length)return n;const off=new Set(gone);r[key]=list.filter(u=>!off.has(u));
 for(const u of gone){u.selected=false;u.hp=0;}for(const u of g.state.units)if(u.target&&off.has(u.target as Unit))u.target=null;
 g.state.units=g.state.units.filter(u=>!off.has(u));return n;
}

// -- how it stands and how it ended ----------------------------------------------------------------------------------------
export type Tally={up:number;ran:number;fell:number;power:number;kinds:{type:UnitType;up:number;of:number}[]};
export function tally(g:Game,units:readonly Unit[]):Tally{
 const away=fledFrom(g);
 const kinds=new Map<UnitType,{type:UnitType;up:number;of:number}>(),t:Tally={up:0,ran:0,fell:0,power:0,kinds:[]};
 for(const u of units){
  const k=kinds.get(u.type)??{type:u.type,up:0,of:0};kinds.set(u.type,k);k.of++;
  if(u.hp<=0||u.prisoner||u.type==='worker')t.fell++;
  else if(away.has(u)||leavingField(u)||u.seaRaid?.phase==='retreat'||u.hp<=u.maxHp*.2)t.ran++;
  else{t.up++;k.up++;t.power+=strength(u)*(.35+.65*(u.nerve??1));}
 }
 t.kinds=[...kinds.values()];return t;
}
/** What told most, blow by blow, for either side. */
const reasons=new WeakMap<Game,[Map<string,number>,Map<string,number>]>();
export function watchBlows(g:Game){
 const why:[Map<string,number>,Map<string,number>]=[new Map(),new Map()];reasons.set(g,why);
 blowWatch.set(g,(team,m)=>{for(const r of m.reasons){
  const cut=/^(.*) ×([\d.]+)$/.exec(r);if(!cut||/orale/.test(cut[1]))continue;
  const gain=Math.log(Number(cut[2])),name=cut[1].replace(/ \(\d+% cohesion\)/,'');if(!Number.isFinite(gain)||Math.abs(gain)<.03)continue;
  // What helps the one who strikes counts for them; what blunts the blow counts for the one struck.
  const side=(team!==0)===(gain>0)?1:0;why[side].set(name,(why[side].get(name)??0)+Math.abs(gain));
 }});
}
export function telling(g:Game,side:0|1):string{let best='',n=0;for(const [k,v] of reasons.get(g)?.[side]??[])if(v>n){n=v;best=k;}return best;}
/** What a raid cost the village: people carried off or killed, houses burnt, goods gone with those who got away. */
export type Cost={taken:number;killed:number;of:number;burnt:number;/** still on fire */burning:number;houses:number;goods:number};
export function raidCost(g:Game):Cost|null{
 const r=rosterOf(g);if(!r.folk.length)return null;const here=new Set(g.state.units),houses=g.state.buildings.filter(b=>b.hp>0&&['house','townhall','warehouse'].includes(b.type)).length;
 return{taken:r.folk.filter(u=>u.hp>0&&(!here.has(u)||u.prisoner?.captorTeam===FIELD.raiders)).length,killed:r.folk.filter(u=>u.hp<=0).length,of:r.folk.length,burnt:r.houses-houses,burning:(g.state.fires?.burning??[]).filter(f=>g.state.buildings.some(b=>b.id===f.bid&&b.hp>0&&['house','townhall','warehouse'].includes(b.type))).length,houses:r.houses,goods:Math.round(r.theirs.filter(u=>u.hp>0&&!here.has(u)).reduce((n,u)=>n+(u.carry||0),0))};
}
/** A stormed town has fallen when nobody fights for it any more and the attackers stand at its hall, or its hall is down. */
export const TOWN_FALLS={seconds:5,men:4,hall:20,town:42} as const;
function fell(g:Game,r:Roster):boolean{
 const hall=g.state.buildings.find(b=>b.type==='townhall'&&b.team===FIELD.rival),F=TOWN_FALLS;if(!g.state.buildings.length||g.fieldPlace&&!g.fieldPlace.startsWith('attack'))return false;const near=(u:Unit,m:number)=>Math.hypot(u.x-TOWN.x,u.z-TOWN.z)<=m;
 const held=!r.theirs.some(u=>!outOfIt(g,u)&&!leavingField(u)&&near(u,F.town))&&r.mine.filter(u=>!outOfIt(g,u)&&!leavingField(u)&&near(u,hall&&hall.hp>0?F.hall:F.town)).length>=F.men;
 if(!held){r.heldAt=undefined;return false;}r.heldAt??=g.state.time;return g.state.time-r.heldAt>=F.seconds;
}
/** What the ground is fought for, step by step. */
function tickGoal(g:Game,set:FieldSettings,goal:Goal,dt:number){
 const r=rosters.get(g),q=r?.goal,land=groundOf(set.place)!;if(!r||!q||r.startedAt===null||q.end)return;q.at-=dt;if(q.at>0)return;const step=.25;q.at=step;
 const up=(l:Unit[])=>l.filter(u=>!outOfIt(g,u)&&!leavingField(u)),mine=up(r.mine),near=(u:Unit)=>Math.hypot(u.x-goal.at.x,u.z-goal.at.z)<=goal.r,since=g.state.time-r.startedAt;
 if(land.lurk&&!r.sprung){const l=up(r.theirs);if(since>50||r.theirs.some(u=>u.hp<u.maxHp)||l.some(o=>mine.some(u=>Math.hypot(u.x-o.x,u.z-o.z)<land.lurk!))){r.sprung=true;g.fieldQuiet=false;if(set.enemy==='attack'){setEnemy(g,set);g.banner(set.place==='forest'?'They were waiting in the trees!':set.place==='night'?'They have heard us!':'Riders from behind the hills!',4);}}}
 if(goal.kind==='through'){const n=r.mine.filter(u=>!outOfIt(g,u)&&!u.rout&&u.z<=goal.at.z+goal.r*.35).length,need=Math.max(1,Math.ceil(r.mine.length*goal.share!));q.share=Math.min(1,n/need);if(n>=need)q.end='won';return;}
 if(goal.kind==='escort'||goal.kind==='rescue'){guide(g,r,goal,mine,up(r.theirs),step);return;}
 const foes=up(r.theirs).filter(near).length,ours=mine.filter(near).length;
 if(goal.kind==='keep'){q.clock=ours>=4&&!foes?q.clock+step:Math.max(0,q.clock-step);q.share=Math.min(1,q.clock/goal.seconds);if(q.clock>=goal.seconds)q.end='won';return;}
 q.share=Math.min(1,since/goal.seconds);q.lostFor=foes>=4&&!ours?q.lostFor+step:0;if(q.lostFor>=6){q.end='lost';return;}
 if(!q.help&&since>=goal.seconds-14){q.help=true;const n=Math.max(8,Math.round(r.mine.length*.35)),back={x:goal.at.x,z:goal.at.z+44};reinforce(g,set,0,'swordsman',n,back);for(const u of r.mine.slice(-n)){u.order='attackmove';u.stationOnArrival=undefined;u.tx=goal.at.x;u.tz=goal.at.z-14;u.attackDestination={x:u.tx,z:u.tz};g.invalidateRoute(u);}g.banner('Help is coming up the road!',5);}
 if(since>=goal.seconds)q.end='won';
}
const freed=new WeakSet<Unit>();
/** A wagon rolls while our people are with it and nobody bars its road; captives run for our lines once somebody has reached them. */
function guide(g:Game,r:Roster,goal:Goal,mine:Unit[],foes:Unit[],step:number){
 const q=r.goal!,by=(l:Unit[],u:Unit,m:number)=>l.filter(o=>Math.hypot(o.x-u.x,o.z-u.z)<=m).length,go=(u:Unit,p:Stand,why:string)=>{u.target=null;u.workReason=why;if(u.order==='move'&&Math.hypot(u.tx-p.x,u.tz-p.z)<1)return;u.order='move';u.stationOnArrival=true;u.tx=p.x;u.tz=p.z;g.invalidateRoute(u);};
 const guests=r.guests??[];for(const u of guests){delete u.emergency;delete u.withdraw;delete u.rout;}
 if(goal.kind==='escort'){
  const u=guests[0],road=goal.road!;if(!u||u.hp<=0||u.prisoner){q.end='lost';return;}
  while(q.clock<road.length&&Math.hypot(u.x-road[q.clock].x,u.z-road[q.clock].z)<4)q.clock++;q.share=q.clock/road.length;if(q.clock>=road.length){q.end='won';return;}
  const ours=by(mine,u,11),near=by(foes,u,7);q.lostFor=near>=3&&!ours?q.lostFor+step:0;if(q.lostFor>=5){q.end='lost';return;}
  if(near||!by(mine,u,26)){u.order='hold';u.workReason=near?'The road is barred':'Waiting for the escort';u.tx=u.x;u.tz=u.z;}else go(u,road[q.clock],'Driving the wagon');return;
 }
 let home=0,left=0;for(const u of guests){if(u.hp<=0||u.prisoner)continue;left++;if(Math.hypot(u.x-goal.at.x,u.z-goal.at.z)<goal.r){home++;continue;}if(freed.has(u)||by(mine,u,8)>0&&by(foes,u,4)===0){freed.add(u);go(u,goal.at,'Running home');}else{u.order='hold';u.target=null;u.workReason='Held captive';}}
 const need=Math.ceil(guests.length*goal.share!);q.share=Math.min(1,home/need);if(home>=need)q.end='won';else if(left<need)q.end='lost';
}
/** For the page: what to do here in one sentence, and how far it has come. */
export function goalOf(g:Game,set:FieldSettings):{text:string;share:number}|null{const l=groundOf(set.place),q=rosters.get(g)?.goal;return l&&q&&!q.end?{text:l.goal.text,share:q.share}:null;}
/** How it ended, in one or two plain sentences. */
function story(g:Game,won:boolean|null,town:boolean):string{
 const c=raidCost(g);if(town)return g.state.buildings.some(b=>b.type==='townhall'&&b.hp>0)?'The town is yours.':'The town has fallen, its hall is down.';
 if(!c)return won===null?'Nobody is left on the field.':won?'The field is yours.':'The field is lost.';
 const lost=[c.taken?`carried off ${c.taken} of ${c.of} villagers`:'',c.killed?`killed ${c.killed}`:'',c.burnt+c.burning?`set ${c.burnt+c.burning} of ${c.houses} houses on fire`:'',c.goods?`got away with ${c.goods} goods`:''].filter(Boolean);
 return(won?'The raiders are gone. ':'The village is theirs. ')+(lost.length?`They ${lost.length>1?lost.slice(0,-1).join(', ')+' and '+lost.at(-1):lost[0]}.`:'They got nothing.');
}
export type Result={/** the first words of the end */story:string;won:boolean|null;mine:Tally;theirs:Tally;seconds:number;why:string};
/** Out of it for good: dead, taken, or gone from the field. Whoever runs may still find heart, and then is in it again. */
export const outOfIt=(g:Game,u:Unit):boolean=>u.hp<=0||lostAtSea(g,u)||!!u.prisoner||u.type==='worker'||fledFrom(g).has(u)||u.frontierArrival?.phase==='gone';
/** It ends only when every single fighter of one side is out of it. No clock, no early verdict. */
export function resultOf(g:Game):Result|null{
 const r=rosterOf(g);if(r.startedAt===null)return null;
 // A side whose planes still fight is not beaten; balloons alone do not count.
 const sky=(ours:boolean)=>craftOf(g).some(c=>c.kind!=='balloon'&&(c.team===0)===ours),lost=r.mine.every(u=>outOfIt(g,u)||u.hp<=u.maxHp*.2&&(u.order==='idle'||u.order==='hold'||leavingField(u))&&u.target===null/* nobody left who can still fight: the rest sit down with their wounds */)&&!sky(true),gone=r.theirs.every(u=>outOfIt(g,u))&&!sky(false);const town=!lost&&!gone&&fell(g,r),goal=!lost&&!gone?r.goal?.end:undefined;if(!lost&&!gone&&!town&&!goal)return null;
 const won=lost&&gone?null:gone||town||goal==='won',land=goal&&groundOf((g.fieldPlace??'').replace(/\d+$/,''));
 return{story:land?(goal==='won'?land.goal.won:land.goal.lost??'The field is lost.'):story(g,won,town),won,mine:tally(g,r.mine),theirs:tally(g,r.theirs),seconds:Math.round(g.state.time-r.startedAt),why:lost&&gone?'':telling(g,won?0:1)};
}
/** The town is won: they stop where they are instead of taking its walls apart. */
export function standEasy(g:Game){for(const u of rosterOf(g).mine){if(u.hp<=0||u.prisoner||leavingField(u))continue;delete u.assault;delete u.playerTactical;delete u.townGoal;u.pillage=-1;u.target=null;u.attackDestination=null;u.massRaidTarget=undefined;u.order='hold';u.stationOnArrival=true;u.tx=u.x;u.tz=u.z;u.workReason='The town is won';g.invalidateRoute(u);}}
/** The numbers he changed, as one line to send. Only what differs from the game is listed. */
export function fieldText(set:FieldSettings):string{
 const army=(a:Army)=>a.groups.filter(x=>x.count).map(x=>x.count+' '+x.type).join(' + ')+' skill '+a.skill,plain=plainTune();
 const tune=(Object.keys(plain) as (keyof Tune)[]).filter(k=>set.tune[k]!==plain[k]).map(k=>k+'='+set.tune[k]).join(' ')||'numbers as in the game';
 return `Hearthwild battle | ${set.place} | age ${set.age} | mine: ${army(set.armies[0])} | theirs: ${army(set.armies[1])} | enemy ${set.enemy} | ${tune}`;
}
