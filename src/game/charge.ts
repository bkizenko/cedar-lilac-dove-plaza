import type {Game} from './sim';
import type {Unit} from './types';
import {formationOf,unitCombatRole} from './combatDoctrine';
import {isLeaving,isRouted} from './battleState';
import {eachNear,moments,strikeSide} from './strike';
import {isRunning} from './running';
import {backing,braced,pressOf} from './heldRanks';
import {fighter,strength} from './battle';
import {horseWeight} from './horseKinds';
import {ESCORT,OWN_HAND} from './ownHand';
import {downCue} from './fightCues';

/** What it is to be run at, for every people. Many a charge is won before it lands: whoever stands and waits must have the nerve for it.
 * Set spears, men behind them and a run of their own steady them; a horse is worth several men on foot. */
export const CHARGE_RULES={/** those running at us are felt this near */sight:17,/** nerve a second that an even charge takes from raw people who only stand there */dread:.3,most:2.8,/** weight of a rider at a gallop, next to a man at a run */horse:3.6,
 /** ranks that come as one body frighten more than a crowd */crowd:.6,/** whoever runs to meet them hardly feels it */meeting:.3,/** set spears in ranks: against riders, against foot */setHorse:.3,setFoot:.7,/** each man behind takes off so much */behind:.13,
 /** from the side or the back it is worse */side:1.5,rear:2,/** a front that is being driven back loses heart by the second */driven:.05,driving:.03,
 /** riders who have spent their run ride out so far and come again */away:20,fightSeconds:2.4,rideSeconds:4.5} as const;
const R=CHARGE_RULES;
/** How much of their nerve this second of a charge at them costs, before practice and character. */
export function dreadOf(g:Game,u:Unit):number{
 if(u.withdraw||u.rout)return 0; // already on the way: it is those who must stand and wait that it breaks
 let on=0,ours=strength(u),horse=0,worst=1;
 eachNear(g,u.x,u.z,R.sight,(o,d)=>{
  if(o===u||!fighter(o)||isLeaving(o))return;
  if(o.team===u.team){if(d<7)ours+=strength(o);return;}
  if(o.range>=8||!isRunning(o)||!g.isFoe(u.team,o.team))return;
  const v=Math.hypot(o.vx,o.vz)||1;if((o.vx*(u.x-o.x)+o.vz*(u.z-o.z))/(v*(d||1))<.7)return;
  const rides=unitCombatRole(o)==='mounted',gr=formationOf(g,o),w=strength(o)*(rides?R.horse*horseWeight(o):1)*(R.crowd+(1-R.crowd)*(gr&&gr.kind!=='loose'?gr.cohesion:0));on+=w;if(rides)horse+=w;
  if(d<11){const s=strikeSide(u,o);worst=Math.max(worst,s==='rear'?R.rear:s==='side'?R.side:1);}
 });
 if(!on)return 0;let fear=Math.min(R.most,on/ours)*R.dread*worst;
 if(isRunning(u)&&u.order!=='move')return fear*R.meeting;
 if(worst===1&&braced(g,u))fear*=horse*2>on?R.setHorse:R.setFoot;
 return fear*(1-R.behind*backing(g,u));
}
/** Heart won by driving them back, and lost by being driven: per second. */
export function pushFeeling(g:Game,u:Unit):number{const p=pressOf(g,u);return p>.15?p*R.driving:p<-.15?p*R.driven:0;}

