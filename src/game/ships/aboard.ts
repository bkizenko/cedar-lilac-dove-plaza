/** WHAT ONE DOES BELOW DECK, IN PERSON: sleep in a berth, eat at the mess, take arms from the rack, serve the guns, pump her dry, and fight those who have come aboard. Real food, rest, arms, reloading and wounds. */
import type {Game} from '../sim';
import type {Unit} from '../types';
import type {Riverboat} from '../boats';
import {roomEntry,roomFree,roomStep,sizeOf,type RoomPlan,type Thing} from '../roomPlan';

import {navalState} from '../navalPorts';
import {armOnRack,rackTakeWords,takeFromRack} from '../arms/spoils';
import {armsOf,giveFire,hurryGuns} from '../sea/war';
export type BelowAct='sleep'|'eat'|'arms'|'fire'|'pump';
export type BelowDeed={act:BelowAct;word:string;/** seconds it takes; sleep goes on until one is rested */takes:number;x:number;z:number};
const OF:Partial<Record<Thing['k'],BelowAct>>={hammock:'sleep',bunks:'sleep',cots:'sleep',coil:'sleep',pod:'sleep',sailroll:'sleep',bale:'sleep',bed:'sleep',woodbed:'sleep',niche:'sleep',table:'eat',cookbox:'eat',garden:'eat',jar:'eat',barrel:'eat',fishline:'eat',casks:'eat',formica:'eat',roundtable:'eat',rack:'arms',lockers:'arms',shields:'arms',gun:'fire',heavygun:'fire',barbette:'fire',tubes:'fire',loader:'fire',slugs:'fire',holotable:'fire',console:'fire',capacitor:'fire',pump:'pump',valves:'pump',ballast:'pump',pipes:'pump',conduit:'pump'};
/** What E would do with what he looks at. */
export function deedBelow(g:Game,u:Unit,b:Riverboat,p:RoomPlan,x:number,z:number,yaw:number):BelowDeed|null{
 const fx=-Math.sin(yaw),fz=-Math.cos(yaw);let best:BelowDeed|null=null,at=Infinity;
 for(const t of p.things){const act=OF[t.k];if(!act)continue;if(act==='pump'&&!b.leak||act==='fire'&&!armsOf(b)||act==='arms'&&!armOnRack(g,u,'barracks'))continue;
  const [w,d]=sizeOf(t),dx=t.x-x,dz=t.z-z,far=Math.hypot(Math.max(0,Math.abs(dx)-w/2),Math.max(0,Math.abs(dz)-d/2)),l=Math.hypot(dx,dz)||1;if(far>1.5||l>1&&(dx*fx+dz*fz)/l<.55)continue;const q=far+.6*(1-(dx*fx+dz*fz)/l)-(act==='pump'?1:0);if(q>=at)continue;at=q;
  best={act,x:t.x,z:t.z,word:act==='sleep'?'Sleep':act==='eat'?(g.tribe(u.team).food??0)>=1?'Eat':'No food left':act==='arms'?rackTakeWords(armOnRack(g,u,'barracks')!):act==='fire'?'Load and fire':'Pump',takes:act==='sleep'?0:act==='eat'?4:act==='pump'?3:act==='fire'?2.2:.1};}
 return best;
}
/** The deed is done: what it leaves behind. */
export function doneBelow(g:Game,u:Unit,b:Riverboat,act:BelowAct):string|null{
 const t=g.tribe(u.team);
 if(act==='eat'){if(!((t.food??0)>=1))return 'No food left';t.food-=1;u.hunger=0;u.hp=Math.min(u.maxHp,u.hp+u.maxHp*.04);return null;}
 if(act==='arms')return takeFromRack(g,u,'barracks')?null:'Nothing left to take';
 if(act==='fire'){hurryGuns(g,b);return giveFire(g,b)?null:'Loading';}
 if(act==='pump'&&b.leak){b.leak*=.6;if(b.leak<.0015)delete b.leak;}
 return null;
}
/** Rest in a berth. Returns how rested he is, 0 to 1. */
export function restBelow(u:Unit,dt:number):number{u.fatigue=Math.max(0,(u.fatigue||0)-dt/25);u.hp=Math.min(u.maxHp,u.hp+u.maxHp*dt/90);return Math.min(1-(u.fatigue||0),u.hp/u.maxHp);}
export type Foe={id:number;x:number;z:number;yaw:number;does:string;foe:true;/** seconds until his next blow */cd:number;struck:number;/** place in the motion, 0 to 1 */beat:number};
/** Strangers who have come over the side, as long as the two ships lie grappled. */
export function boarders(g:Game,b:Riverboat):Unit[]{const l=navalState(g)?.boardings.filter(x=>x.targetBoat===b.id||x.attackerBoat===b.id)??[];if(!l.length)return[];const from=new Set(l.map(x=>x.targetBoat===b.id?x.attackerBoat:x.targetBoat));return g.state.units.filter(u=>u.hp>0&&u.boat?.phase==='aboard'&&from.has(u.boat.id)&&u.team!==b.team&&!u.prisoner&&(u.type!=='worker'||!!u.militia));}
const MOST=3,STEP=.3;
/** The way through the room to where the player stands: from every free place, which neighbour is nearer to him. */
const ways=new WeakMap<Foe[],{at:number;x:number;z:number;far:Map<number,number>}>();const key=(i:number,j:number)=>i*1000+j;
function way(g:Game,p:RoomPlan,foes:Foe[],x:number,z:number){let w=ways.get(foes);if(w&&g.state.time-w.at<.6&&Math.hypot(w.x-x,w.z-z)<.6)return w.far;const far=new Map<number,number>(),q:[number,number][]=[[Math.round(x/STEP),Math.round(z/STEP)]];far.set(key(q[0][0],q[0][1]),0);
 for(let n=0;n<q.length&&n<4000;n++){const [i,j]=q[n],d=far.get(key(i,j))!;for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const k=key(i+a,j+b);if(far.has(k)||n>8&&!roomFree(p,(i+a)*STEP,(j+b)*STEP)||Math.abs((i+a)*STEP)>p.w/2||Math.abs((j+b)*STEP)>p.d/2)continue;far.set(k,d+1);q.push([i+a,j+b]);}}
 w={at:g.state.time,x,z,far};ways.set(foes,w);return far;}
