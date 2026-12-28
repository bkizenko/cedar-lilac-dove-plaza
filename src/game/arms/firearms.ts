import type {Game} from '../sim';
import type {Unit,UnitType} from '../types';
import {AGE_STAT,UNITS} from '../constants';
import type {SideArm} from './sideArms';

/** Hand guns from the first tube on a stick to the self-loading rifle: one table for the village, every rival and the battle page.
 *  Time here runs about six times as fast as in life and a shot carries about a fifth as far, so loading and reach keep their proportions to the bow.
 *  What is known of each, with sources, is in docs/SHOOTING.md; the numbers are choices that follow it. */
export const FIREARM_KINDS=['handCannon','matchlock','flintlock','rifledMusket','repeater','machineGun','boltRifle','sniperRifle','submachineGun','shotgun','assaultRifle','marksmanRifle','rocketLauncher','beamRifle'] as const;
/** Side guns hang at the belt: for whoever has a long gun and the enemy upon them. */
export const SIDE_GUN_KINDS=['pistol','revolver','autoPistol'] as const;
export type SideGunKind=typeof SIDE_GUN_KINDS[number];
export type FirearmKind=typeof FIREARM_KINDS[number];
export type Firearm={name:string;age:number;body:'arquebusier'|'rifleman';/** how far it is worth shooting */reach:number;/** one ball */dmg:number;/** seconds to load one shot */load:number;
 /** shots before the long load, and the long load itself */held?:number;fill?:number;/** balls sent at one pull */balls?:number;
 /** metres at which half the shots of a beginner go wide, and what a master adds */half:number;skill:number;/** share that does not go off, dry and in pouring rain */fails:number;wet:number;
 /** cloud of one shot */smoke:number;/** pulls for one of the 24 loads at the belt */perLoad?:number;/** ranks take turns, or fire together */turns?:boolean;/** must stand so long before it can fire */setUp?:number;/** walking pace with it */pace?:number;/** bodies one ball can go through */through?:number;/** goes on by itself while the trigger is held: seconds between two rounds; `balls` rounds go at one pull of everybody else */auto?:number;/** looked along through a glass */scope?:true;/** rounds at the belt that are its own */own?:number;hand:SideArm;says:string};
