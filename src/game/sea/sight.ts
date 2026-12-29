/** A sail on open water is seen from much farther off than a person in the woods: from the shore, from a tower, best of all from a harbour light. */
import type {Game} from '../sim';
import {planTemplate} from '../ships/sections';
export const SEA_SIGHT={shore:170,tower:240,light:340,dark:.55,storm:.5,lookSeconds:1}as const;
type Row={at:number;state:object;seen:Map<number,boolean>};
const looks=new WeakMap<Game,Row>();
type P={id:number;x:number;z:number;team:number;planId?:string};
/** Does the player see this ship? (Everybody else's people judge by what comes close.) */
export function sailInSight(g:Game,b:P):boolean{
 if(b.team===0)return true;if(isSubmarine(b)&&!(g.state.boats??[]).some(o=>o.team===0&&o.hp>0&&!underWater(g,b,Math.hypot(o.x-b.x,o.z-b.z),o)))return false;if(g.visibleAt(b.x,b.z))return true;
 let r=looks.get(g);if(!r||r.state!==g.state||g.state.time<r.at||g.state.time-r.at>=SEA_SIGHT.lookSeconds)looks.set(g,r={at:g.state.time,state:g.state,seen:new Map()});
 const old=r.seen.get(b.id);if(old!==undefined)return old;
 const far=(g.isNight?.()?SEA_SIGHT.dark:1)*(g.state.weather==='storm'?SEA_SIGHT.storm:1),within=(p:{x:number;z:number},m:number)=>{const d=Math.hypot(p.x-b.x,p.z-b.z);return d<=m*far&&clear(g,p,b,d);};
 const seen=(g.state.buildings??[]).some(s=>s.team===0&&s.hp>0&&(s.type==='watchtower'||s.type==='keep'||s.type==='lighthouse'||s.type==='dock'||s.type==='townhall')&&g.finished(s)&&within(s,s.type==='lighthouse'||s.type==='dock'&&!!g.state.naval?.ports.some(p=>p.dockId===s.id&&p.works.lighthouse)?SEA_SIGHT.light:s.type==='watchtower'||s.type==='keep'?SEA_SIGHT.tower:SEA_SIGHT.shore))
  ||(g.state.units??[]).some(u=>u.team===0&&u.hp>0&&within(u,SEA_SIGHT.shore));
 r.seen.set(b.id,seen);return seen;
}
/** Nothing higher than the watcher's eye stands between: hills hide a ship, water does not. */
function clear(g:Game,a:{x:number;z:number},b:P,d:number){const y=Math.max(g.height(a.x,a.z),g.waterAt(a.x,a.z))+4,end=g.waterAt(b.x,b.z)+2;const n=Math.ceil(d/12);for(let i=1;i<n;i++){const t=i/n;if(g.height(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t)>y+(end-y)*t)return false;}return true;}

/** A submarine is met only close by, a good deal farther off by a destroyer that listens for her, and for a while wherever she has just fired. */
export const UNDER={near:16,heard:60,firedSeconds:8} as const;
const fired=new WeakMap<object,number>();
export const seenFiring=(b:object,at:number)=>{fired.set(b,at);};
export const isSubmarine=(b:{planId?:string})=>planTemplate(b.planId??'')?.medium==='underwater';
export function underWater(g:Game,b:{planId?:string},metres:number,seeker?:{planId?:string}):boolean{
 if(!isSubmarine(b))return false;const t=fired.get(b),now=g.state.time;if(t!==undefined&&now>=t&&now-t<UNDER.firedSeconds)return false;return metres>((seeker?.planId==='destroyer'||seeker?.planId==='beamFrigate')?UNDER.heard:UNDER.near);
}
