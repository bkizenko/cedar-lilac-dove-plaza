/** Those under an attack from the air: some jump aside, whoever has a gun for it shoots up. The same for every people. */
import type {Game} from '../sim';
import type {Unit} from '../types';
import {eachNear} from '../strike';
import {combatLevel} from '../warfare';
import {isLeaving} from '../battleState';
import {FIREARMS} from '../arms/firearms';
import {spendArrow} from '../arms/quiver';
import {puffAt} from '../arms/gunfire';
import {cue} from '../fightCues';
import type {Gun} from '../guns/state';
import {roll,spread} from '../guns/state';
import {AIRCRAFT,AIR_RULES as R} from './rules';
import {craftOf,hurtCraft,speck,type Craft,type P} from './state';
type Jump={x:number;z:number;bx:number;bz:number;until:number;back:number};
const jumps=new WeakMap<Unit,Jump>();
/** A craft comes down on this place along this line: people there jump out of its way, raw ones first. */
export function startle(g:Game,team:number,p:P,yaw:number){
 const now=g.state.time,fx=Math.sin(yaw),fz=Math.cos(yaw);eachNear(g,p.x,p.z,R.scatter,u=>{if(!g.isFoe(team,u.team)||u.prisoner||isLeaving(u)||u.gunId!==undefined||u.wallStand||jumps.get(u)&&jumps.get(u)!.back>now)return;
  const cool=(u.discipline??0)*.5+combatLevel(u)*.07;if(roll(g)<cool)return;const off=(u.x-p.x)*fz-(u.z-p.z)*fx,side=off>=0?1:-1,k=R.jump*(.6+roll(g)*.8),x=u.x+fz*side*k,z=u.z-fx*side*k;if(!g.walkable(x,z))return;jumps.set(u,{x,z,bx:u.x,bz:u.z,until:now+1.7,back:now+5});});
}
function nearest(g:Game,p:P&{y?:number},team:number,reach:number):{c:Craft;d:number}|undefined{let best:{c:Craft;d:number}|undefined;for(const c of craftOf(g)){if(!g.isFoe(team,c.team))continue;const d=Math.hypot(c.x-p.x,c.z-p.z,c.y-(p.y??g.height(p.x,p.z)));if(d<reach*(AIRCRAFT[c.kind].unseen??1)&&(!best||d<best.d))best={c,d};}return best;}
/** True while this one is busy with the sky. */
export function belowAI(g:Game,u:Unit,dt:number):boolean{
 if(!g.state.air||u.hp<=0||u.prisoner||u.rout||u.withdraw)return false;const now=g.state.time,j=jumps.get(u);
 if(j){if(now>=j.back||j.until-now>2)jumps.delete(u);else{const away=now<j.until,to=away?j:{x:j.bx,z:j.bz};if((away||u.order==='hold')&&Math.hypot(to.x-u.x,to.z-u.z)>.6){const x=u.tx,z=u.tz,o=u.order;u.tx=to.x;u.tz=to.z;u.order='move';g.steer(u,dt,away?1.5:1);u.tx=x;u.tz=z;u.order=o;u.workReason=away?'Out of the way':'Back to the ranks';return true;}if(!away)jumps.delete(u);}}
 const f=u.firearm&&u.range>=8?FIREARMS[u.firearm]:undefined;if(!f||f.age<6)return false;const mg=u.firearm==='machineGun',rule=mg?R.up.machine:R.up.rifle;
 if(!mg&&(u.order!=='hold'&&u.order!=='idle'||u.target&&u.target.hp>0&&Math.hypot(u.target.x-u.x,u.target.z-u.z)<u.range))return false;if(mg&&Math.hypot(u.vx,u.vz)>.5)return false;
 const near=nearest(g,u,u.team,rule.reach);if(!near)return false;u.facing=Math.atan2(near.c.x-u.x,near.c.z-u.z);u.cd=Math.max(0,u.cd-dt);u.workReason='Shooting at the sky';if(u.cd>0)return true;
 u.cd=f.held&&roll(g)<1/f.held?f.fill!:f.load;if((f.perLoad??1)<=1||roll(g)<1/f.perLoad!){if(!spendArrow(u))return false;}
 puffAt(g,u,f,u.facing);cue(g,'fight:gun',u,{weapon:'gun',team:u.team});if(roll(g)<rule.odds*(1.5-near.d/rule.reach)*(.7+.08*combatLevel(u))*(near.c.kind==='balloon'?1.5:AIRCRAFT[near.c.kind].hover?2.4:1))hurtCraft(g,near.c,rule.bite);
 return true;
}
/** The anti-aircraft gun looks up first. True while it has something there. */
export function skyGun(g:Game,q:Gun,dt:number):boolean{
 if(!g.state.air||q.quiet)return false;const near=nearest(g,q,q.team,R.flak.reach);if(!near)return false;const c=near.c;q.mark=undefined;q.why=undefined;
 const d=Math.atan2(Math.sin(Math.atan2(c.x-q.x,c.z-q.z)-q.facing),Math.cos(Math.atan2(c.x-q.x,c.z-q.z)-q.facing));q.facing+=Math.max(-2.6*dt,Math.min(2.6*dt,d));if(q.load<1||Math.abs(d)>.2||(q.shots.shell??0)<=0)return true;
 q.load=0;q.shots.shell!--;q.firedAt=g.state.time;q.fired++;g.onSfx('cannon',{x:q.x,z:q.z});
 const F=R.flak,off=F.off*(.6+.7*near.d/F.reach)*(c.kind==='balloon'?.5:1),x=c.x+spread(g)*off,y=c.y+spread(g)*off*.6,z=c.z+spread(g)*off;speck(g,x,y,z,'flak');
 for(const o of craftOf(g)){const m=Math.hypot(o.x-x,o.y-y,o.z-z)-AIRCRAFT[o.kind].span*.4;if(m<F.wide)hurtCraft(g,o,F.bite*(1-Math.max(0,m)/F.wide));}return true;
}