const CLUB:SideArm={range:1.8,dmg:9,rof:1.1},SWORD:SideArm={range:1.9,dmg:9,rof:1.1},BAYONET:SideArm={range:2.6,dmg:13,rof:1.15};
export const FIREARMS:Readonly<Record<FirearmKind,Firearm>>={
 handCannon:{name:'Hand cannon',age:4,body:'arquebusier',reach:24,dmg:340,load:7.5,half:5.5,skill:4,fails:.2,wet:.9,smoke:1.5,turns:true,hand:CLUB,says:'A tube on a stick. Loud, slow, wild beyond a few steps'},
 matchlock:{name:'Matchlock',age:5,body:'arquebusier',reach:36,dmg:390,load:4.2,half:11,skill:8,fails:.12,wet:.8,smoke:1.2,turns:true,hand:SWORD,says:'Ranks fire in turn. Needs pikes close by, and dry weather'},
 flintlock:{name:'Flintlock and bayonet',age:5,body:'arquebusier',reach:38,dmg:380,load:2.9,half:12,skill:9,fails:.15,wet:.6,smoke:1.2,hand:BAYONET,says:'Loads faster, fires by volley, and is a spear when empty'},
 rifledMusket:{name:'Rifled musket',age:6,body:'rifleman',reach:54,dmg:360,load:3.3,half:24,skill:17,fails:.006,wet:.05,smoke:1,through:2,hand:BAYONET,says:'Far and true, still loaded from the front'},
 repeater:{name:'Repeating rifle',age:6,body:'rifleman',reach:46,dmg:270,load:0.95,held:7,fill:4.5,half:19,skill:13,fails:.01,wet:.03,smoke:.6,perLoad:3,hand:CLUB,says:'Seven quick shots, then a long load'},
 machineGun:{name:'Machine gun',age:7,body:'rifleman',reach:62,dmg:300,load:0.14,auto:.12,held:84,fill:5,half:17,skill:10,fails:.0014,wet:.004,smoke:.05,perLoad:42,setUp:2.6,pace:.6,through:3,hand:CLUB,says:'Stops a crowd in the open. Slow to move, takes time to set up'},
 boltRifle:{name:'Bolt rifle',age:7,body:'rifleman',reach:64,dmg:400,load:1.5,held:5,fill:2.8,half:30,skill:20,fails:.003,wet:.01,smoke:.08,perLoad:3,through:3,hand:BAYONET,says:'Five aimed shots without smoke. Spread out against it'},
 sniperRifle:{name:'Sniper',age:7,body:'rifleman',reach:120,dmg:460,load:2.6,held:5,fill:3.4,half:72,skill:60,fails:.002,wet:.01,smoke:.05,perLoad:2,setUp:1.2,pace:.92,through:2,scope:true,hand:CLUB,says:'One man, one shot, from beyond their reach. Helpless close up'},
 submachineGun:{name:'Submachine gun',age:7,body:'rifleman',reach:27,dmg:230,load:0.34,auto:.085,held:16,fill:2.2,balls:2,half:11,skill:8,fails:.003,wet:.01,smoke:.05,perLoad:8,pace:1.05,hand:CLUB,says:'Sweeps a street or a trench. Useless across a field'},
 shotgun:{name:'Shotgun',age:7,body:'rifleman',reach:18,dmg:150,load:0.95,held:6,fill:3.6,balls:8,half:7,skill:4,fails:.002,wet:.02,smoke:.4,perLoad:3,hand:CLUB,says:'Clears a room at one pull. Nothing beyond a few steps'},
 assaultRifle:{name:'Assault rifle',age:8,body:'rifleman',reach:52,dmg:290,load:0.55,auto:.1,held:15,fill:2.4,balls:2,half:22,skill:15,fails:.002,wet:.01,smoke:.05,perLoad:8,through:2,hand:CLUB,says:'Short bursts on the move. Best from cover'},
 marksmanRifle:{name:'Marksman',age:8,body:'rifleman',reach:88,dmg:390,load:1.05,held:10,fill:2.4,half:46,skill:32,fails:.002,wet:.01,smoke:.05,perLoad:4,through:2,scope:true,hand:CLUB,says:'Goes with the rifles and reaches past them'},
 rocketLauncher:{name:'Rocket launcher',age:8,body:'rifleman',reach:56,dmg:420,load:6.5,half:26,skill:20,fails:.01,wet:.03,smoke:1.4,/* six rockets on one man's back */perLoad:.25,setUp:.6,pace:.92,hand:CLUB,says:'One man against a tank. Slow to load, and too dear for a single soldier'},
 beamRifle:{name:'Beam rifle',age:10,body:'rifleman',reach:96,dmg:370,load:.6,held:24,fill:2.6,half:60,skill:40,fails:.001,wet:.03,smoke:.01,perLoad:12,through:3,scope:true,hand:CLUB,says:'Light goes where you look: straight, far and through. Fog and smoke weaken it'},
};
const SIDE={body:'rifleman',half:5.5,skill:5,says:'',hand:CLUB} as const;
export const SIDE_GUNS:Readonly<Record<SideGunKind,Firearm>>={
 pistol:{...SIDE,name:'Pistol',age:5,reach:11,dmg:250,load:3.2,half:4,fails:.15,wet:.6,smoke:.7,own:4},
 revolver:{...SIDE,name:'Revolver',age:6,reach:14,dmg:215,load:.45,held:6,fill:4,fails:.01,wet:.03,smoke:.4,own:24},
 autoPistol:{...SIDE,name:'Pistol',age:7,reach:15,dmg:200,load:.26,held:8,fill:1.5,fails:.004,wet:.01,smoke:.05,own:40},
};
/** What hangs at a gunner's belt: a sword or a bayonet did for most; those whose own weapon is bad close up, and in late ages nearly everybody, have a side gun. Undefined: none. */
export function sideGunOf(u:Pick<Unit,'type'|'firearm'|'id'>,age:number):SideGunKind|undefined{
 const f=u.firearm;if(!f||!BODIES.has(u.type)||age<5)return undefined;if(age>=7||FIREARMS[f].age>=7)return 'autoPistol';if(age>=6&&u.type==='rifleman')return u.id%3===0||f==='repeater'?'revolver':undefined;return u.id%4===0?'pistol':undefined;
}
export const isFirearm=(k:unknown):k is FirearmKind=>typeof k==='string'&&Object.hasOwn(FIREARMS,k);
/** Older saves have only whole loads. A partial load requires a named gun and a remaining load. */
export function validGunLoadSpent(spent:unknown,gun:unknown,loads:unknown){
 return spent===undefined||typeof spent==='number'&&spent>0&&isFirearm(gun)&&spent<(FIREARMS[gun].perLoad??1)
  &&typeof loads==='number'&&Number.isInteger(loads)&&loads>0;
}
const BODIES:ReadonlySet<string>=new Set<UnitType>(['arquebusier','rifleman']);
/** What a gunner of this people is handed: the newest their age makes, with a few of the special ones among them. The same for every people. */
export function gunOfAge(type:string,age:number,id=0):FirearmKind{
 if(type==='arquebusier')return age>=6?'flintlock':age>=5?'matchlock':'handCannon';
 const n=id%10;if(age>=8&&n===3&&id%20===3)return'rocketLauncher';if(age>=10)return n===0?'machineGun':'beamRifle';if(age>=8)return n===0?'machineGun':n===7?'marksmanRifle':n===4&&id%20===4?'sniperRifle':'assaultRifle';if(age>=7)return n===0?'machineGun':n===7?'sniperRifle':n===4?'submachineGun':id%20===8?'shotgun':'boltRifle';
 return id%6===0?'repeater':'rifledMusket';
}
export function takeGun(u:Unit,kind:FirearmKind,age:number){
 const f=FIREARMS[kind];if(u.firearm!==kind)delete u.gunLoadSpent;u.firearm=kind;delete u.bowAside;u.range=f.reach;u.dmg=f.dmg*(AGE_STAT[Math.max(0,Math.min(AGE_STAT.length-1,age))]??1);u.rof=f.load;if(f.pace)u.speed*=f.pace;
}
/** The gun of this gunner; one who never had it named gets the usual one of the age. Undefined for everybody else. */
export function gunOf(g:Game,u:Unit):Firearm|undefined{
 if(!BODIES.has(u.type)||u.fullWeaponKit)return undefined;
 if(u.bowAside?.gun)return SIDE_GUNS[u.bowAside.gun];
 // A new kit resets the figures of the body: the gun goes with it.
 if(!u.firearm||FIREARMS[u.firearm].body!==u.type||u.rof===UNITS[u.type].rof&&u.range>=8){const age=g.tribe(u.team)?.age??0;takeGun(u,gunOfAge(u.type,age,u.id),age);}
 return FIREARMS[u.firearm!];
}
export const validFirearm=(v:unknown)=>v===undefined||isFirearm(v);
