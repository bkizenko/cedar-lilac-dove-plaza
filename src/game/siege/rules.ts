/**
 * SIEGE1 rules and sectional device data (claude/MASTER-BACKLOG-RECONCILED.md ANI-08, MIL-07). Pure data and pure derivation, no Game.
 *
 * Riding: a horse the village already keeps as a working companion (unit.packAnimal, species horse) can be ridden by a person who has
 * learned the method; the pace comes from practice (skills.ts 'riding'), the horse's condition and tack (saddles are real goods).
 * Siege devices: ladders, rams, towers, catapults and trebuchets are built in SECTIONS (a frame, a way of moving, the working part,
 * cover), each section paid in real goods. The forces layer supplies the numbers that matter: the frame's capacity against the load it
 * must bear gives a margin (forces/structure.ts margin and stateOf: sound, strained, failing, collapsed), and carry pace
 * (forces/load.ts carryPace) gives the speed over real grade, surface and mud.
 * Adjustable gameplay units, not claims about historical engines.
 */
import {margin,stateOf} from '../forces/structure';
import type {Carrier,StructureState} from '../forces/rules';

export const SIEGE_RULES=Object.freeze({
 version:1,checkSeconds:1,maxElapsed:5,maxDevices:24,maxMounts:48,maxBreaches:48,maxSieges:16,maxTackJobs:4,maxTameJobs:8,maxSaddles:24,maxLog:24,maxCrew:12,
 riding:{
  /** pace multipliers over walking: bareback and saddled */bareback:1.3,saddled:1.55,/** pace factor = skillBase + skillGain * mastery */skillBase:.8,skillGain:.5,max:2.1,
  mountReach:6,minHorseShare:.5,/** a fall may happen once per this many moving seconds */fallSeconds:60,fallOdds:.07,saddleOddsFactor:.4,fallShare:[.1,.25] as readonly number[],
  saddle:{leather:3,cordage:1,wood:2,workSeconds:45,mastery:0},reach:40,
 },
 device:{
  /** capacity multiplier by state: how well a strained frame still works */perform:{sound:1,strained:.7,failing:.35,collapsed:0} as Record<StructureState,number>,
  /** a device that stays failing this long (sim seconds of engagement) breaks */failingBreakSeconds:12,
  buildReach:40,helpers:2,crewRadius:3.5,standoff:1.4,blockedGiveUp:90,loadPerCrew:60,
  /** per-second wear while engaged as a share of max hp; storm adds */wearPerSecond:.0004,
 },
 defence:{
  /** defenders and workers act on devices within this reach of their wall */reach:26,sallyDamage:1.1,missileDamage:.7,missileRange:42,sallyRange:9,
  crewHitSeconds:5,crewHit:3,repairSeconds:4,repairShare:.08,repairWoodPerHp:.1,repairUnderFire:.5,breachRally:8,rallyMetres:6,breachWidth:3,
  /** a keeper of a violent cult camp fights harder: repair and sally scale */cult:1.3,
 },
 effect:{ramSeconds:6,ramDamage:30,missileSeconds:{catapult:14,trebuchet:26,ballista:9,bombard:48,siegeGun:13,mortar:20,heavyGun:22,railGun:75} as Record<string,number>,missileDamage:{catapult:16,trebuchet:62,ballista:5,bombard:170,siegeGun:46,mortar:50,heavyGun:240,railGun:900} as Record<string,number>,
  stonePerShot:{catapult:1,trebuchet:3,ballista:0,bombard:3,siegeGun:0,mortar:1,heavyGun:0,railGun:0} as Record<string,number>,/** one bolt, one man */boltDamage:26,splash:{catapult:2.5,trebuchet:5,ballista:0,bombard:6,siegeGun:4,mortar:9,heavyGun:16,railGun:40} as Record<string,number>,splashRadius:{catapult:3,trebuchet:5,ballista:0,bombard:4,siegeGun:3,mortar:6,heavyGun:9,railGun:16} as Record<string,number>,
  climbSeconds:8,climbDamage:2.2,takeSeconds:16,takeShare:.35,wallBonusPerStorey:.12,
  /** seconds for four people to heap a way up to the top of a wall, by what the wall is */rampSeconds:{wood:130,stone:260,earth:200},
  /** seconds for four people to dig under a wall and prop it, and the share of its strength lost when the props burn, or powder goes off */mineSeconds:200,mineShare:1.05,powderShare:1.6,minePowder:6,neighbourShare:.4,/** where the gallery begins */mineGap:18,
  /** a gallery is heard by those above: chance each 5 s for every defender near the wall, up to four */heard:.02,heardMetres:14},
 /** wooden engines burn. Hides turn most brands; the crew beats the fire out */fire:{chance:.1,seconds:14,share:.028,wet:.3},
 /** an engine left alone among the enemy is theirs after this long */capture:{seconds:8,near:4,clear:12},
 /** earth piled behind and before a wall: what one section takes */bank:{wood:4,seconds:60,reach:30,hands:3},
 /** rival appetite (AI policy, not a rule): the same rules bind every society */rival:{reviewSeconds:20,maxDevices:2,crewSize:4,standoffMetres:70,maxRiders:4,tameSeconds:90,tameReach:45,tameWood:2},
 /** a device walks a real route; the search is rebuilt when the target moves or the ground changes */route:{replanSeconds:25,goalSlack:6,budget:96000,arrive:2.5},
});
const R=SIEGE_RULES;

