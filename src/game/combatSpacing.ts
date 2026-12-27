import {makePace} from './meleeKinds';
import type {Game} from './sim';
import type {Unit,Building} from './types';
import {formationOf,unitCombatRole} from './combatDoctrine';
import {FORMATION_RULES} from './formations';
import {stepPace} from './walkSlope';

// A rider must wheel and line up a new pass after striking a braced front.
// Use the existing attack clock, never stack delays on receiving hits.
export function bracedFront(g:Game,spear:Unit,rider:Unit){
 if(!g.state.combatDoctrine?.counters||unitCombatRole(rider)!=='mounted'||unitCombatRole(spear)!=='spear')return false;
 const line=formationOf(g,spear);
 if(!line||line.team!==spear.team||spear.prisoner||spear.boat||spear.hp<=0||(line.kind!=='line'&&line.kind!=='shieldWall'&&line.kind!=='phalanx')||line.cohesion<.5||line.morale<=FORMATION_RULES.wavering)return false;
 if(spear.order!=='attack'&&spear.order!=='hold'&&spear.order!=='attackmove')return false;
 const dx=rider.x-spear.x,dz=rider.z-spear.z;
 return dx*Math.sin(line.facing)+dz*Math.cos(line.facing)>.5*Math.hypot(dx,dz);
}

export function strikeRecovery(g:Game,u:Unit,t:Unit|Building){
 return t.kind==='unit'&&bracedFront(g,t,u)?2*u.rof*makePace(u):u.rof*makePace(u);
}

/** bowmen give ground only when the foe is this near; farther off they stand and shoot */
const STEP_BACK_METERS=12;
export function canSkirmish(g:Game,bow:Unit,foe:Unit,d:number){
 return !!g.state.combatDoctrine?.counters&&bow.order==='attack'&&
  (bow.type==='archer'||bow.type==='ranger')&&bow.range>=8&&
  !bow.boat&&!bow.haulage&&!bow.hullRecovery&&foe.range<8&&
  foe.order==='attack'&&foe.target?.kind==='unit'&&foe.target.team===bow.team&&
  foe.target.hp>0&&(foe.target===bow||Math.hypot(foe.target.x-bow.x,foe.target.z-bow.z)<bow.range)&&
  d>foe.range+bow.r+.35&&d<Math.min(bow.range,STEP_BACK_METERS);
}

// Keep facing the charge while nocking. Leave the last part of the reload
// to aim. A pursuing unit always gains ground, even against a faster archer.
// Take one legal step only, never route around a wall or through a river.
export function skirmishStep(g:Game,u:Unit,t:Unit,d:number,dt:number){
 if(!(dt>0)||u.cd<=u.rof*.15||!canSkirmish(g,u,t,d))return false;
 const dx=(u.x-t.x)/d,dz=(u.z-t.z)/d;
 const pace=Math.min(g.travelSpeed(u),g.travelSpeed(t))*.85;
 const available=Math.min(dt,u.cd-u.rof*.15);
 const slope=stepPace(g,u.x,u.z,u.x+dx,u.z+dz,u);
 const step=Math.min(.6,u.range-d,pace*available*Math.min(1,slope));
 if(!(step>0))return false;
 const x=u.x+dx*step,z=u.z+dz*step;
 if(!g.canStep(u,x,z))return false;
 g.invalidateRoute(u);
 u.vx=dx*step/dt;u.vz=dz*step/dt;u.x=x;u.z=z;u.y=g.travelHeight(x,z);
 u.facing=Math.atan2(-dx,-dz);u.stride+=step*3.6;
 return true;
}

// A horse has to pick its way through the last spear length. Step at
// walking pace only against an intact front, never on the flank or rear.
export function mountedApproach(g:Game,u:Unit,t:Unit,d:number){
 if(u.speed<=0||u.rof<=0||!bracedFront(g,t,u))return 1;
 const point=t.range+u.r+.35;
 return d<=point+t.range ? Math.min(1,t.range/(u.speed*u.rof)) : 1;
}
