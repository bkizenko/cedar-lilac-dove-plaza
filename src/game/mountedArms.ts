/** Two riders who do not fight like the others: the bowman on a horse, who shoots and is gone, and the elephant, which is a weapon for both sides once it is hurt.
 * Horse archers after the Parthians and the steppe; elephants after the wars of the Successors and Carthage (docs/BATTLES_BY_AGE.md). The same for every people. */
import type {Game} from './sim';
import type {Unit} from './types';
import {eachNear,eachOther} from './strike';
import {fighter,nerveOf} from './battle';
import {isLeaving} from './battleState';
import {unitCombatRole} from './combatDoctrine';
import {handOf} from './fighterHands';
export const MOUNTED={/** arrows with him, seconds between them, how far they carry, and what one does */arrows:26,loose:1.7,reach:24,force:60,/** he keeps this far from anybody who can strike him, and rides off so far */shy:12,away:20,/** comes no nearer than this to shoot */near:14,
 /** an elephant with less left than this may run wild, for so long; those it reaches, and how hard */wildAt:.34,wildSeconds:14,wildReach:2.6,wildBlow:55,/** horses will not come nearer, and lose heart */fear:13,fearRate:.09,/** a sweep of tusks and feet hits those beside the first *//** and it needs no aim: whoever is before its feet is struck, so often, so hard; hide and height spare it so much of a blow by hand */sweep:3.4,every:1.15,tread:105,most:7,/** it does not stop at a line but goes on through it, so far beyond, at this share of its pace; seeks the thick of them within */beyond:11,through:.72,seeks:20}as const;
const R=MOUNTED;type Bow={left:number;cd:number;ride?:{x:number;z:number;until:number}};
const bows=new WeakMap<Unit,Bow>(),wild=new WeakMap<Unit,{until:number;yaw:number;hit:Map<number,number>}>(),calmed=new WeakSet<Unit>();
export const arrowsOnHorse=(u:Unit)=>bows.get(u)?.left??R.arrows;
export const runsWild=(g:Game,u:Unit)=>(wild.get(u)?.until??-1)>g.state.time;
/** True while this rider is busy in his own way. */
export function mountedArmsAI(g:Game,u:Unit,dt:number):boolean{return u.type!=='cavalry'||handOf(u)?false:u.horse==='bow'?horseBow(g,u,dt):u.horse==='elephant'?elephant(g,u,dt):false;}
const go=(g:Game,u:Unit,x:number,z:number,dt:number,pace=1)=>{const a=u.tx,b=u.tz,o=u.order;u.tx=x;u.tz=z;u.order='move';g.steer(u,dt,pace);u.tx=a;u.tz=b;u.order=o;};
/** Over open ground a rider goes straight, at his own horse's pace and not the company's; where something is in the way the ordinary walking takes over. */
const paces=new WeakMap<Unit,{at:number;v:number}>();
function gallop(g:Game,u:Unit,x:number,z:number,dt:number,pace:number){const a=Math.atan2(x-u.x,z-u.z),want=u.speed*pace*(g.state.weather==='storm'?.85:1),was=paces.get(u),v0=was&&g.state.time-was.at<.4&&g.state.time>=was.at?was.v:Math.min(u.speed*.6,Math.hypot(u.vx,u.vz)+3);let turn=Math.atan2(Math.sin(a-u.facing),Math.cos(a-u.facing));turn=Math.max(-4.2*dt,Math.min(4.2*dt,turn));const f=u.facing+turn,off=Math.abs(Math.atan2(Math.sin(a-f),Math.cos(a-f))),v=Math.min(want*(off>1.2?.45:1),v0+11*dt),nx=u.x+Math.sin(f)*v*dt,nz=u.z+Math.cos(f)*v*dt;
 if(!g.canStep(u,nx,nz)){go(g,u,x,z,dt,pace);return;}paces.set(u,{at:g.state.time,v});u.facing=f;u.vx=Math.sin(f)*v;u.vz=Math.cos(f)*v;u.x=nx;u.z=nz;u.y=g.travelHeight(nx,nz);u.stride+=v*dt*1.2;}