export const DEVICE_KINDS=['ladder','mantlet','ram','ramp','mine','tower','ballista','catapult','pavise','trebuchet','bombard','siegeGun','mortar','heavyGun','railGun'] as const;
export type DeviceKind=typeof DEVICE_KINDS[number];
export const SECTION_SLOTS=['frame','mobility','working','engine','cover','fitting'] as const;
export type SectionSlot=typeof SECTION_SLOTS[number];
export type SectionCost={wood:number;stone:number;/** from the metal store */iron?:number;copper?:number;items:Record<string,number>};
export type SectionDef={id:string;kind:DeviceKind;slot:SectionSlot;name:string;cost:SectionCost;workSeconds:number;
 /** load units the section adds to the device's own weight */mass:number;/** load the section can bear (the frame and mobility carry the rest) */capacity:number;hp:number;
 /** how hard the working or engine part hits (ram beam, arm, counterweight) */power?:number;/** share of missile fire turned aside (hides, roofs) */cover?:number;/** storeys the section adds (towers) */storeys?:number};
const S=(d:SectionDef)=>d;
const c=(wood:number,stone=0,items:Record<string,number>={}):SectionCost=>({wood,stone,items});
export const SECTION_DEFS:Readonly<Record<string,SectionDef>>=Object.freeze({
 'ladder.rails':S({id:'ladder.rails',kind:'ladder',slot:'frame',name:'Long rails',cost:c(6),workSeconds:20,mass:20,capacity:100,hp:30}),
 'ladder.rungs':S({id:'ladder.rungs',kind:'ladder',slot:'working',name:'Pegged rungs',cost:c(4,0,{cordage:2}),workSeconds:15,mass:10,capacity:40,hp:20,power:1}),
 'ladder.hooks':S({id:'ladder.hooks',kind:'ladder',slot:'fitting',name:'Wall hooks',cost:c(1,0,{cordage:1}),workSeconds:8,mass:3,capacity:10,hp:5}),
 'ram.frame':S({id:'ram.frame',kind:'ram',slot:'frame',name:'Timber frame',cost:c(14,0,{cordage:2}),workSeconds:40,mass:90,capacity:200,hp:70}),
 'ram.wheels':S({id:'ram.wheels',kind:'ram',slot:'mobility',name:'Axles and wheels',cost:c(6,0,{cordage:1}),workSeconds:25,mass:30,capacity:80,hp:30}),
 'ram.beam':S({id:'ram.beam',kind:'ram',slot:'working',name:'Slung beam',cost:c(10,0,{cordage:2}),workSeconds:30,mass:70,capacity:70,hp:40,power:1}),
 'ram.roof':S({id:'ram.roof',kind:'ram',slot:'cover',name:'Hide roof',cost:c(8,0,{rawHide:3}),workSeconds:25,mass:40,capacity:20,hp:25,cover:.5}),
 'tower.frame':S({id:'tower.frame',kind:'tower',slot:'frame',name:'Braced frame',cost:c(30,0,{cordage:4}),workSeconds:70,mass:220,capacity:400,hp:110}),
 'tower.wheels':S({id:'tower.wheels',kind:'tower',slot:'mobility',name:'Heavy wheels',cost:c(12,0,{cordage:2}),workSeconds:40,mass:60,capacity:160,hp:50}),
 'tower.storeys':S({id:'tower.storeys',kind:'tower',slot:'working',name:'Fighting storeys',cost:c(16,0,{cordage:2}),workSeconds:45,mass:120,capacity:100,hp:50,storeys:2}),
 'tower.hides':S({id:'tower.hides',kind:'tower',slot:'cover',name:'Wet hides',cost:c(6,0,{rawHide:4}),workSeconds:25,mass:40,capacity:20,hp:25,cover:.6}),
 'tower.bridge':S({id:'tower.bridge',kind:'tower',slot:'fitting',name:'Drop bridge',cost:c(8,0,{cordage:2}),workSeconds:25,mass:30,capacity:30,hp:15,power:1}),
 'cat.frame':S({id:'cat.frame',kind:'catapult',slot:'frame',name:'Stout frame',cost:c(18,0,{cordage:2}),workSeconds:45,mass:120,capacity:150,hp:60}),
 'cat.wheels':S({id:'cat.wheels',kind:'catapult',slot:'mobility',name:'Axles and wheels',cost:c(6,0,{cordage:1}),workSeconds:25,mass:30,capacity:60,hp:30}),
 'cat.arm':S({id:'cat.arm',kind:'catapult',slot:'engine',name:'Throwing arm',cost:c(8,0,{cordage:6}),workSeconds:35,mass:40,capacity:50,hp:25,power:1}),
 'cat.sinew':S({id:'cat.sinew',kind:'catapult',slot:'fitting',name:'Twisted cord bundle',cost:c(0,0,{cordage:8}),workSeconds:30,mass:20,capacity:20,hp:10,power:.4}),
 'treb.frame':S({id:'treb.frame',kind:'trebuchet',slot:'frame',name:'A-frame and base',cost:c(40,0,{cordage:6}),workSeconds:90,mass:400,capacity:800,hp:130}),
 'treb.skids':S({id:'treb.skids',kind:'trebuchet',slot:'mobility',name:'Heavy skids',cost:c(14,0,{cordage:3}),workSeconds:40,mass:80,capacity:300,hp:50}),
 'treb.arm':S({id:'treb.arm',kind:'trebuchet',slot:'engine',name:'Long throwing arm',cost:c(16,0,{cordage:4}),workSeconds:55,mass:120,capacity:200,hp:45,power:1}),
 'treb.counterweight':S({id:'treb.counterweight',kind:'trebuchet',slot:'working',name:'Stone-filled counterweight',cost:c(6,30),workSeconds:50,mass:600,capacity:150,hp:30,power:1.2}),
 'treb.sling':S({id:'treb.sling',kind:'trebuchet',slot:'fitting',name:'Cloth sling',cost:c(0,0,{cordage:4,cloth:1}),workSeconds:20,mass:6,capacity:50,hp:5}),
 'mantlet.frame':S({id:'mantlet.frame',kind:'mantlet',slot:'frame',name:'Propped frame',cost:c(4,0,{cordage:1}),workSeconds:12,mass:18,capacity:20,hp:30}),
 'mantlet.screen':S({id:'mantlet.screen',kind:'mantlet',slot:'cover',name:'Wicker screen',cost:c(3),workSeconds:12,mass:12,capacity:12,hp:30,cover:.5}),
 'pavise.board':S({id:'pavise.board',kind:'pavise',slot:'frame',name:'Tall boards',cost:c(5),workSeconds:16,mass:14,capacity:14,hp:40}),
 'pavise.face':S({id:'pavise.face',kind:'pavise',slot:'cover',name:'Hide face and prop',cost:c(1,0,{rawHide:1}),workSeconds:10,mass:6,capacity:8,hp:25,cover:.65}),
 'ramp.logs':S({id:'ramp.logs',kind:'ramp',slot:'frame',name:'Log cribs and bundles of brush',cost:c(10),workSeconds:20,mass:60,capacity:70,hp:220}),
 'ramp.baskets':S({id:'ramp.baskets',kind:'ramp',slot:'working',name:'Earth baskets',cost:c(2),workSeconds:10,mass:20,capacity:20,hp:60,power:1}),
 'mine.props':S({id:'mine.props',kind:'mine',slot:'frame',name:'Pit props',cost:c(10),workSeconds:20,mass:50,capacity:60,hp:120}),
 'mine.picks':S({id:'mine.picks',kind:'mine',slot:'working',name:'Picks and baskets',cost:c(2),workSeconds:10,mass:14,capacity:18,hp:40,power:1}),
 'bal.stand':S({id:'bal.stand',kind:'ballista',slot:'frame',name:'Stand and stock',cost:c(10,0,{cordage:1}),workSeconds:35,mass:50,capacity:70,hp:40}),
 'bal.springs':S({id:'bal.springs',kind:'ballista',slot:'engine',name:'Two springs of twisted cord',cost:{wood:2,stone:0,copper:2,items:{cordage:6}},workSeconds:40,mass:24,capacity:32,hp:20,power:1}),
 'bom.bed':S({id:'bom.bed',kind:'bombard',slot:'frame',name:'Oak bed and wedges',cost:c(30,0,{cordage:3}),workSeconds:60,mass:260,capacity:1090,hp:120}),
 'bom.barrel':S({id:'bom.barrel',kind:'bombard',slot:'engine',name:'Hooped iron barrel',cost:{wood:6,stone:0,iron:24,items:{}},workSeconds:120,mass:700,capacity:120,hp:120,power:1.4}),
 'gun.carriage':S({id:'gun.carriage',kind:'siegeGun',slot:'frame',name:'Two-wheeled carriage',cost:c(18,0,{cordage:2}),workSeconds:50,mass:90,capacity:300,hp:70}),
 'gun.barrel':S({id:'gun.barrel',kind:'siegeGun',slot:'engine',name:'Cast barrel',cost:{wood:0,stone:0,iron:16,items:{}},workSeconds:80,mass:210,capacity:60,hp:90,power:1}),
 'mor.bed':S({id:'mor.bed',kind:'mortar',slot:'frame',name:'Low bed',cost:c(10,0,{cordage:1}),workSeconds:30,mass:50,capacity:160,hp:60}),
 'mor.pot':S({id:'mor.pot',kind:'mortar',slot:'engine',name:'Short wide barrel',cost:{wood:0,stone:0,iron:10,items:{}},workSeconds:60,mass:110,capacity:40,hp:70,power:1}),
 'hea.carriage':S({id:'hea.carriage',kind:'heavyGun',slot:'frame',name:'Steel carriage with recoil gear',cost:{wood:8,stone:0,iron:20,items:{}},workSeconds:80,mass:300,capacity:800,hp:180}),
 'hea.barrel':S({id:'hea.barrel',kind:'heavyGun',slot:'engine',name:'Rifled steel barrel',cost:{wood:2,stone:0,iron:24,items:{}},workSeconds:110,mass:420,capacity:120,hp:160,power:1.2}),
 'rai.truck':S({id:'rai.truck',kind:'railGun',slot:'frame',name:'Rail trucks',cost:{wood:20,stone:0,iron:40,items:{}},workSeconds:140,mass:900,capacity:2700,hp:260}),
 'rai.barrel':S({id:'rai.barrel',kind:'railGun',slot:'engine',name:'Very long steel barrel',cost:{wood:2,stone:0,iron:60,items:{}},workSeconds:180,mass:1400,capacity:300,hp:220,power:1.5}),
});
export const sectionDef=(id:string)=>Object.hasOwn(SECTION_DEFS,id)?SECTION_DEFS[id]:undefined;

