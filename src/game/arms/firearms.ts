import type {Game} from '../sim';
import type {Unit,UnitType} from '../types';
import {AGE_STAT,UNITS} from '../constants';
import type {SideArm} from './sideArms';

/** Hand guns from the first tube on a stick to the self-loading rifle: one table for the village, every rival and the battle page.
 *  Time here runs about six times as fast as in life and a shot carries about a fifth as far, so loading and reach keep their proportions to the bow.
 *  What is known of each, with sources, is in docs/SHOOTING.md; the numbers are choices that follow it. */
export const FIREARM_KINDS=['handCannon','matchlock','flintlock','rifledMusket','repeater','machineGun','boltRifle','assaultRifle'] as const;
export type FirearmKind=typeof FIREARM_KINDS[number];
export type Firearm={name:string;age:number;body:'arquebusier'|'rifleman';/** how far it is worth shooting */reach:number;/** one ball */dmg:number;/** seconds to load one shot */load:number;
 /** shots before the long load, and the long load itself */held?:number;fill?:number;/** balls sent at one pull */balls?:number;
 /** metres at which half the shots of a beginner go wide, and what a master adds */half:number;skill:number;/** share that does not go off, dry and in pouring rain */fails:number;wet:number;
 /** cloud of one shot */smoke:number;/** pulls for one of the 24 loads at the belt */perLoad?:number;/** ranks take turns, or fire together */turns?:boolean;/** must stand so long before it can fire */setUp?:number;/** walking pace with it */pace?:number;hand:SideArm;says:string};
const CLUB:SideArm={range:1.8,dmg:7,rof:1.3},SWORD:SideArm={range:1.9,dmg:9,rof:1.1},BAYONET:SideArm={range:2.6,dmg:13,rof:1.15};
export const FIREARMS:Readonly<Record<FirearmKind,Firearm>>={
 handCannon:{name:'Hand cannon',age:4,body:'arquebusier',reach:15,dmg:140,load:8.5,half:4,skill:2.5,fails:.2,wet:.9,smoke:1.5,turns:true,hand:CLUB,says:'A tube on a stick. Loud, slow, wild beyond a few steps'},
 matchlock:{name:'Matchlock',age:5,body:'arquebusier',reach:22,dmg:132,load:5,half:7,skill:4.5,fails:.12,wet:.8,smoke:1.2,turns:true,hand:SWORD,says:'Ranks fire in turn. Needs pikes close by, and dry weather'},
 flintlock:{name:'Flintlock and bayonet',age:5,body:'arquebusier',reach:24,dmg:128,load:3.2,half:8,skill:5,fails:.15,wet:.6,smoke:1.2,hand:BAYONET,says:'Loads faster, fires by volley, and is a spear when empty'},
 rifledMusket:{name:'Rifled musket',age:6,body:'rifleman',reach:36,dmg:132,load:3.6,half:16,skill:12,fails:.006,wet:.05,smoke:1,hand:BAYONET,says:'Far and true, still loaded from the front'},
 repeater:{name:'Repeating rifle',age:6,body:'rifleman',reach:29,dmg:92,load:.95,held:7,fill:4.5,half:13,skill:9,fails:.01,wet:.03,smoke:.6,perLoad:3,hand:CLUB,says:'Seven quick shots, then a long load'},
 machineGun:{name:'Machine gun',age:7,body:'rifleman',reach:40,dmg:84,load:.42,held:28,fill:5,balls:3,half:11,skill:6,fails:.004,wet:.01,smoke:.12,perLoad:14,setUp:2.6,pace:.6,hand:CLUB,says:'Stops a crowd in the open. Slow to move, takes time to set up'},
 boltRifle:{name:'Bolt rifle',age:7,body:'rifleman',reach:42,dmg:136,load:1.5,held:5,fill:2.8,half:20,skill:14,fails:.003,wet:.01,smoke:.08,perLoad:3,hand:BAYONET,says:'Five aimed shots without smoke. Spread out against it'},
 assaultRifle:{name:'Self-loading rifle',age:8,body:'rifleman',reach:36,dmg:88,load:.55,held:15,fill:2.4,balls:2,half:16,skill:12,fails:.002,wet:.01,smoke:.05,perLoad:8,hand:CLUB,says:'Short bursts on the move. Best from cover'},
};
export const isFirearm=(k:unknown):k is FirearmKind=>typeof k==='string'&&Object.hasOwn(FIREARMS,k);
const BODIES:ReadonlySet<string>=new Set<UnitType>(['arquebusier','rifleman']);
/** What a gunner of this people is handed: the newest their age makes, with a few of the special ones among them. The same for every people. */
export function gunOfAge(type:string,age:number,id=0):FirearmKind{
 if(type==='arquebusier')return age>=6?'flintlock':age>=5?'matchlock':'handCannon';
 return age>=8?id%10===0?'machineGun':'assaultRifle':age>=7?id%10===0?'machineGun':'boltRifle':id%6===0?'repeater':'rifledMusket';
}
export function takeGun(u:Unit,kind:FirearmKind,age:number){
 const f=FIREARMS[kind];u.firearm=kind;delete u.bowAside;u.range=f.reach;u.dmg=f.dmg*(AGE_STAT[Math.max(0,Math.min(AGE_STAT.length-1,age))]??1);u.rof=f.load;if(f.pace)u.speed*=f.pace;
}
/** The gun of this gunner; one who never had it named gets the usual one of the age. Undefined for everybody else. */
export function gunOf(g:Game,u:Unit):Firearm|undefined{
 if(!BODIES.has(u.type)||u.fullWeaponKit)return undefined;
 // A new kit resets the figures of the body: the gun goes with it.
 if(!u.firearm||FIREARMS[u.firearm].body!==u.type||u.rof===UNITS[u.type].rof&&u.range>=8){const age=g.tribe(u.team)?.age??0;takeGun(u,gunOfAge(u.type,age,u.id),age);}
 return FIREARMS[u.firearm!];
}
export const validFirearm=(v:unknown)=>v===undefined||isFirearm(v);
