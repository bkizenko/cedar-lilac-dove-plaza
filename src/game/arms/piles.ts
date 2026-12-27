import type {Game} from '../sim';
import type {GameState,Unit} from '../types';
import {registerStateSanitizer} from '../extensions';
/** A cart with sheaves of arrows and kegs of powder behind the line. Whoever has none left goes there and fills up, until it is empty too. */
export type Pile={team:number;x:number;z:number;arrows:number;shots:number;/** stands on a cart, not in jars */cart?:1};
export const pilesOf=(g:Game):Pile[]=>g.state.piles??[];
export const stockIn=(p:Pile,gun:boolean)=>gun?p.shots:p.arrows;
export function pileFor(g:Game,u:Unit,gun:boolean,reach:number):Pile|undefined{return pilesOf(g).filter(p=>p.team===u.team&&stockIn(p,gun)>0&&Math.hypot(p.x-u.x,p.z-u.z)<reach).sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z))[0];}
export function takeFrom(p:Pile,gun:boolean,want:number):number{const n=Math.min(want,stockIn(p,gun));if(gun)p.shots-=n;else p.arrows-=n;return n;}
export function putPile(g:Game,p:Pile){if(p.arrows>0||p.shots>0)(g.state.piles??=[]).push(p);}
registerStateSanitizer('piles:schema',(s:GameState)=>{const l=s.piles as unknown;if(l===undefined)return;const ok=(n:unknown,a:number,b:number)=>typeof n==='number'&&Number.isFinite(n)&&n>=a&&n<=b;
 s.piles=Array.isArray(l)?(l as Pile[]).filter(p=>!!p&&ok(p.team,0,99)&&ok(p.x,-1e5,1e5)&&ok(p.z,-1e5,1e5)&&ok(p.arrows,0,1e5)&&ok(p.shots,0,1e5)).slice(0,24).map(p=>({team:p.team,x:p.x,z:p.z,arrows:Math.floor(p.arrows),shots:Math.floor(p.shots),...(p.cart===1?{cart:1 as const}:{})})):[];if(!s.piles.length)delete s.piles;});