function horseBow(g:Game,u:Unit,dt:number):boolean{
 let b=bows.get(u);if(!b)bows.set(u,b={left:R.arrows,cd:.4+(u.id%7)*.3});if(b.left<=0||u.order==='move')return false;
 let foe:Unit|undefined,d=1e9,hand:Unit|undefined,hd=1e9;let ax=0,az=0;eachOther(g,u.team,u.x,u.z,34,(o,far)=>{if(o.prisoner||!fighter(o)||isLeaving(o)||!g.isFoe(u.team,o.team)||u.team===0&&!g.visibleAt(o.x,o.z))return;if(far<d){d=far;foe=o;}if(o.range<8){if(far<hd){hd=far;hand=o;}const k=1/(far*far+1);ax+=(u.x-o.x)*k;az+=(u.z-o.z)*k;}});
 // told to go for one man, he shoots at that one as long as he can reach him
 const t=u.target?.kind==='unit'&&u.target.hp>0&&g.isFoe(u.team,u.target.team)?u.target:undefined;if(!foe){b.ride=undefined;return false;}const aim=t&&Math.hypot(t.x-u.x,t.z-u.z)<=R.reach?t:foe,ad=Math.hypot(aim.x-u.x,aim.z-u.z),now=g.state.time;
 b.cd-=dt;if(b.cd<=0&&ad<=R.reach&&ad>3){const keep=u.dmg;u.dmg=R.force;g.fireArrow(u,aim);u.dmg=keep;b.left--;b.cd=R.loose*(.85+((u.id*37)%10)/33);g.onSfx('bow',{x:u.x,z:u.z});}
 if(b.ride&&(now>b.ride.until||Math.hypot(b.ride.x-u.x,b.ride.z-u.z)<2.5))b.ride=undefined;
 if(!b.ride&&hand&&hd<R.shy){const base=Math.atan2(ax,az);for(const off of [0,.5,-.5,1.1,-1.1])/* all the same way: riders who cross each other stand still */{const x=u.x+Math.sin(base+off)*R.away,z=u.z+Math.cos(base+off)*R.away;if(g.walkable(x,z)&&g.workBoard.connected(g,u.x,u.z,x,z)){b.ride={x,z,until:now+3};g.invalidateRoute(u);break;}}}
 u.target=t??null;if(b.ride){u.workReason='Riding off, shooting back';gallop(g,u,b.ride.x,b.ride.z,dt,1.1);return true;}
 if(u.order==='hold'||u.order==='idle'){u.workReason='Shooting from the saddle';u.facing=Math.atan2(aim.x-u.x,aim.z-u.z);return ad<=R.reach;}
 if(ad>R.near+3){u.workReason='Riding up to shoot';const k=(ad-R.near)/ad;gallop(g,u,u.x+(aim.x-u.x)*k,u.z+(aim.z-u.z)*k,dt,.95);return true;}
 // along their front, never still
 const side=Math.floor(now/9)%2?1:-1,a=Math.atan2(u.x-aim.x,u.z-aim.z)+side*.45,x=aim.x+Math.sin(a)*(R.near+1.5),z=aim.z+Math.cos(a)*(R.near+1.5);u.workReason='Shooting from the saddle';if(g.walkable(x,z))gallop(g,u,x,z,dt,.6);return true;
}
/** Blows by hand reach its legs, not its life; long spears and shot do better. Arrows stick in hide and padding. */
export const thickHide=(t:Unit,by?:Unit)=>t.horse==='elephant'&&t.type==='cavalry'&&by?by.range<8?(by.range>=3.2?.75:.4):by.type==='archer'?.6:1:1;
const sweeps=new WeakMap<Unit,number>(),paths=new WeakMap<Unit,{x:number;z:number;until:number}>();
/** Through the ranks and out behind, then round and in again: an elephant that stands and pokes at a line is wasted. It heads for where they stand thickest. */
function plough(g:Game,u:Unit,dt:number):boolean{
 if(u.order!=='attack'&&u.order!=='attackmove'||u.target&&u.target.kind!=='unit'){paths.delete(u);return false;}
 const now=g.state.time;let p=paths.get(u);if(p&&(now>p.until||Math.hypot(p.x-u.x,p.z-u.z)<2)){paths.delete(u);p=undefined;}
 if(!p){const foes:Unit[]=[];eachOther(g,u.team,u.x,u.z,R.seeks,o=>{if(!o.prisoner&&!o.wallStand&&!isLeaving(o)&&unitCombatRole(o)!=='mounted'&&g.isFoe(u.team,o.team)&&(u.team!==0||g.visibleAt(o.x,o.z)))foes.push(o);});if(!foes.length)return false;
  let best=foes[0],score=-1e9;for(const o of foes.slice(0,40)){let n=0;for(const q of foes)if(Math.abs(q.x-o.x)<3&&Math.abs(q.z-o.z)<3)n++;const d=Math.hypot(o.x-u.x,o.z-u.z),turn=Math.abs(Math.atan2(Math.sin(Math.atan2(o.x-u.x,o.z-u.z)-u.facing),Math.cos(Math.atan2(o.x-u.x,o.z-u.z)-u.facing))),s=Math.min(n,8)-d*.25-turn*1.2;if(s>score){score=s;best=o;}}
  const d=Math.max(.5,Math.hypot(best.x-u.x,best.z-u.z)),dx=(best.x-u.x)/d,dz=(best.z-u.z)/d;for(let far=R.beyond;far>=0&&!p;far-=3.5){const x=best.x+dx*far,z=best.z+dz*far;if(g.walkable(x,z)&&g.workBoard.connected(g,u.x,u.z,x,z))p={x,z,until:now+(d+far)/Math.max(1,u.speed*R.through)*1.6+1};}
  if(!p)return false;paths.set(u,p);}
 u.workReason='Trampling through them';gallop(g,u,p.x,p.z,dt,R.through);return true;
}
function elephant(g:Game,u:Unit,dt:number):boolean{
 const now=g.state.time;
 // horses that do not know the smell shy from it
 eachOther(g,u.team,u.x,u.z,R.fear,(o,d)=>{if(unitCombatRole(o)!=='mounted'||o.horse==='elephant'||o.prisoner||!g.isFoe(u.team,o.team))return;const n=Math.max(.05,nerveOf(o)-R.fearRate*dt*(1.4-d/R.fear));o.nerve=Math.round(n*1e4)/1e4;});
 let w=wild.get(u);
 if(!w&&u.hp<u.maxHp*R.wildAt&&!calmed.has(u)){calmed.add(u);// two in three go mad with pain; the driver of the third holds it, or puts it down
  if((Math.imul(u.id+g.state.seed,2654435761)>>>0)%3){let x=0,z=0;eachNear(g,u.x,u.z,12,o=>{if(o.team!==u.team){x+=u.x-o.x;z+=u.z-o.z;}});wild.set(u,w={until:now+R.wildSeconds,yaw:x||z?Math.atan2(x,z):u.facing+Math.PI,hit:new Map()});g.onSfx('mammoth',{x:u.x,z:u.z});if(u.team===0)g.banner('One of our elephants has gone wild',4);}}
 if(w){if(now>w.until){wild.delete(u);return false;}
  u.target=null;u.workReason='Mad with pain';w.yaw+=Math.sin(now*1.7+u.id)*.9*dt;const x=u.x+Math.sin(w.yaw)*7,z=u.z+Math.cos(w.yaw)*7;if(!g.walkable(x,z))w.yaw+=1.1;else gallop(g,u,x,z,dt,1.15);
  const near:Unit[]=[];eachNear(g,u.x,u.z,R.wildReach,o=>{if(o!==u&&!o.prisoner&&(w!.hit.get(o.id)??-9)<now-1.4)near.push(o);});
  for(const o of near){w.hit.set(o.id,now);/* its own side too: the blow is nobody's order */if(o.team===u.team){o.hp=Math.max(0,o.hp-R.wildBlow*(unitCombatRole(o)==='mounted'?.5:1));if(o.hp>0){o.floored={at:now,until:now+2};o.nerve=Math.max(.05,nerveOf(o)-.25);}else g.addBurst(o.x,o.y+.8,o.z,'#8a6a48',6);}else{g.applyCombatDamage(u.team,o,R.wildBlow,u.id);if(o.hp>0)o.floored={at:now,until:now+2};}}
  return true;}
 if(plough(g,u,dt))return true;
 // it needs no aim: whoever stands before its feet goes down
 if((u.order==='attack'||u.order==='attackmove'||u.order==='hold')&&now-(sweeps.get(u)??-9)>=R.every){const fx=Math.sin(u.facing),fz=Math.cos(u.facing);let n=0;const met:Unit[]=[];eachOther(g,u.team,u.x+fx*1.6,u.z+fz*1.6,R.sweep,o=>{if(n<R.most&&!o.prisoner&&!o.wallStand&&g.isFoe(u.team,o.team)){n++;met.push(o);}});
  if(met.length){sweeps.set(u,now);for(const o of met){const braces=o.range>=3.2&&o.order!=='move';g.applyCombatDamage(u.team,o,R.tread*(braces?.55:1),u.id);if(o.hp<=0){g.addBurst(o.x,o.y+.8,o.z,'#8a6a48',5);continue;}if(!o.floored&&!braces&&(o.id+Math.floor(now*2))%2===0)o.floored={at:now,until:now+1.8};const x=o.x+fx*1.2+(o.x-u.x)*.15,z=o.z+fz*1.2+(o.z-u.z)*.15;if(g.canStep(o,x,z)){o.x=x;o.z=z;o.y=g.travelHeight(x,z);}o.nerve=Math.max(.05,nerveOf(o)-.06);}}}
 return false;
}
