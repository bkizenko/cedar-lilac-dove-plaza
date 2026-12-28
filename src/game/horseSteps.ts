/** A horse at a run is half a ton on its way somewhere: it gathers speed, it wheels in a curve, and to turn about it must first slow down. The same for every rider. */
import type {Game} from './sim';
import type {Unit} from './types';
export const HORSE_STEPS={/** metres a second gained and lost in a second */gather:9,check:16,/** metres of the tightest curve per metre a second */curve:.42,/** radians a second at a stand, and never less than this at a run */spin:3.4,least:.95,/** share of its pace a horse keeps that has to turn about */about:.22} as const;
const H=HORSE_STEPS;type Going={at:number;way:number;v:number};const going=new WeakMap<Unit,Going>();
const turn=(a:number)=>a-Math.PI*2*Math.round(a/(Math.PI*2));
/** How the next step really goes when the rider wants to go that way, so far. */
export function horseStep(g:Game,u:Unit,dx:number,dz:number,want:number,dt:number):{x:number;z:number;step:number}{
 const now=g.state.time,to=Math.atan2(dx,dz);let s=going.get(u);if(!s||now-s.at>.6||now<s.at)going.set(u,s={at:now,way:u.facing,v:0});
 const off=turn(to-s.way),far=Math.abs(off),d=Math.hypot(dx,dz),top=dt>0?want/dt:0;
 // Too close to come round in one sweep, or the wrong way altogether: rein in first.
 const aim=top*(far>1?Math.max(H.about,1-(far-1)*.62):1)*(far>.5&&d<s.v*H.curve*2.2?.45:1);
 s.v=s.v<aim?Math.min(aim,s.v+H.gather*dt):Math.max(aim,s.v-H.check*dt);
 const spin=Math.max(H.least,Math.min(H.spin,1/H.curve*Math.min(1.4,3.6/Math.max(.6,s.v)))),by=Math.max(-spin*dt,Math.min(spin*dt,off));s.way=turn(s.way+by);s.at=now;
 return{x:Math.sin(s.way),z:Math.cos(s.way),step:Math.min(s.v*dt,far<.3?d:Infinity)};
}
export const horseStopped=(u:Unit)=>{going.delete(u);};