export type DeviceKindDef={id:DeviceKind;name:string;gate:string;role:'escalade'|'breach'|'missile'|'cover'|'ramp'|'mine';/** the age it belongs to */age:number;/** can be made by a host before the town, from the trees that stand there */onSpot?:true;/** share of its pace it keeps on the way */haul?:number;/** what one shot eats besides stone */ammo?:{iron?:number;items?:Record<string,number>};
 /** plain words: what it is good and bad against, and what a town does about it */good:string;bad:string;answer:string;carrier:Carrier;minCrew:number;maxCrew:number;
 /** missile range band in metres (0 for contact devices) */range:number;minRange:number;sections:readonly string[];
 /** load the frame must bear besides its own weight */payload:number;
 /** what the working load adds when the device is used (ram recoil, arm swing, wind on a tower) */dynamic:'recoil'|'wind'|'swing'|'wall'|'none';
 targets:readonly ('palisade'|'stonewall'|'gate'|'watchtower'|'townhall'|'any')[];note:string};
export const DEVICE_DEFS:Readonly<Record<DeviceKind,DeviceKindDef>>=Object.freeze({
 ladder:{id:'ladder',name:'Assault ladders',gate:'siege:ladder',role:'escalade',carrier:'person',minCrew:2,maxCrew:6,range:0,minRange:0,sections:['ladder.rails','ladder.rungs','ladder.hooks'],payload:90,dynamic:'none',targets:['palisade','stonewall','gate','watchtower'],age:1,onSpot:true,good:'low walls with few guards',bad:'a guarded wall',answer:'men on the wall, taller walls',note:'Carried by the crew; climbers fight the wall guards and can open a gate from above'},
 ram:{id:'ram',name:'Battering ram',gate:'siege:ram',role:'breach',carrier:'handcart',minCrew:3,maxCrew:6,range:0,minRange:0,sections:['ram.frame','ram.wheels','ram.beam','ram.roof'],payload:60,dynamic:'recoil',targets:['palisade','stonewall','gate','townhall','watchtower'],age:2,onSpot:true,good:'gates and timber walls',bad:'thick stone, banks of earth',answer:'a ditch, fire from above, a sally',note:'A roofed beam on wheels that breaks a wall or gate'},
 tower:{id:'tower',name:'Siege tower',gate:'siege:tower',role:'escalade',carrier:'handcart',minCrew:4,maxCrew:8,range:0,minRange:0,sections:['tower.frame','tower.wheels','tower.storeys','tower.hides','tower.bridge'],payload:160,dynamic:'wind',targets:['palisade','stonewall','gate','watchtower'],age:3,good:'high walls on level ground',bad:'soft or sloping ground, fire',answer:'a ditch, fire, stone throwers',note:'A hide-covered tower that puts a storm of fighters on the wall at once'},
 catapult:{id:'catapult',name:'Throwing engine',gate:'siege:catapult',role:'missile',carrier:'handcart',minCrew:2,maxCrew:4,range:55,minRange:12,sections:['cat.frame','cat.wheels','cat.arm','cat.sinew'],payload:40,dynamic:'swing',targets:['any'],age:3,good:'men on the wall, timber, houses',bad:'stone walls',answer:'a sally, stone walls',note:'Hurls stone over the wall; one stone a shot from the stores'},
 trebuchet:{id:'trebuchet',name:'Trebuchet',gate:'siege:trebuchet',role:'missile',carrier:'sled',minCrew:4,maxCrew:8,range:120,minRange:30,sections:['treb.frame','treb.skids','treb.arm','treb.counterweight','treb.sling'],payload:120,dynamic:'swing',targets:['any'],age:4,good:'tall stone walls, from beyond bowshot',bad:'banks of earth, anything that moves',answer:'a sally, earth behind the wall',note:'A counterweight engine that batters walls from afar; heavy to move and to feed'},
 mantlet:{id:'mantlet',name:'Mantlet',gate:'siege:mantlet',role:'cover',carrier:'person',minCrew:2,maxCrew:3,range:0,minRange:0,sections:['mantlet.frame','mantlet.screen'],payload:8,dynamic:'none',targets:['palisade','stonewall','gate','watchtower','townhall'],
  age:1,onSpot:true,good:'arrows',bad:'guns, stones, a sally',answer:'a sally, stone throwers',note:'A wicker screen carried in front of diggers, archers and rams'},
 pavise:{id:'pavise',name:'Pavise',gate:'siege:pavise',role:'cover',carrier:'person',minCrew:2,maxCrew:3,range:0,minRange:0,sections:['pavise.board','pavise.face'],payload:6,dynamic:'none',targets:['palisade','stonewall','gate','watchtower','townhall'],
  age:4,onSpot:true,good:'arrows and crossbow bolts',bad:'guns, a sally',answer:'a sally, guns',note:'A tall standing shield that bowmen load behind'},
 ramp:{id:'ramp',name:'Earth ramp',gate:'siege:ramp',role:'ramp',carrier:'person',minCrew:4,maxCrew:12,range:0,minRange:0,sections:['ramp.logs','ramp.baskets'],payload:30,dynamic:'none',targets:['palisade','stonewall'],
  age:2,onSpot:true,good:'any wall, given hands and time',bad:'archers above, a short siege',answer:'arrows on the diggers, help from outside',note:'Earth, stone and logs heaped until people can walk over the wall'},
 mine:{id:'mine',name:'Mine',gate:'siege:mine',role:'mine',carrier:'person',minCrew:3,maxCrew:6,range:0,minRange:0,sections:['mine.props','mine.picks'],payload:30,dynamic:'none',targets:['stonewall','watchtower'],
  age:2,onSpot:true,good:'heavy stone walls',bad:'wet ground, listeners in the town',answer:'a flooded moat, digging to meet them',note:'A gallery under the wall on wooden props. The props are burnt, or powder is packed in, and the wall falls'},
 ballista:{id:'ballista',name:'Bolt thrower',gate:'siege:ballista',role:'missile',carrier:'handcart',minCrew:2,maxCrew:3,range:62,minRange:8,sections:['bal.stand','bal.springs'],payload:20,dynamic:'swing',targets:['any'],
  age:3,good:'men on a wall, one at a time',bad:'the wall itself',answer:'cover on the wall, a sally',note:'Two springs of twisted cord throw a heavy bolt at one man after another'},
 bombard:{id:'bombard',name:'Bombard',gate:'siege:bombard',role:'missile',carrier:'sled',minCrew:4,maxCrew:8,range:80,minRange:20,sections:['bom.bed','bom.barrel'],payload:80,dynamic:'recoil',targets:['any'],
  age:5,haul:.45,ammo:{items:{gunpowder:2}},good:'tall stone walls',bad:'banks of earth, haste, the open field',answer:'earth walls, a sally between shots, patching at night',note:'A huge barrel of iron staves that throws stone balls, slowly'},
 siegeGun:{id:'siegeGun',name:'Siege cannon',gate:'siege:cannon',role:'missile',carrier:'draftCart',minCrew:3,maxCrew:6,range:105,minRange:12,sections:['gun.carriage','gun.barrel'],payload:40,dynamic:'recoil',targets:['any'],
  age:5,ammo:{iron:1,items:{gunpowder:1}},good:'stone walls and gates',bad:'low walls banked with earth',answer:'low walls banked with earth, guns of their own',note:'Iron balls again and again at one place until the wall comes down'},
 mortar:{id:'mortar',name:'Mortar',gate:'siege:mortar',role:'missile',carrier:'handcart',minCrew:2,maxCrew:4,range:85,minRange:24,sections:['mor.bed','mor.pot'],payload:30,dynamic:'recoil',targets:['any'],
  age:5,ammo:{items:{gunpowder:1}},good:'houses and stores behind any wall',bad:'the wall itself',answer:'stone roofs, scattered stores',note:'Throws high, over the wall, and sets roofs alight'},
 heavyGun:{id:'heavyGun',name:'Heavy howitzer',gate:'siege:heavyGun',role:'missile',carrier:'draftCart',minCrew:4,maxCrew:8,range:230,minRange:40,sections:['hea.carriage','hea.barrel'],payload:60,dynamic:'recoil',targets:['any'],
  age:7,ammo:{items:{shell:1}},good:'any wall, from out of sight',bad:'planes, a short supply of shells',answer:'trenches, planes, guns that reach farther',note:'High explosive shells: an old wall is only a mark for it'},
 railGun:{id:'railGun',name:'Railway gun',gate:'siege:railGun',role:'missile',carrier:'draftCart',minCrew:6,maxCrew:12,range:420,minRange:90,sections:['rai.truck','rai.barrel'],payload:120,dynamic:'recoil',targets:['any'],
  age:7,ammo:{items:{shell:4}},good:'forts far away',bad:'planes; it goes only where rails lie',answer:'planes, breaking the line',note:'Too heavy for any road. It fires from the rails it stands on'},
});
export const deviceDef=(k:string)=>Object.hasOwn(DEVICE_DEFS,k)?DEVICE_DEFS[k as DeviceKind]:undefined;
export const isDeviceKind=(k:unknown):k is DeviceKind=>typeof k==='string'&&Object.hasOwn(DEVICE_DEFS,k);