/** One picture's worth of the fight below. Returns whether somebody new has come down the ladder. */
export function fightBelow(g:Game,u:Unit,b:Riverboat,p:RoomPlan,foes:Foe[],x:number,z:number,dt:number):boolean{
 const there=boarders(g,b),live=new Map(there.map(o=>[o.id,o]));let news=false;
 for(let i=foes.length-1;i>=0;i--){const f=foes[i],o=live.get(f.id);if(o)continue;const dead=(g.state.units.find(o=>o.id===f.id)?.hp??0)<=0;if(dead&&f.does!=='fallBack'){f.does='fallBack';f.beat=0;f.cd=5;}if(dead&&f.does==='fallBack'){f.beat=Math.min(.98,f.beat+dt);f.cd-=dt;if(f.cd>0)continue;}foes.splice(i,1);}
 const landing=roomEntry(p),up=foes.filter(f=>f.does!=='fallBack').length;
 if(up<Math.min(MOST,there.length)&&!foes.some(f=>Math.hypot(f.x-landing.x,f.z-landing.z)<1.1)){
  const o=there.find(o=>!foes.some(f=>f.id===o.id));
  if(o){foes.push({id:o.id,...landing,yaw:Math.PI,does:'guard',foe:true,cd:1,struck:-9,beat:0});news=true;}
 }
 for(const f of foes){if(f.does==='fallBack')continue;const o=live.get(f.id)!;f.cd-=dt;const dx=x-f.x,dz=z-f.z,d=Math.hypot(dx,dz);f.yaw=Math.atan2(dx,dz);
  if(f.does==='slash'||f.does==='flinch'){f.beat+=dt/(f.does==='slash'?.9:.45);if(f.beat<1)continue;f.beat=0;f.does='guard';}
  if(d>1.35){const s=1.9*dt,far=way(g,p,foes,x,z),i=Math.round(f.x/STEP),j=Math.round(f.z/STEP);let gx=dx/d,gz=dz/d,low=far.get(key(i,j))??Infinity;if(low>4)for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const v=far.get(key(i+a,j+b));if((a||b)&&v!==undefined&&v<low){low=v;const ex=(i+a)*STEP-f.x,ez=(j+b)*STEP-f.z,l=Math.hypot(ex,ez)||1;gx=ex/l;gz=ez/l;}}
   const n=roomStep(p,f.x,f.z,gx*s,gz*s);if(!foes.some(q=>q!==f&&q.does!=='fallBack'&&Math.hypot(q.x-n.x,q.z-n.z)<.7&&Math.hypot(q.x-x,q.z-z)<d)){f.x=n.x;f.z=n.z;}f.does='step';f.beat=(f.beat+dt*1.35)%1;}
  else{if(f.does==='step')f.does='guard';f.beat=(f.beat+dt*.4)%1;if(f.cd<=0){f.does='slash';f.beat=0;f.cd=1.5+(o.id%5)*.2;g.applyCombatDamage(o.team,u,Math.max(4,Math.min(22,(o.range>5?10:o.dmg)*.9)));}}}
 return news;
}
/** The player's own blow. Returns the one he struck. */
export function strikeBelow(g:Game,u:Unit,foes:Foe[],x:number,z:number,yaw:number,far:boolean,p:RoomPlan):Foe|null{
 const fx=-Math.sin(yaw),fz=-Math.cos(yaw);let best:Foe|null=null,low=far?p.d:2.3;for(const f of foes){if(f.does==='fallBack')continue;const dx=f.x-x,dz=f.z-z,d=Math.hypot(dx,dz);if(d<low&&(dx*fx+dz*fz)/(d||1)>(far?Math.cos(Math.atan2(.5,d)):.6)){low=d;best=f;}}
 if(best){const o=g.state.units.find(o=>o.id===best!.id);if(o){g.applyCombatDamage(u.team,o,u.dmg*1.6);best.does='flinch';best.beat=0;best.struck=g.state.time;}}return best;
}
