import type {Game} from './sim';
import type {Unit} from './types';
import {handOf} from './fighterHands';

/** A horse is longer than it is wide, a chariot longer still. One circle under the rider let the team of a chariot stand inside men, horses and each other: the press looked like one lump.
 *  Here every mount has its length: circles before and behind its middle. Men on foot are shouldered aside; two mounts part from each other. */
export type Lump={along:number;r:number};
export const LONG={horse:[{along:.95,r:.55},{along:-.8,r:.5}],chariot:[{along:1.35,r:.85},{along:-1.3,r:.95}],elephant:[{along:1.8,r:.9},{along:-1.3,r:1.1}],/** metres a second they are moved, on foot and mounted */foot:3.4,mount:1.7,/** a team and its car come round no faster, radians a second */wheel:2.4} as const;
/** The car is drawn so far behind the middle of the whole, its horses ahead of it. */
export const CHARIOT_BACK=1.3;
const long=(u:Unit)=>u.type==='cavalry'&&u.hp>0&&!u.boat&&!u.ride&&!u.wallStand;
export const lumpsOf=(u:Unit):readonly Lump[]=>u.type!=='cavalry'?[]:u.horse==='chariot'?LONG.chariot:u.horse==='elephant'?LONG.elephant:LONG.horse;
const whole=(u:Unit)=>[{along:0,r:u.r},...(long(u)?lumpsOf(u):[])],faced=new WeakMap<Unit,number>();
/** How deep the deepest pair of circles of two bodies goes in, and which way b leaves a. */
export function depth(a:Unit,b:Unit):{by:number;x:number;z:number}{
 let by=0,x=0,z=0;const as=Math.sin(a.facing),ac=Math.cos(a.facing),bs=Math.sin(b.facing),bc=Math.cos(b.facing);
 const A=whole(a),B=whole(b);for(let i=0;i<A.length;i++)for(let j=0;j<B.length;j++){if(!i&&!j)continue;/* the two middles have been parted already (separate) */const p=A[i],q=B[j],dx=b.x+bs*q.along-a.x-as*p.along,dz=b.z+bc*q.along-a.z-ac*p.along,d=Math.hypot(dx,dz),in_=p.r+q.r-d;if(in_>by){by=in_;if(d>.02){x=dx/d;z=dz/d;}else{x=ac;z=-as;}}}
 return{by,x,z};
}
const shove=(g:Game,u:Unit,x:number,z:number)=>{if(!g.canStep(u,u.x+x,u.z+z))return false;u.x+=x;u.z+=z;u.y=g.travelHeight(u.x,u.z);return true;};
const CELL=5.2,key=(x:number,z:number)=>(Math.floor(x/CELL)+4096)*8192+Math.floor(z/CELL)+4096;
export function partLongBodies(g:Game,us:readonly Unit[],dt:number):void{
 if(dt<=0||!us.some(long))return;
 // its own index: the shared one (strike.ts) is made once a tick, and this runs before the others ask for it
 const cells=new Map<number,Unit[]>();for(const u of us){if(u.hp<=0||u.boat||u.ride||u.wallStand||u.shelterId)continue;const k=key(u.x,u.z),c=cells.get(k);if(c)c.push(u);else cells.set(k,[u]);}
 for(const m of us){if(!long(m))continue;
  if(m.horse==='chariot'&&!handOf(m)){const was=faced.get(m);if(was!==undefined){const turn=Math.atan2(Math.sin(m.facing-was),Math.cos(m.facing-was)),most=LONG.wheel*dt;if(Math.abs(turn)>most)m.facing=was+Math.sign(turn)*most;}faced.set(m,m.facing);}
  const i0=Math.floor(m.x/CELL),j0=Math.floor(m.z/CELL);for(let i=i0-1;i<=i0+1;i++)for(let j=j0-1;j<=j0+1;j++)for(const o of cells.get((i+4096)*8192+j+4096)??[]){
   if(o===m||long(o)&&o.id<m.id||Math.hypot(o.x-m.x,o.z-m.z)>CELL)continue;const d=depth(m,o);if(d.by<=.05)continue;
   if(!long(o)&&o.gunId===undefined&&o.motor===undefined){/* sideways out of the way rather than on before the hooves */const s=Math.sin(m.facing),c=Math.cos(m.facing),on=d.x*s+d.z*c,side=d.x*c-d.z*s;let x=d.x,z=d.z;if(on>.6){const k=side>=0?1:-1;x=c*k*.8+s*.6;z=-s*k*.8+c*.6;}const by=Math.min(d.by,LONG.foot*dt);if(shove(g,o,x*by,z*by)||shove(g,o,d.x*by,d.z*by))continue;}
   const by=Math.min(d.by,LONG.mount*2*dt),half=long(o)?by/2:0;if(half)shove(g,o,d.x*half,d.z*half);shove(g,m,-d.x*(by-half),-d.z*(by-half));
  }
 }
}
