import type {Game} from '../sim';
import type {Unit} from '../types';
import {FIREARMS,SIDE_GUNS,sideGunOf,type SideGunKind} from './firearms';
import {AGE_STAT} from '../constants';
/** What a shooter has at the belt when the enemy is upon them. Weaker than any real hand weapon of the time. */
export type SideArm={range:number;dmg:number;rof:number;/** a gun at the belt, not a blade */gun?:SideGunKind};
const KNIFE:SideArm={range:1.7,dmg:6,rof:1.1},SHORT:SideArm={range:1.8,dmg:8,rof:1.1};
const ageOf=(g:Game,u:Unit)=>g.tribe(u.team)?.age??0,stat=(age:number)=>AGE_STAT[Math.max(0,Math.min(AGE_STAT.length-1,age))]??1;
/** Blade, bayonet or butt. Later people are sturdier, and so are their arms. */
export function sideArmOf(g:Game,u:Unit):SideArm{const age=ageOf(g,u),a=u.firearm&&!u.fullWeaponKit?FIREARMS[u.firearm].hand:age>=2?SHORT:KNIFE;return{...a,dmg:a.dmg*stat(age)};}
/** The pistol at the belt, if there is one. */
export function pistolOf(g:Game,u:Unit):SideArm|undefined{const age=ageOf(g,u),k=u.fullWeaponKit?undefined:sideGunOf(u,age);if(!k)return undefined;const f=SIDE_GUNS[k];return{range:f.reach,dmg:f.dmg*stat(age),rof:f.load,gun:k};}
