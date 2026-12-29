/** HOW A SHIP HANDLES. She gathers way and loses it slowly, and she turns on a circle, not on a spot. Oars pull her round quickest and even at rest; a sail or a screw needs way on her for the rudder to bite. The longer she is, the wider she turns. The same for every ship on the sea, whoever steers. */
import type {Game} from '../sim';
import type {Unit} from '../types';
import type {Riverboat} from '../boats';
import {boatClass} from '../boatClasses';
import {driveOf} from '../boats';
export type Handling={/** metres: half the width of her turning circle */circle:number;/** radians a second she can be swung without way on her */pivot:number;/** seconds to full speed, and to lie still */up:number;down:number;length:number};
const known=new Map<string,Handling>();
export function handlingOf(b:Riverboat):Handling{const id=b.planId??'';let h=known.get(id);if(!h){const L=boatClass(b).length,d=driveOf(b.planId),big=Math.max(.4,L/12);h=d?.oars?{circle:L*1.25,pivot:.13/big,up:4*Math.sqrt(big),down:5*Math.sqrt(big),length:L}:d?.steam?{circle:L*1.7,pivot:.018,up:9*Math.sqrt(big),down:11*Math.sqrt(big),length:L}:{circle:L*1.6,pivot:.035/big,up:7*Math.sqrt(big),down:9*Math.sqrt(big),length:L};known.set(id,h);}return h;}
const ways=new WeakMap<Riverboat,number>();
/** Metres a second she makes now. */
export const wayOf=(b:Riverboat):number=>ways.get(b)??0;
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
/** Her bow comes round toward this heading as far as the time allows. */
export function swing(b:Riverboat,from:number,to:number,dt:number):number{const h=handlingOf(b),most=(wayOf(b)/h.circle+h.pivot)*dt,d=wrap(to-from);return wrap(from+Math.max(-most,Math.min(most,d)));}
/** One step toward a point: where she goes, not where she is sent. `last`: nothing beyond it. */
export function shipStep(b:Riverboat,u:Unit,dx:number,dz:number,top:number,last:boolean,dt:number):{x:number;z:number;step:number;face:number}{
 const h=handlingOf(b),d=Math.hypot(dx,dz),off=Math.abs(wrap(Math.atan2(dx,dz)-u.facing));let want=top;
 // a mark inside her own circle: take way off, or she would go round it for ever
 if(d<2*h.circle*Math.sin(Math.min(off,Math.PI/2))*1.05)want=top*.3;else if(off>1.1)want=top*.65;
 if(last)want=Math.min(want,.5+d/h.down*1.4);
 let v=wayOf(b);v+=Math.max(-top/h.down*dt,Math.min(top/h.up*dt,want-v));v=Math.max(0,Math.min(top*1.05,v));ways.set(b,v);const face=swing(b,u.facing,Math.atan2(dx,dz),dt);
 return{x:Math.sin(face),z:Math.cos(face),step:v*dt,face};
}
/** The hand on the helm: how much way is asked for, 0..1 (a little below nought backs her), and where the rudder lies, -1 to port .. 1 to starboard. */
export type Hand={way:number;rudder:number};
export const inHand=new WeakMap<Riverboat,Hand>();
/** Nobody drives her on: she carries her way, and steered by hand she answers the helm. Called for every ship each tick. */
export function carryWay(g:Game,b:Riverboat,u:Unit,top:number,dt:number){
 if(!(dt>0)||!b.planId)return;const hand=inHand.get(b);if(!hand&&(u.order==='move'||wayOf(b)<.02)){return;}
 const h=handlingOf(b);let v=ways.get(b)??0;const want=hand?hand.way*top:0;v+=Math.max(-top/h.down*dt,Math.min(top/h.up*dt,want-v));if(Math.abs(v)<.02&&!want)v=0;
 if(hand?.rudder)u.facing=wrap(u.facing-hand.rudder*(Math.abs(v)/h.circle+h.pivot)*dt*(v<0?-1:1));
 const x=u.x+Math.sin(u.facing)*v*dt,z=u.z+Math.cos(u.facing)*v*dt;if(v&&g.canStep(u,x,z)&&g.canStep(u,x+Math.sin(u.facing)*h.length*.45*Math.sign(v),z+Math.cos(u.facing)*h.length*.45*Math.sign(v))){u.x=x;u.z=z;u.vx=Math.sin(u.facing)*v;u.vz=Math.cos(u.facing)*v;}else{v=0;u.vx=u.vz=0;}ways.set(b,v);
}
export const loseWay=(b:Riverboat)=>{ways.set(b,0);};
