import type {Game} from './sim';
import type {Unit} from './types';
import {aimPoint} from './fighterHands';
import {blast,HEAVY,tankMuzzle} from './arms/heavy';
import {eachNear,noteSwing} from './strike';

/** The player in the commander's hatch of a tank. W and S drive, A and D turn the hull on its tracks, the look turns the turret, and the gun fires where the turret points. */
export const TANK_SEAT={/** radians a second */turn:.8,slew:1.7,/** metres a second gained in a second, and lost */gather:2.4,brake:6,back:.45,/** at this pace it goes over whoever stands before it */crush:1.6,reach:1.9,wide:1.35,/** a small gun lays the last degrees */laid:.05,
 /** the eye above the hatch and where that is from the middle of the hull, by the look of the tank */hatch:[{up:3.02,x:.1,z:-.34},{up:2.72,x:.36,z:-.32},{up:2.5,x:.35,z:-.5}],/** round what the turret turns */ring:[{x:.1,z:-.2},{x:0,z:0},{x:0,z:-.25}]} as const;
const T=TANK_SEAT;
/** Riveted, cast, or borne on rings. */
export const tankLook=(age:number)=>age>=10?2:age>=8?1:0;
export type Seat={hull:number;v:number;/** the trigger is down */trigger:boolean;firedAt:number};
const seats=new WeakMap<Unit,Seat>();
export const seatOf=(u:Unit)=>seats.get(u);
export function sit(u:Unit):Seat{let s=seats.get(u);if(!s)seats.set(u,s={hull:u.facing??0,v:0,trigger:false,firedAt:-9});return s;}
export const leaveSeat=(u:Unit)=>{seats.delete(u);};
const turnTo=(from:number,to:number,most:number)=>{const d=Math.atan2(Math.sin(to-from),Math.cos(to-from));return from+Math.max(-most,Math.min(most,d));};
/** Hull and turret for one picture. look: where the eye goes, as a facing. Gives the way to go in this time. */
export function steer(g:Game,u:Unit,s:Seat,look:number,forward:number,strafe:number,dt:number):{x:number;z:number}{
 const most=g.travelSpeed(u)*(forward<0?T.back:1),want=forward*most,rate=(Math.abs(want)<Math.abs(s.v)||want*s.v<0?T.brake:T.gather)*dt;s.v+=Math.max(-rate,Math.min(rate,want-s.v));
 s.hull-=strafe*T.turn*(s.v<-.1?-1:1)*dt;u.facing=turnTo(u.facing??0,look,T.slew*dt);return{x:Math.sin(s.hull)*s.v*dt,z:Math.cos(s.hull)*s.v*dt};
}
/** Where the player's eye is: out of the hatch, which goes round with the turret. */
export function hatchOf(g:Game,u:Unit,s:Seat):{x:number;y:number;z:number}{
 const k=tankLook(g.tribe(u.team)?.age??7),r=T.ring[k],e=T.hatch[k],hs=Math.sin(s.hull),hc=Math.cos(s.hull),f=u.facing??0,fs=Math.sin(f),fc=Math.cos(f),ox=e.x-r.x,oz=e.z-r.z;
 return{x:u.x+r.x*hc+r.z*hs+ox*fc+oz*fs,y:e.up,z:u.z-r.x*hs+r.z*hc-ox*fs+oz*fc};
}
/** Fires if it is loaded. True: it did. */
export function fireSeat(g:Game,u:Unit,s:Seat,eye:{x:number;y:number;z:number},pitch:number):boolean{
 if(u.cd>0||u.hp<=0)return false;const f=u.facing??0,to=aimPoint(g,u,eye,Math.atan2(-Math.sin(f),-Math.cos(f)),pitch,u.range*1.6);u.cd=u.rof;s.firedAt=g.state.time;tankMuzzle(g,u);blast(g,u,to.x,to.z,HEAVY.gun,to.unit);noteSwing(g,u);return true;
}
/** Whoever does not get out from under the tracks. */
export function crush(g:Game,u:Unit,s:Seat):number{
 if(Math.abs(s.v)<T.crush)return 0;const w=Math.sign(s.v),fx=Math.sin(s.hull)*w,fz=Math.cos(s.hull)*w,under:Unit[]=[];eachNear(g,u.x,u.z,3.2,o=>{if(o===u||o.type==='tank'||o.boat||o.ride||o.wallStand||!g.isFoe(u.team,o.team))return;const x=o.x-u.x,z=o.z-u.z,on=x*fx+z*fz;if(on>0&&on<T.reach+o.r&&Math.abs(x*fz-z*fx)<T.wide)under.push(o);});
 for(const o of under)g.applyCombatDamage(u.team,o,o.maxHp*(o.type==='cavalry'?.7:1.3),u.id);return under.length;
}