/** A horse at a run goes through people: they are struck, thrown aside and knocked off their feet. Set spears before it stop that. */
export const TRAMPLE={pace:6,reach:1.5,hit:230,/** the player's own horse goes where he sends it, straight at them */own:2.5,throwMeters:1.8,down:.9,downSeconds:2.4,again:1.1,braced:.2,hurt:14} as const;
/** An elephant needs no run: at a walk it goes through ranks, wide, and does not mind who stands there. Long set spears hurt it and save half the blow. */
export const TREAD={pace:1.1,ahead:1.3,reach:2.5,/** no slower blow than one at this pace */least:4,force:1.5,hurt:45,again:.9,braced:.5,throwMeters:2.6,run:1} as const;
export const tramplesAt=(u:Unit)=>u.horse==='elephant'?TREAD.pace:TRAMPLE.pace;
const trodden=new WeakMap<Unit,number>();
export function trample(g:Game,u:Unit,vx:number,vz:number):number{
 const v=Math.hypot(vx,vz),big=u.horse==='elephant';if(v<tramplesAt(u)||u.hp<=0||u.boat)return 0;const now=g.state.time,pace=big?Math.max(v,TREAD.least):v,far=big?TREAD.throwMeters:TRAMPLE.throwMeters,ahead=big?TREAD.ahead:.7,again=big?TREAD.again:TRAMPLE.again,fx=vx/v,fz=vz/v,met:Unit[]=[],own=OWN_HAND.is(g,u);
 eachNear(g,u.x+fx*ahead,u.z+fz*ahead,big?TREAD.reach:TRAMPLE.reach,o=>{if(o!==u&&o.team!==u.team&&o.hp>0&&!o.prisoner&&!o.wallStand&&unitCombatRole(o)!=='mounted'&&unitCombatRole(o)!=='artillery'&&(own||g.isFoe(u.team,o.team))&&!(now-(trodden.get(o)??-1e9)<again))met.push(o);});
 for(const o of met){
  trodden.set(o,now);const set=!o.floored&&braced(g,o)&&strikeSide(o,u)==='front',k=set?big?TREAD.braced:TRAMPLE.braced:1;
  if(set)g.applyCombatDamage(o.team,u,big?TREAD.hurt:TRAMPLE.hurt,o.id);
  g.applyCombatDamage(u.team,o,TRAMPLE.hit*(big?TREAD.force:1)*(pace/9)*horseWeight(u)*k*(own?TRAMPLE.own:1),u.id);g.addBurst(o.x,o.y+.8,o.z,'#8a6a48',5);if(o.hp<=0||set&&!big)continue;
  const side=(o.x-u.x)*fz-(o.z-u.z)*fx>=0?1:-1,x=o.x+(fx*.5+fz*side)*far,z=o.z+(fz*.5-fx*side)*far;if(g.canStep(o,x,z)){o.x=x;o.z=z;o.y=g.travelHeight(x,z);}
  o.cd=Math.max(o.cd,.9);if(!o.floored&&((Math.imul(o.id+Math.floor(now*3),2654435761)>>>0)%1000)/1000<(own?1:TRAMPLE.down)){o.floored={at:now,until:now+TRAMPLE.downSeconds};downCue(g,o,false);}
 }
 return met.length;
}

type Ride={met:number;out?:{x:number;z:number;until:number}};
const rides=new WeakMap<Unit,Ride>();
export const ridingOut=(g:Game,u:Unit)=>{const o=rides.get(u)?.out;return !!o&&o.until>g.state.time;};
/** Horsemen do not stand and hack: when the run is spent and the foe still stands, they wheel off and come again. True while they ride out. */
export function rideAgain(g:Game,u:Unit,dt:number):boolean{
 if(u.horse==='elephant'||u.horse==='bow'||unitCombatRole(u)!=='mounted'||u.order!=='attack'||u.target?.kind!=='unit'||!fighter(u)||ESCORT.has(g,u)){rides.delete(u);return false;}
 const now=g.state.time,t=u.target,d=Math.hypot(t.x-u.x,t.z-u.z);let m=rides.get(u);
 if(m?.out){
  const o=m.out;if(now<o.until&&o.until-now<=R.rideSeconds&&Math.hypot(o.x-u.x,o.z-u.z)>2.5){
   const x=u.tx,z=u.tz;u.tx=o.x;u.tz=o.z;u.workReason='Wheeling off to charge again';g.steer(u,dt);u.tx=x;u.tz=z;return true;}
  rides.delete(u);const k=moments.get(u);if(k)k.run=0;u.workReason='Charging';g.invalidateRoute(u);return false;
 }
 if(d>u.range+t.r+1.2||isRouted(t)||t.range>=8){if(m&&d>8)rides.delete(u);return false;}
 if(!braced(g,t)&&!m?.out){if(m)m.met=now;return false;} // among people without set spears a horseman stays and strikes
 if(!m||now<m.met){m={met:now};rides.set(u,m);return false;}
 if(now-m.met<R.fightSeconds+(u.id%5)*.12)return false;
 // Back the way they came, or to whichever side is open.
 const base=Math.atan2(u.x-t.x,u.z-t.z);
 for(const off of [0,.5,-.5,1,-1,1.5,-1.5]){
  const x=u.x+Math.sin(base+off)*R.away,z=u.z+Math.cos(base+off)*R.away;let foes=0;eachNear(g,x,z,7,o=>{if(o.team!==u.team&&fighter(o)&&!isLeaving(o)&&g.isFoe(u.team,o.team))foes++;});
  if(!foes&&g.walkable(x,z)&&g.workBoard.connected(g,u.x,u.z,x,z)){m.out={x,z,until:now+R.rideSeconds};g.invalidateRoute(u);return true;}
 }
 m.met=now;return false;
}
