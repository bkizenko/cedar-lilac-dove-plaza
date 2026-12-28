import type {Unit} from './types';
/** Saved battle facts on a person. All optional: absent means steady and under ordinary orders.
 * This file imports nothing at run time so that any module may ask who has broken. */
export type Rout={since:number;x:number;z:number;why:string;/** last time an enemy was close */feltAt:number};
export type Withdrawal={x:number;z:number;since:number;by:'order'|'judged'};
/** A natural pursuit retains its last progress and previous order through Continue. */
export type Pursuit={foe:number;since:number;best:number;was?:Pick<Unit,'order'|'tx'|'tz'|'stationOnArrival'>};
/** Broken and running: not a defender, not an attacker, no guard up. */
export const isRouted=(u:Pick<Unit,'rout'>)=>u.rout!==undefined;
/** Leaving a fight for any reason. */
export const isLeaving=(u:Pick<Unit,'rout'|'withdraw'>)=>u.rout!==undefined||u.withdraw!==undefined;
/** People run faster with fear behind them, and walk off briskly under orders. */
export const battlePace=(u:Pick<Unit,'rout'|'withdraw'>)=>u.rout?1.15:u.withdraw?1.08:1;
const point=(p:{x:number;z:number},half:number)=>Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.abs(p.x)<=half&&Math.abs(p.z)<=half;
export function validBattleState(u:Pick<Unit,'nerve'|'rout'|'withdraw'|'assault'|'disbanding'>,half:number):boolean{
 if(u.nerve!==undefined&&!(Number.isFinite(u.nerve)&&u.nerve>=0&&u.nerve<=1))return false;
 const r=u.rout as Rout|undefined,w=u.withdraw as Withdrawal|undefined;
 if(r!==undefined&&(!r||typeof r!=='object'||!point(r,half)||!Number.isFinite(r.since)||!Number.isFinite(r.feltAt)||typeof r.why!=='string'||r.why.length>80))return false;
 if(w!==undefined&&(!w||typeof w!=='object'||!point(w,half)||!Number.isFinite(w.since)||w.by!=='order'&&w.by!=='judged'))return false;
 const a=u.assault;if(a!==undefined&&(!a||typeof a!=='object'||!point(a,half)||a.town!==undefined&&!(Number.isInteger(a.town)&&a.town>=0)||a.home!==undefined&&a.home!==true))return false;
 return u.disbanding===undefined||u.disbanding===true;
}
