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
 version:1,checkSeconds:1,maxElapsed:5,maxDevices:24,maxMounts:48,maxBreaches:48,maxSieges:16,maxTackJobs:4,maxTameJobs:8,maxSaddles:24,maxLog:24,maxCrew:8,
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
 effect:{ramSeconds:6,ramDamage:30,missileSeconds:{catapult:14,trebuchet:26} as Record<string,number>,missileDamage:{catapult:16,trebuchet:62} as Record<string,number>,
  stonePerShot:{catapult:1,trebuchet:3} as Record<string,number>,splash:{catapult:2.5,trebuchet:5} as Record<string,number>,splashRadius:{catapult:3,trebuchet:5} as Record<string,number>,
  climbSeconds:8,climbDamage:2.2,takeSeconds:16,takeShare:.35,wallBonusPerStorey:.12},
 /** rival appetite (AI policy, not a rule): the same rules bind every society */rival:{reviewSeconds:20,maxDevices:2,crewSize:4,standoffMetres:70,maxRiders:4,tameSeconds:90,tameReach:45,tameWood:2},
 /** a device walks a real route; the search is rebuilt when the target moves or the ground changes */route:{replanSeconds:25,goalSlack:6,budget:96000,arrive:2.5},
});
const R=SIEGE_RULES;

export const DEVICE_KINDS=['ladder','ram','tower','catapult','trebuchet'] as const;
export type DeviceKind=typeof DEVICE_KINDS[number];
export const SECTION_SLOTS=['frame','mobility','working','engine','cover','fitting'] as const;
export type SectionSlot=typeof SECTION_SLOTS[number];
export type SectionCost={wood:number;stone:number;items:Record<string,number>};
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
});
export const sectionDef=(id:string)=>Object.hasOwn(SECTION_DEFS,id)?SECTION_DEFS[id]:undefined;

export type DeviceKindDef={id:DeviceKind;name:string;gate:string;role:'escalade'|'breach'|'missile';carrier:Carrier;minCrew:number;maxCrew:number;
 /** missile range band in metres (0 for contact devices) */range:number;minRange:number;sections:readonly string[];
 /** load the frame must bear besides its own weight */payload:number;
 /** what the working load adds when the device is used (ram recoil, arm swing, wind on a tower) */dynamic:'recoil'|'wind'|'swing'|'wall'|'none';
 targets:readonly ('palisade'|'stonewall'|'gate'|'watchtower'|'townhall'|'any')[];note:string};
export const DEVICE_DEFS:Readonly<Record<DeviceKind,DeviceKindDef>>=Object.freeze({
 ladder:{id:'ladder',name:'Assault ladders',gate:'siege:ladder',role:'escalade',carrier:'person',minCrew:2,maxCrew:6,range:0,minRange:0,sections:['ladder.rails','ladder.rungs','ladder.hooks'],payload:90,dynamic:'none',targets:['palisade','stonewall','gate','watchtower'],note:'Carried by the crew; climbers fight the wall guards and can open a gate from above'},
 ram:{id:'ram',name:'Battering ram',gate:'siege:ram',role:'breach',carrier:'handcart',minCrew:3,maxCrew:6,range:0,minRange:0,sections:['ram.frame','ram.wheels','ram.beam','ram.roof'],payload:60,dynamic:'recoil',targets:['palisade','stonewall','gate','townhall','watchtower'],note:'A roofed beam on wheels that breaks a wall or gate'},
 tower:{id:'tower',name:'Siege tower',gate:'siege:tower',role:'escalade',carrier:'handcart',minCrew:4,maxCrew:8,range:0,minRange:0,sections:['tower.frame','tower.wheels','tower.storeys','tower.hides','tower.bridge'],payload:160,dynamic:'wind',targets:['palisade','stonewall','gate','watchtower'],note:'A hide-covered tower that puts a storm of fighters on the wall at once'},
 catapult:{id:'catapult',name:'Throwing engine',gate:'siege:catapult',role:'missile',carrier:'handcart',minCrew:2,maxCrew:4,range:55,minRange:12,sections:['cat.frame','cat.wheels','cat.arm','cat.sinew'],payload:40,dynamic:'swing',targets:['any'],note:'Hurls stone over the wall; one stone a shot from the stores'},
 trebuchet:{id:'trebuchet',name:'Trebuchet',gate:'siege:trebuchet',role:'missile',carrier:'sled',minCrew:4,maxCrew:8,range:120,minRange:30,sections:['treb.frame','treb.skids','treb.arm','treb.counterweight','treb.sling'],payload:120,dynamic:'swing',targets:['any'],note:'A counterweight engine that batters walls from afar; heavy to move and to feed'},
});
export const deviceDef=(k:string)=>Object.hasOwn(DEVICE_DEFS,k)?DEVICE_DEFS[k as DeviceKind]:undefined;
export const isDeviceKind=(k:unknown):k is DeviceKind=>typeof k==='string'&&Object.hasOwn(DEVICE_DEFS,k);

export type DerivedDevice={mass:number;capacity:number;hp:number;power:number;cover:number;storeys:number;demand:number;margin:number;state:StructureState;
 workSeconds:number;cost:SectionCost;minCrew:number};
/** Load the structure must carry: its own weight (half bears on the frame), the payload, and the working load for its kind.
 * windStrength is the E2 wind force (clear .72); only towers feel it. */
export function demandOf(kind:DeviceKind,mass:number,power:number,storeys:number,windStrength=.72){
 const d=DEVICE_DEFS[kind];let load=mass*.5+d.payload;
 if(d.dynamic==='recoil')load+=power*90;
 else if(d.dynamic==='swing')load+=power*(kind==='trebuchet'?160:55);
 else if(d.dynamic==='wind')load+=mass*.12*Math.max(0,windStrength)/.72*Math.max(1,storeys);
 return load;
}
/** Pure: what the joined sections add up to, scaled by condition (hp share) and wind. */
export function deriveDevice(kind:DeviceKind,sections:readonly string[],condition=1,windStrength=.72):DerivedDevice{
 const out:DerivedDevice={mass:0,capacity:0,hp:0,power:0,cover:0,storeys:0,demand:0,margin:Infinity,state:'sound',workSeconds:0,cost:{wood:0,stone:0,items:{}},minCrew:DEVICE_DEFS[kind].minCrew};
 for(const id of sections){const s=sectionDef(id);if(!s||s.kind!==kind)continue;
  out.mass+=s.mass;out.capacity+=s.capacity;out.hp+=s.hp;out.power+=s.power??0;out.cover+=s.cover??0;out.storeys+=s.storeys??0;out.workSeconds+=s.workSeconds;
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
export const GATE_ERA:Readonly<Record<string,number>>=Object.freeze({'ride:horseback':1,'ride:tack':2,'siege:ladder':1,'siege:ram':2,'siege:tower':3,'siege:catapult':3,'siege:trebuchet':4});
export const GATE_NAMES:Readonly<Record<string,string>>=Object.freeze({'ride:horseback':'riding a horse','ride:tack':'saddle and tack','siege:ladder':'assault ladders','siege:ram':'a battering ram','siege:tower':'a siege tower','siege:catapult':'a throwing engine','siege:trebuchet':'a trebuchet'});
export const perform=(s:StructureState)=>R.device.perform[s];