export type DerivedDevice={mass:number;capacity:number;hp:number;power:number;cover:number;storeys:number;demand:number;margin:number;state:StructureState;
 workSeconds:number;cost:SectionCost;minCrew:number};
/** Load the structure must carry: its own weight (half bears on the frame), the payload, and the working load for its kind.
 * windStrength is the E2 wind force (clear .72); only towers feel it. */
export function demandOf(kind:DeviceKind,mass:number,power:number,storeys:number,windStrength=.72){
 const d=DEVICE_DEFS[kind];let load=mass*.5+d.payload;
 if(d.dynamic==='recoil')load+=power*(d.role==='missile'?mass*.3:90);
 else if(d.dynamic==='swing')load+=power*(kind==='trebuchet'?160:kind==='ballista'?25:55);
 else if(d.dynamic==='wind')load+=mass*.12*Math.max(0,windStrength)/.72*Math.max(1,storeys);
 return load;
}
/** Pure: what the joined sections add up to, scaled by condition (hp share) and wind. */
export function deriveDevice(kind:DeviceKind,sections:readonly string[],condition=1,windStrength=.72):DerivedDevice{
 const out:DerivedDevice={mass:0,capacity:0,hp:0,power:0,cover:0,storeys:0,demand:0,margin:Infinity,state:'sound',workSeconds:0,cost:{wood:0,stone:0,items:{}},minCrew:DEVICE_DEFS[kind].minCrew};
 for(const id of sections){const s=sectionDef(id);if(!s||s.kind!==kind)continue;
  out.mass+=s.mass;out.capacity+=s.capacity;out.hp+=s.hp;out.power+=s.power??0;out.cover+=s.cover??0;out.storeys+=s.storeys??0;out.workSeconds+=s.workSeconds;
  if(s.cost.iron)out.cost.iron=(out.cost.iron??0)+s.cost.iron;if(s.cost.copper)out.cost.copper=(out.cost.copper??0)+s.cost.copper;
  out.cost.wood+=s.cost.wood;out.cost.stone+=s.cost.stone;for(const[k,n]of Object.entries(s.cost.items))out.cost.items[k]=(out.cost.items[k]||0)+n;}
 out.cover=Math.min(.8,out.cover);out.capacity*=Math.max(0,Math.min(1,condition));
 out.demand=demandOf(kind,out.mass,out.power,out.storeys,windStrength);out.margin=margin(out.capacity,out.demand);out.state=stateOf(out.margin);return out;
}
/** Plan shape problems (unknown sections, a section of another kind, a missing frame). Empty = sound. */
export function planProblems(kind:DeviceKind):string[]{
 const d=DEVICE_DEFS[kind],out:string[]=[];
 for(const id of d.sections){const s=sectionDef(id);if(!s)out.push(`${kind}: unknown section ${id}`);else if(s.kind!==kind)out.push(`${kind}: ${id} belongs to ${s.kind}`);}
 if(sectionDef(d.sections[0])?.slot!=='frame')out.push(`${kind}: the frame comes first`);
 return out;
}
/** Era each gate needs when the methods layer is off (the legacy age rule). */
export const GATE_ERA:Readonly<Record<string,number>>=Object.freeze({'ride:horseback':1,'ride:tack':2,'siege:ladder':1,'siege:ram':2,'siege:tower':3,'siege:catapult':3,'siege:trebuchet':4,'siege:mantlet':1,'siege:ramp':2,'siege:mine':2,'siege:ballista':3,'siege:pavise':4,'siege:bombard':5,'siege:cannon':5,'siege:mortar':5,'siege:heavyGun':7,'siege:railGun':7});
export const GATE_NAMES:Readonly<Record<string,string>>=Object.freeze({'ride:horseback':'riding a horse','ride:tack':'saddle and tack','siege:ladder':'assault ladders','siege:ram':'a battering ram','siege:tower':'a siege tower','siege:catapult':'a throwing engine','siege:trebuchet':'a trebuchet','siege:mantlet':'a mantlet','siege:ramp':'heaping a ramp','siege:mine':'digging under walls','siege:ballista':'a bolt thrower','siege:pavise':'a pavise','siege:bombard':'a bombard','siege:cannon':'a siege cannon','siege:mortar':'a mortar','siege:heavyGun':'a heavy howitzer','siege:railGun':'a railway gun'});
export const perform=(s:StructureState)=>R.device.perform[s];

