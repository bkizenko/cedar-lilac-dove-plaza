import type {Unit} from '../types';
import {SHIELD_KINDS,type ShieldKind} from './goods';

/** What each shield stops beyond what any shield stops, and how fast it is hacked to pieces. A hide shield is light and quick to make, wood stands longer, metal longest.
 *  melee: share of a frontal blow taken off by the shield itself. stops: share of the arrows from the front that stick in it and do no harm. wear: share of its life one ordinary blow costs. */
export const SHIELD_RULES:Record<ShieldKind,{name:string;melee:number;stops:number;wear:number}>={
 hideShield:{name:'Hide shield',melee:0,stops:.35,wear:.02},
 woodShield:{name:'Wooden shield',melee:.05,stops:.45,wear:.011},
 bronzeShield:{name:'Metal-faced shield',melee:.1,stops:.5,wear:.006},
};
export type Shield={kind:ShieldKind;condition:number};
/** These need both hands for their weapon, or the reins. */
const BOTH_HANDS:ReadonlySet<string>=new Set(['archer','ranger','pikeman','arquebusier','rifleman','fieldGun','tank','cavalry','leader']);
export const mayCarryShield=(u:Pick<Unit,'type'|'militia'>)=>!BOTH_HANDS.has(u.type)&&(u as {make?:string}).make!=='long'&&(!!u.militia||u.type!=='worker');
type Holder=Pick<Unit,'type'|'militia'>&{shield?:Shield};
/** On the arm and still whole enough to matter. */
export const hasShield=(u:Holder)=>!!u.shield&&u.shield.condition>0&&mayCarryShield(u);
/** What a soldier of this age is given with the weapon. */
export const shieldOfAge=(age:number):ShieldKind=>age>=3?'bronzeShield':age>=1?'woodShield':'hideShield';
type Stock=Partial<Record<ShieldKind,number>>;
/** The best shield in the stores goes on the arm. */
export function takeShield(items:Stock|undefined,u:Unit):boolean{
 if(!items||!mayCarryShield(u)||hasShield(u))return false;
 const kind=SHIELD_KINDS.find(k=>(items[k]??0)>=1);if(!kind)return false;
 items[kind]!--;u.shield={kind,condition:1};return true;
}
/** Back on the pile; one hacked to pieces is firewood. */
export function returnShield(items:Stock|undefined,u:Unit){if(u.shield&&items&&u.shield.condition>.3)items[u.shield.kind]=(items[u.shield.kind]??0)+1;delete u.shield;}
const stuck=new WeakMap<object,number[]>();
/** Arrows that stand in this shield, for the picture: a number for each that says where. Broken off after a while in the scuffle, so never many. */
export const arrowsInShield=(u:Unit):readonly number[]=>u.shield?stuck.get(u.shield)??[]:[];
/** A frontal blow meets the shield: how much gets past, and what it costs the shield. Returns whether it broke. */
export function meetShield(u:Unit,arrow:boolean,heavy:boolean):{past:number;broke:boolean}{
 const s=u.shield;if(!s)return{past:1,broke:false};if(arrow){const l=stuck.get(s)??[];l.push(s.condition*7919%1);if(l.length>4)l.shift();stuck.set(s,l);}const r=SHIELD_RULES[s.kind];
 s.condition=Math.max(0,s.condition-r.wear*(arrow?.4:heavy?2:1));const broke=s.condition<=0;if(broke)delete u.shield;
 return{past:arrow?1:1-r.melee,broke};
}
export const validShield=(v:unknown)=>{const s=v as Shield|undefined;return s===undefined||!!s&&typeof s==='object'&&Object.hasOwn(SHIELD_RULES,s.kind)&&Number.isFinite(s.condition)&&s.condition>0&&s.condition<=1;};
