import type {Game} from './sim';
import type {Projectile,Unit} from './types';
import {eachNear,moment} from './strike';
import {cloudsOf} from './arms/gunfire';
import {formationOf} from './combatDoctrine';
import {unitCombatRole} from './combatDoctrine';

/** What a battle does to somebody who stands in it: the press of bodies, blows, shots that go by, guns and hooves. It only reads what really happens in the fight
 *  and turns it into a push, a shake of the eye and something to hear. No dice of the world are thrown here and nothing is saved. */
export const FEEL={/** share of an overlap of two bodies that presses back each second, friend and foe, and the most it can do in metres a second */friend:3.2,foe:6,mostPress:1.7,/** metres a second a blow throws you, and how fast that dies away */blow:2.1,blocked:.9,settle:5,
 /** a shot that comes this near is heard and felt */miss:2.7,/** a ball this near its line cracks by */ball:1.6,ballMeters:70,/** a rider at this pace this near shakes the ground */rider:4.2,riderMeters:8,/** the bang of a hand gun, a cannon, a shell: how hard it shakes at arm's length, and at how many metres half is left */gun:.1,gunHalf:2.2,cannon:1,cannonHalf:16,
 /** how fast the shaking stops */calm:1.9,/** radians at the worst */tilt:.03,sway:.026,/** the most that people, hooves and far guns can shake the eye: a hundred feet do not move the ground */crowd:.12,/** a company on the move beats its drum this often, and is heard this far */drumSeconds:.62,drumMeters:90,drumCompany:10} as const;