/* ---------- what a wall is, and what each means does to it ---------- */
export type WallMatter='wood'|'stone'|'earth';
/** Wood splinters, tall stone cracks and topples, and a bank of earth swallows the ball. One table for the game, its rulers and the battle page. */
export const VERSUS:Readonly<Partial<Record<DeviceKind,Record<WallMatter,number>>>>=Object.freeze({
 ram:{wood:1,stone:.45,earth:.12},catapult:{wood:1,stone:.35,earth:.1},ballista:{wood:.3,stone:.05,earth:.02},trebuchet:{wood:1.2,stone:1,earth:.3},
 bombard:{wood:1.4,stone:1.5,earth:.3},siegeGun:{wood:1.4,stone:1.2,earth:.22},mortar:{wood:.6,stone:.3,earth:.2},heavyGun:{wood:2,stone:2,earth:1},railGun:{wood:2,stone:2,earth:1.3}});
const WALLS:readonly string[]=['palisade','gate','stonewall','keep'];
type WallLike={type:string;banked?:number};
export const matterOfWall=(b:WallLike):WallMatter=>(b.banked??0)>=1?'earth':b.type==='stonewall'||b.type==='keep'?'stone':'wood';
export const versus=(k:DeviceKind,b:WallLike)=>WALLS.includes(b.type)?VERSUS[k]?.[matterOfWall(b)]??1:1;
/** Guns are iron and earth does not burn. */
export const burns=(k:DeviceKind)=>!['bombard','siegeGun','mortar','heavyGun','railGun','ramp','mine'].includes(k);
/** Seconds one engine with its crew needs, once in place, to open this wall. Infinity: never. */
export function breachTime(k:DeviceKind,b:WallLike&{hp:number},crew:number=DEVICE_DEFS[k].maxCrew):number{
 const d=DEVICE_DEFS[k],E=R.effect,m=matterOfWall(b),hands=Math.min(1.3,.7+crew*.1);
 if(!d.targets.includes('any')&&!d.targets.includes(b.type as never))return Infinity;
 switch(d.role){
  case 'cover':return Infinity;case 'escalade':return E.takeSeconds*1.5;case 'ramp':return E.rampSeconds[m]*4/Math.max(1,crew);case 'mine':return m==='wood'?Infinity:E.mineSeconds*4/Math.max(1,crew);
  case 'breach':return b.hp/(E.ramDamage*hands*versus(k,b))*E.ramSeconds;
  default:return b.hp/Math.max(.01,E.missileDamage[k]*hands*versus(k,b)*.9)*E.missileSeconds[k];
 }
}
/** Means that are no engines of this table; they live where they always did. For the battle page and the sheets. */
export const OTHER_MEANS=Object.freeze([
 {id:'fire',name:'Brands and brush',age:0,where:'breakIn.ts, townWar.ts',good:'timber walls and thatch',bad:'stone, rain',answer:'stone, water, wet hides'},
 {id:'axes',name:'Axes and picks',age:0,where:'approach.ts',good:'timber walls, at a price',bad:'stone',answer:'men above them'},
 {id:'fieldGun',name:'Field gun',age:6,where:'unit fieldGun',good:'men in the open, gates',bad:'banks of earth',answer:'trenches, guns'},
 {id:'tank',name:'Tank',age:7,where:'unit tank',good:'men and guns in the open',bad:'mud, want of fuel',answer:'field guns, ditches'},
 {id:'plane',name:'Bombers',age:7,where:'eras/flights.ts',good:'stores and guns behind any wall',bad:'guns that look up',answer:'field guns near the mark, planes'},
 {id:'rocket',name:'Rocket',age:8,where:'eras/atomic/rockets.ts',good:'a whole town',bad:'the answer that comes back',answer:'rockets of their own'}] as const);
