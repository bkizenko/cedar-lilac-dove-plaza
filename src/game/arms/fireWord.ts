/** THE WORD TO FIRE. Shooters who have been told to hold wait with the weapon laid on the mark. At the word they loose together, once, and wait again. Free, they shoot as they think best. */
import type {Game} from '../sim';
import type {Unit} from '../types';
import {registerStateSanitizer} from '../extensions';
export type FireWord='hold'|'fire'|'free';
export const FIRE_WORD={/** a man may be loading when the word comes: so long it still counts for him */hears:4,/** nobody presses at quite the same moment */ragged:.35} as const;
const shooter=(u:Unit)=>u.gunId===undefined&&(u.range>=8||!!u.bowAside);
export function tellFire(g:Game,units:readonly Unit[],word:FireWord):number{
 let n=0;for(const u of units){if(u.hp<=0||!shooter(u))continue;n++;if(word==='free')delete u.holdFire;else u.holdFire=word==='fire'?{at:g.state.time}:{};}return n;
}
/** True while this one must not shoot. */
export function waitsToFire(g:Game,u:Unit):boolean{
 const h=u.holdFire;if(!h)return false;if(h.at===undefined)return true;const t=g.state.time-h.at;if(t<0||t>FIRE_WORD.hears){delete h.at;return true;}
 return t<((u.id*2654435761>>>0)%100)/100*FIRE_WORD.ragged;
}
/** The shot is out: the next one needs the next word. */
export function hasFired(u:Unit){if(u.holdFire)delete u.holdFire.at;}
export const fireWordOf=(units:readonly Unit[]):{shooters:number;held:number}=>{let shooters=0,held=0;for(const u of units)if(u.hp>0&&shooter(u)){shooters++;if(u.holdFire)held++;}return{shooters,held};};
registerStateSanitizer('fireWord',(s:object)=>{for(const u of (s as {units?:Unit[]}).units??[]){const h=u?.holdFire as {at?:unknown}|undefined;if(h===undefined)continue;if(!h||typeof h!=='object'||h.at!==undefined&&!Number.isFinite(h.at))delete u.holdFire;}});