const F=FEEL;
type P={x:number;z:number};
export type FeelSound=(name:'fight:whiz'|'fight:drum',at:P,heavy:boolean)=>void;
/** A shot that will pass the eye within a moment: how near, and where. */
export function passing(p:Pick<Projectile,'x'|'y'|'z'|'vx'|'vy'|'vz'>,eye:{x:number;y:number;z:number},within=.14):{d:number;x:number;z:number}|null{
 const vx=p.vx??0,vy=p.vy??0,vz=p.vz??0,v2=vx*vx+vy*vy+vz*vz;if(v2<9)return null;const rx=eye.x-p.x,ry=eye.y-p.y,rz=eye.z-p.z,t=(rx*vx+ry*vy+rz*vz)/v2;if(t<0||t>within)return null;
 const d=Math.hypot(rx-vx*t,ry-vy*t,rz-vz*t);return d<=F.miss?{d,x:p.x+vx*t,z:p.z+vz*t}:null;
}
/** Which way and how hard those who stand too close press. */
export function pressOf(g:Game,u:Unit):{x:number;z:number;by:number}{
 let x=0,z=0,by=0;eachNear(g,u.x,u.z,2.4,o=>{if(o===u||o.hp<=0)return;const dx=u.x-o.x,dz=u.z-o.z,d=Math.hypot(dx,dz)||.01,over=o.r+u.r-d;if(over<.04)return;const k=over*(o.team!==u.team&&g.isFoe(u.team,o.team)?F.foe:F.friend)*(1+Math.max(0,(o.vx*dx+o.vz*dz)/d)*.35);x+=dx/d*k;z+=dz/d*k;by+=over;});
 const m=Math.hypot(x,z),k=m>F.mostPress?F.mostPress/m:1;return{x:x*k,z:z*k,by};
}
export class BattleFeel{
 /** 0..1: how badly everything shakes */shake=0;/** the push still in the body, metres a second */px=0;pz=0;/** radians the head is thrown to the side */roll=0;/** where the last wound came from: -1 left, 1 right, 0 before or behind */side=0;
 private hurtAt=-1e9;private hitAt=-1e9;private cloudAt=-1e9;private seen=new WeakSet<Projectile>();private beats=new Map<object,number>();private t=0;private jostle=0;
 reset(g:Game,u:Unit){this.shake=this.px=this.pz=this.roll=this.side=0;this.hurtAt=moment(u).hurtAt;this.cloudAt=g.state.time;this.jostle=0;this.beats.clear();}
 private jolt(by:number){this.shake=Math.min(1,this.shake+by*(1-this.shake*.5));}
 /** Small things never add up to an earthquake. */
 private stir(by:number){this.shake=Math.max(this.shake,Math.min(F.crowd,this.shake+by));}
 /** A bang somewhere: guns, bursting shells, falling stones. */
 bang(name:string,d:number){const big=name!=='fight:gun';if(name!=='fight:gun'&&name!=='cannon'&&name!=='shellburst'&&name!=='stonefall')return;const k=(big?F.cannon*(name==='cannon'?.8:1):F.gun)/(1+(d/(big?F.cannonHalf:F.gunHalf))**2);if(big&&k>F.crowd)this.jolt(k);else this.stir(k);}
 /** One picture. Moves the person where the press and the blows throw them; returns what the eye does on top. */
 frame(g:Game,u:Unit,eye:{x:number;y:number;z:number},yaw:number,guardHitAt:number,dt:number,sound:FeelSound):{pitch:number;yaw:number;roll:number}{
  const now=g.state.time,ease=(r:number)=>1-Math.exp(-r*dt);this.t+=dt;
  // a blow or a ball in the body, and one caught on the shield
  const m=moment(u),throwBack=(from:P|undefined,k:number)=>{const dx=from?u.x-from.x:Math.sin(yaw),dz=from?u.z-from.z:Math.cos(yaw),d=Math.hypot(dx,dz)||1;this.px+=dx/d*k;this.pz+=dz/d*k;const right=-(dx*Math.cos(yaw)-dz*Math.sin(yaw))/d;this.roll+=-right*.07*k/F.blow;return right;};
  const by=m.hurtBy===undefined?undefined:g.state.units.find(o=>o.id===m.hurtBy);
  if(m.hurtAt!==this.hurtAt){this.hurtAt=m.hurtAt;if(guardHitAt>=m.hurtAt-.05){this.jolt(.28);throwBack(by,F.blocked);}else{this.side=throwBack(by,F.blow);this.jolt(.55);}}
  // the press
  const p=pressOf(g,u),x=u.x+(p.x+this.px)*dt,z=u.z+(p.z+this.pz)*dt;
  if((p.by>.04||Math.abs(this.px)+Math.abs(this.pz)>.05)&&g.canStep(u,x,z)&&Math.abs(g.travelHeight(x,z)-g.travelHeight(u.x,u.z))<.5){u.x=x;u.z=z;u.y=g.travelHeight(x,z);}
  this.jostle+=(Math.min(1,p.by*1.6)-this.jostle)*ease(6);const k=ease(F.settle);this.px-=this.px*k;this.pz-=this.pz*k;
  // shots that go by
  for(const s of g.state.projectiles){if(s.attackerId===u.id||this.seen.has(s))continue;const n=passing(s,eye);if(!n)continue;this.seen.add(s);sound('fight:whiz',n,false);this.stir(.08*(1-n.d/F.miss));}
  const clouds=cloudsOf(g);for(let i=clouds.length-1;i>=0;i--){const c=clouds[i];if(c.at<=this.cloudAt)break;if(!c.flash)continue;const dx=u.x-c.x,dz=u.z-c.z,s=dx*c.dx+dz*c.dz,off=dx*c.dz-dz*c.dx;if(s>3&&s<F.ballMeters&&Math.abs(off)<F.ball+s*.015){sound('fight:whiz',{x:u.x-c.dz*off,z:u.z+c.dx*off},true);this.stir(.05);}}
  if(clouds.length)this.cloudAt=Math.max(this.cloudAt,clouds[clouds.length-1].at);
  // hooves
  let ground=0;eachNear(g,u.x,u.z,F.riderMeters,(o,d)=>{if(o===u||unitCombatRole(o)!=='mounted')return;const v=Math.hypot(o.vx,o.vz);if(v>F.rider)ground=Math.max(ground,.12*(1-d/F.riderMeters)*Math.min(1.3,v/8));});
  this.shake=Math.max(this.shake-dt*F.calm*(.25+this.shake),Math.min(F.crowd,ground+this.jostle*.05),0);
  this.drums(g,u,now,sound);
  this.roll-=this.roll*ease(7);const a=this.shake*this.shake*(this.shake>.3?1:.8)+this.shake*.12,w=(f:number,q:number)=>Math.sin(this.t*f+q)*.6+Math.sin(this.t*f*1.73+q*2.1)*.4;
  return{pitch:w(31,0)*F.sway*a,yaw:w(27,1.7)*F.sway*a,roll:this.roll+w(23,4.1)*F.tilt*a};
 }
 private drums(g:Game,u:Unit,now:number,sound:FeelSound){
  if(now<this.drumsAt&&this.drumsAt-now<3)return;this.drumsAt=now+.08;const met=new Map<object,{x:number;z:number;n:number}>();
  for(const o of g.state.units){if(o.hp<=0||o.rout||o.withdraw||!(o.assault||o.order==='attackmove')||Math.abs(o.x-u.x)>F.drumMeters||Math.abs(o.z-u.z)>F.drumMeters)continue;const c=formationOf(g,o);if(!c)continue;const s=met.get(c)??{x:0,z:0,n:0};s.x+=o.x;s.z+=o.z;s.n++;met.set(c,s);}
  for(const [c,s]of met){if(s.n<F.drumCompany)continue;const last=this.beats.get(c)??-1;if(now-last<F.drumSeconds)continue;this.beats.set(c,now-last>3?now:last+F.drumSeconds);const n=this.count=(this.count+1)%4;sound('fight:drum',{x:s.x/s.n,z:s.z/s.n},n===0);}
 }
 private drumsAt=0;private count=0;
}
