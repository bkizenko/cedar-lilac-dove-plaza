import {shotStopped} from '../wallStairs';
import type {Game} from '../sim';
import {hasFired,waitsToFire} from './fireWord';
import type {Building,Unit} from '../types';
import {hash32} from '../skills';
import {weatherFactors} from '../forces/weather';
import {formationOf,unitCombatRole} from '../combatDoctrine';
import {eachNear,noteShotAt} from '../strike';
import {isRunning} from '../running';
import {armsLevel,learnArms,ARMS_RULES} from '../armsSkill';
import {ARCHERY_RULES} from '../archery';
import {cue} from '../fightCues';
import {nerveOf,setNerve} from '../battle';
import {combatLevel} from '../warfare';
import {byHand} from '../fighterHands';
import {aimNow,noteShot,watchAim} from './aim';
import {arrowsOf,drawKnife,pistolRounds,spendArrow,spendPistol} from './quiver';
import {strikeFriend} from './friendly';
import {gunOf,type Firearm} from './firearms';
import {blast,HEAVY,noteBeam,steelInReach} from './heavy';
import {exposure,steadied} from './cover';
import {pistolOf,sideArmOf} from './sideArms';

/** One pull of the trigger, for every people: does it go off, is a friend in the way, whom does the ball meet, and what stays in the air afterwards. */
export const GUN_RULES={/** share of the reach at which a ball is as good as at the muzzle, what is left at the end of it, and what is left behind one body */fresh:.25,least:.3,passed:.6,/** a friend this close to the muzzle kneels or leans aside, farther ones are in the way */kneel:2.4,/** and in one's own company so far, for they are drilled to it */kneelRanks:6,/** half the width of the way that must be free */clear:.25,/** waits so long for a free way, then steps aside */patient:1.2,step:1.7,
 /** ranks that take turns: so deep */ranks:3,/** with the enemy nearer than this nobody waits for turn or word */noWaiting:15,/** a volley goes when so much of the company is ready, and waits no longer than this */ready:.7,holdFire:2.2,
 /** smoke: how long a cloud stands in still air, how near it blinds, how much one cloud costs the aim, and the worst it gets */lasts:9,blinds:7,haze:.07,thickest:.5,mostClouds:260,
 /** a ball flies on so much farther than aimed */beyond:1.35,/** how wide a miss goes for each metre */wide:.055,/** a horse is a big mark */horse:1.25,/** the bang and the smoke: so near the mark it is felt, by horses, by raw people, by seasoned ones */frightMeters:5,frightHorse:.05,frightRaw:.03,frightOld:.006} as const;
const R=GUN_RULES;
export type Cloud={x:number;y:number;z:number;dx:number;dz:number;at:number;size:number;lasts:number;flash:boolean};
const clouds=new WeakMap<Game,Cloud[]>();
/** For the picture: every cloud still in the air. */
export function cloudsOf(g:Game):readonly Cloud[]{return clouds.get(g)??[];}
/** Smoke at the muzzle, for those who shoot at something else than people. */
export const puffAt=(g:Game,u:Unit,f:Firearm,yaw:number)=>puff(g,u,f,yaw);
function puff(g:Game,u:Unit,f:Firearm,yaw:number,flash=true){
 let l=clouds.get(g);if(!l)clouds.set(g,l=[]);const now=g.state.time;if(l.length&&(l[0].at>now||now-l[0].at>l[0].lasts))l.splice(0,l.length,...l.filter(c=>c.at<=now&&now-c.at<c.lasts));
 const dx=Math.sin(yaw),dz=Math.cos(yaw),wind=Math.max(.3,weatherFactors(g.state.weather).wind);
 l.push({x:u.x+dx*1.2,y:u.y+1.35,z:u.z+dz*1.2,dx,dz,at:now,size:f.smoke,lasts:Math.max(.5,R.lasts*Math.min(1,f.smoke)*.6/wind),flash});if(l.length>R.mostClouds)l.splice(0,l.length-R.mostClouds);
}
/** Smoke that no hand gun made: a ship's guns, a funnel. */
export function smokeAt(g:Game,x:number,y:number,z:number,yaw:number,size:number,lasts:number,flash=false){
 let l=clouds.get(g);if(!l)clouds.set(g,l=[]);if(l.length>=R.mostClouds)return;l.push({x,y,z,dx:Math.sin(yaw),dz:Math.cos(yaw),at:g.state.time,size,lasts,flash});
}
/** 0.5..1: what the shooter still sees through the powder smoke before them. */
export function throughSmoke(g:Game,u:Unit,t:{x:number;z:number}):number{
 const l=clouds.get(g);if(!l?.length)return 1;const now=g.state.time,d=Math.hypot(t.x-u.x,t.z-u.z)||1,fx=(t.x-u.x)/d,fz=(t.z-u.z)/d;let n=0;
 for(const c of l){const s=(c.x-u.x)*fx+(c.z-u.z)*fz;if(s<-.5||s>R.blinds||now-c.at>c.lasts||now-c.at<.4||Math.abs((c.x-u.x)*fz-(c.z-u.z)*fx)>2)continue;n+=Math.min(1,c.size)*(1-(now-c.at)/c.lasts);}
 return Math.max(R.thickest,1/(1+R.haze*n));
}
let pulls=0;
const roll=(g:Game,u:Unit,n:number)=>hash32(g.state.seed|0,u.id*37+n,Math.round(g.state.time*50)+(pulls=(pulls+1)%991))/4294967296;
/** 0..1 that a ball goes home on someone who stands still in clear air. */
export const gunHit=(f:Firearm,skill:number,distance:number,aim=1)=>Math.min(1,(ARCHERY_RULES.close+ARCHERY_RULES.closeSkill*skill)*(.5+.5*Math.min(1,aim))/(1+(Math.max(0,distance)/((f.half+f.skill*skill)*aim))**2));
type Gun={held:number;blocked:number;shotAt:number;readyAt:number;/** the magazine is being changed: from when to when */from:number;till:number};
const guns=new WeakMap<Unit,Map<string,Gun>>();
/** A fresh issue has its own load and magazine, even when its model is unchanged. */
export const resetGunCycle=(u:Unit)=>guns.delete(u);
/** Every gun a person carries keeps its own count: the pistol is still full when the rifle is empty. */
const gunState=(g:Game,u:Unit,f:Firearm)=>{let all=guns.get(u);if(!all)guns.set(u,all=new Map());let s=all.get(f.name);if(!s||s.shotAt>g.state.time){s={held:Math.min(f.held??1,Math.max(1,roundsOf(u,f))),blocked:0,shotAt:-1e9,readyAt:-1,from:-1,till:-1};all.set(f.name,s);}return s;};
/** Pulls of the trigger this person still has for this gun, the magazine counted in. */
const roundsOf=(u:Unit,f:Firearm)=>f.own&&u.bowAside?.gun?pistolRounds(u,u.bowAside.gun):Math.max(0,arrowsOf(u)*(f.perLoad??1)-(u.gunLoadSpent??0));
/** One pull, or a part of one, is gone from the magazine and from the belt. False when nothing was left. */
function spendRound(u:Unit,f:Firearm,pull=1):boolean{
 if(f.own&&u.bowAside?.gun)return spendPistol(u,u.bowAside.gun);
 if(arrowsOf(u)<=0){spendArrow(u);return false;}
 const perLoad=f.perLoad??1,spent=(u.gunLoadSpent??0)+pull;
 for(let n=Math.floor(spent/perLoad);n>0&&arrowsOf(u)>0;n--)spendArrow(u);
 const rest=spent%perLoad;
 if(rest>0&&arrowsOf(u)>0){u.arrows=arrowsOf(u);u.gunLoadSpent=rest;}else delete u.gunLoadSpent;
 return true;
}
/** After a pull: time to the next one, or a fresh magazine. */
function chamber(g:Game,u:Unit,f:Firearm,s:Gun,pull=1){
 const now=g.state.time,odd=(u.rof/f.load)*(.92+roll(g,u,9)*.16);s.held-=pull;
 if(s.held<=1e-6)changeMagazine(g,u,f,s,(f.held?f.fill!:f.load)*odd);else u.cd=(pull<1||f.auto&&!f.balls?f.auto!:f.load)*odd;
 if(s.from>now)s.from=s.till=-1;
}
function changeMagazine(g:Game,u:Unit,f:Firearm,s:Gun,takes:number){s.held=Math.min(f.held??1,Math.max(1,roundsOf(u,f)));s.from=g.state.time;s.till=s.from+takes;u.cd=takes;}
/** The player calls for a fresh magazine before the old one is empty. */
export function reloadGun(g:Game,u:Unit):boolean{
 const f=gunOf(g,u);if(!f||!f.held||u.range<8)return false;const s=gunState(g,u,f),now=g.state.time;if(s.till>now||s.held>=f.held-1e-6||roundsOf(u,f)<=s.held+1e-6)return false;
 changeMagazine(g,u,f,s,f.fill!*(u.rof/f.load));return true;
}
export type GunCount={name:string;/** in the gun, what it holds, and what else is at the belt */mag:number;size:number;spare:number;/** 0..1 while it is being loaded */loading:number|null;auto:boolean};
/** For the player's eye. */
export function gunCount(g:Game,u:Unit):GunCount|null{
 const f=gunOf(g,u);if(!f||u.range<8)return null;const s=gunState(g,u,f),now=g.state.time,k=f.auto?f.balls??1:1,all=roundsOf(u,f),busy=s.till>now&&s.from<=now,mag=Math.min(s.held,all);
 return{name:f.name,mag:busy?0:Math.round(mag*k),size:(f.held??1)*k,spare:Math.round((busy?all:all-mag)*k),loading:busy?(now-s.from)/Math.max(.01,s.till-s.from):null,auto:!!f.auto};
}
/** The long gun is empty or being loaded, and somebody is near: the pistol, if there is one. */
export function drawPistol(g:Game,u:Unit):boolean{const p=u.bowAside?.gun?undefined:pistolOf(g,u);if(!p||pistolRounds(u,p.gun!)<=0)return false;drawKnife(u,p);return !!u.bowAside?.gun;}
/** Who stands in the way of the ball, first of all. */
function inTheWay(g:Game,u:Unit,fx:number,fz:number,to:number,width:number,only:(o:Unit)=>boolean):{o:Unit;s:number}|undefined{
 let best:{o:Unit;s:number}|undefined;
 eachNear(g,u.x+fx*to/2,u.z+fz*to/2,to/2+1.5,o=>{if(o===u||o.hp<=0||o.shelterId||!only(o))return;const s=(o.x-u.x)*fx+(o.z-u.z)*fz;if(s<=.3||s>to||best&&s>=best.s)return;if(Math.abs((o.x-u.x)*fz-(o.z-u.z)*fx)<=width+o.r*.6)best={o,s};});
 return best;
}
/** Those with slow guns fire rank by rank; those with quicker ones wait for the word and fire together. True while this one still waits. */
function waitsForTheWord(g:Game,u:Unit,f:Firearm,s:Gun,fx:number,fz:number,near:number):boolean{
 if(near<R.noWaiting)return false;const now=g.state.time,line=formationOf(g,u);if(!line||f.held||line.memberIds.length<6)return false;
 if(f.turns){
  if(now-s.shotAt<30)return false; // already in the round: the loading time keeps the turns
  if(s.readyAt<0){fx=Math.sin(line.facing);fz=Math.cos(line.facing);/* the ranks of the company, not the way to this one mark */const back=-(u.x*fx+u.z*fz),front=Math.min(...g.state.units.filter(o=>o.firearm===u.firearm&&o.team===u.team&&o.hp>0&&line.memberIds.includes(o.id)).map(o=>-(o.x*fx+o.z*fz)));s.readyAt=now+Math.min(R.ranks-1,Math.max(0,Math.round((back-front)/1.5)))%R.ranks*f.load/R.ranks;}
  if(now<s.readyAt)return true;s.readyAt=-1;return false;
 }
 if(s.readyAt<0)s.readyAt=now;if(now-s.readyAt>=R.holdFire){s.readyAt=-1;return false;}
 const word=volleys.get(line);if(word!==undefined&&now>=word&&now-word<.45){s.readyAt=-1;return false;}
 let all=0,ready=0;const ids=new Set(line.memberIds);eachNear(g,u.x,u.z,16,o=>{if(o.team!==u.team||o.firearm!==u.firearm||!ids.has(o.id)||o.rout||o.bowAside)return;all++;if(o===u||[...guns.get(o)?.values()??[]].some(k=>k.readyAt>=0))ready++;});
 if(ready>=all*R.ready){volleys.set(line,now);s.readyAt=-1;return false;}
 return true;
}
/** Horses and people who never stood before guns lose heart at the noise and smoke, hit or not. */
function frighten(g:Game,u:Unit,t:Unit|Building,f:Firearm){
 const loud=Math.min(1.2,f.smoke)/(f.balls??1);if(loud<.3)return;
 eachNear(g,t.x,t.z,R.frightMeters,o=>{if(o.team===u.team||o.hp<=0||o.prisoner||!g.isFoe(u.team,o.team)||byHand(g,o))return;
  const old=Math.max(o.discipline??0,combatLevel(o)/5),by=(unitCombatRole(o)==='mounted'?R.frightHorse:R.frightRaw+(R.frightOld-R.frightRaw)*Math.min(1,old*1.6))*loud*(o.firearm?.5:1);setNerve(o,Math.max(0,nerveOf(o)-by));});
}
/** The player's own person fires along the eye. `meet` says who stands first in a line so far beside the look; what goes wide is the gun, the skill, the breath and the smoke, the same as for everybody.
 *  steady: 1 from the hip, less when the eye is along the barrel. False when nothing left the gun. */
export function shootAlong(g:Game,u:Unit,yaw:number,steady:number,meet:(side:number,up:number,far:number,past?:ReadonlySet<Unit>)=>Unit|undefined):boolean{
 const f=gunOf(g,u);if(!f)return false;const now=g.state.time,s=gunState(g,u,f);if(u.cd>0)return false;u.facing=yaw;s.blocked=0;s.shotAt=now;
 const pull=f.auto&&f.balls?1/f.balls:1,balls=f.auto?1:f.balls??1;if(roundsOf(u,f)<=0){spendRound(u,f,pull);return false;}chamber(g,u,f,s,pull);
 const wet=weatherFactors(g.state.weather).wet;if(roll(g,u,1)<f.fails+(f.wet-f.fails)*wet){puff(g,u,{...f,smoke:Math.min(.3,f.smoke)},yaw,false);cue(g,'fight:misfire',u);return false;}
 spendRound(u,f,pull);
 const skill=armsLevel(u,'gunnery'),aim=Math.max(.25,aimNow(g,u,true)*throughSmoke(g,u,{x:u.x+Math.sin(yaw)*20,z:u.z+Math.cos(yaw)*20}));noteShot(g,u);learnArms(g,u,'gunnery',ARMS_RULES.arrow/(f.held??1)/(f.balls??1)*2);
 puff(g,u,f,yaw);cue(g,'fight:gun',u,{weapon:'gun',team:u.team,heavy:u.firearm==='handCannon'||u.firearm==='shotgun'});
 if(u.firearm==='rocketLauncher'&&!u.bowAside){const o=meet(0,0,f.reach*R.beyond),far=o?0:44;blast(g,u,o?.x??u.x+Math.sin(yaw)*far,o?.z??u.z+Math.cos(yaw)*far,HEAVY.rocket,o);return true;}
 if(u.firearm==='beamRifle'&&!u.bowAside){const o=meet(0,0,f.reach*R.beyond),far=f.reach;noteBeam(g,u,o?.x??u.x+Math.sin(yaw)*far,o?o.y+1.1:u.y+1.3,o?.z??u.z+Math.cos(yaw)*far);}
 for(let k=0;k<balls;k++){
  const off=.4/(f.half+f.skill*skill)/aim*steady*Math.sqrt(roll(g,u,20+k)),a=roll(g,u,40+k)*Math.PI*2,sx=Math.cos(a)*off,sy=Math.sin(a)*off,past=new Set<Unit>(),full=u.dmg;
  // near by a ball strikes with all its force; far out it is spent. The strong cartridges go through one body into the next.
  for(let n=0,force=1;n<(f.through??1);n++,force*=R.passed){const hit=meet(sx,sy,f.reach*R.beyond,past);if(!hit)break;past.add(hit);
   const d=Math.hypot(hit.x-u.x,hit.z-u.z);if(hit.team===u.team){strikeFriend(g,hit,full*.42*force);continue;}
   if(n===0)frighten(g,u,hit,f);u.dmg=full*force*spent(f,d);try{g.dealDamage(u,hit,true);}finally{u.dmg=full;}}
 }
 return true;
}
/** Share of its force a ball still has after so many metres. */
export const spent=(f:Pick<Firearm,'reach'>,d:number)=>Math.max(R.least,1-(1-R.least)*(Math.max(0,d-f.reach*R.fresh)/(f.reach*(1-R.fresh)))**1.2);
const volleys=new WeakMap<object,number>();
/** The shooter has the mark in reach and a loaded gun. Sets the time to the next pull itself. */
export function shoot(g:Game,u:Unit,t:Unit|Building):void{
 const f=gunOf(g,u);if(!f)return g.dealDamage(u,t);if(u.firearm==='rocketLauncher'&&!u.bowAside&&(t.kind!=='unit'||t.type!=='tank'))t=steelInReach(g,u)??t;
 const now=g.state.time,s=gunState(g,u,f),dx=t.x-u.x,dz=t.z-u.z,d=Math.hypot(dx,dz)||.01,yaw=Math.atan2(dx,dz),fx=dx/d,fz=dz/d,stance=watchAim(g,u);u.facing=yaw;
 if(t.kind==='unit'&&shotStopped(g,u,t)){u.cd=.3;u.workReason='Something stands in the way';return;}
 if(f.setUp&&now-stance.at<f.setUp){u.cd=.2;u.workReason='Setting up';return;}
 const line=formationOf(g,u),friend=inTheWay(g,u,fx,fz,Math.min(d-1.2,14),R.clear,o=>o.team===u.team&&!o.posture/* down, and out of the way */&&Math.abs(o.y-u.y)<1.5/* over the heads of those below the wall */&&!(Math.hypot(o.x-u.x,o.z-u.z)<(line&&line===formationOf(g,o)?R.kneelRanks:R.kneel)));
 if(friend){u.cd=.25;s.blocked+=.25;if(s.blocked>=R.patient&&u.order==='attack'){s.blocked=0;const side=u.id%2?1:-1;for(const k of [side,-side]){const x=u.x+fz*k*R.step,z=u.z-fx*k*R.step;if(g.canStep(u,x,z)){let taken=false;eachNear(g,x,z,.8,o=>{taken||=o!==u;});if(taken)continue;u.x=x;u.z=z;u.y=g.travelHeight(x,z);g.invalidateRoute(u);break;}}}return;}
 s.blocked=0;if(waitsToFire(g,u)){u.cd=.05;u.workReason='Waiting for the word to fire';return;}if(!u.holdFire&&waitsForTheWord(g,u,f,s,fx,fz,d)){u.cd=.12;return;}hasFired(u);
 s.shotAt=now;if(roundsOf(u,f)<=0){spendRound(u,f);if(u.bowAside?.gun)drawKnife(u,sideArmOf(g,u));else if(d<15)drawPistol(g,u);return;}chamber(g,u,f,s);
 const wet=weatherFactors(g.state.weather).wet;if(roll(g,u,1)<f.fails+(f.wet-f.fails)*wet){u.cd*=.7;puff(g,u,{...f,smoke:Math.min(.3,f.smoke)},yaw,false);cue(g,'fight:misfire',u);return;}
 spendRound(u,f);
 const skill=armsLevel(u,'gunnery'),aim=aimNow(g,u,true)*steadied(u)*throughSmoke(g,u,t);noteShot(g,u);learnArms(g,u,'gunnery',ARMS_RULES.arrow/(f.held??1)/(f.balls??1)*2);
 puff(g,u,f,yaw);cue(g,'fight:gun',u,{weapon:'gun',team:u.team,heavy:u.firearm==='handCannon'});
 frighten(g,u,t,f);const light=u.firearm==='beamRifle'&&!u.bowAside;
 if(u.firearm==='rocketLauncher'&&!u.bowAside){const wide=roll(g,u,3)<gunHit(f,skill,d,aim)*(t.kind==='unit'&&t.type==='tank'?1.5:1)?.4:(roll(g,u,20)-.5)*d*.16,far=(roll(g,u,40)-.5)*Math.abs(wide)*1.5;blast(g,u,t.x+fz*wide+fx*far,t.z-fx*wide+fz*far,HEAVY.rocket);return;}
 if(light)noteBeam(g,u,t.x+(roll(g,u,20)-.5)*.6,g.height(t.x,t.z)+1.1,t.z+(roll(g,u,40)-.5)*.6);
 for(let k=0;k<(f.balls??1);k++){
  if(t.kind==='building'){if(t.hp>0)g.dealDamage(u,t);continue;}
  const pace=Math.hypot(t.vx,t.vz),rides=unitCombatRole(t)==='mounted',A=ARCHERY_RULES,moving=isRunning(t)?rides?A.riding*1.4:A.running*1.2:pace>.5?.92:1,home=t.hp>0&&roll(g,u,3+k)<Math.min(1,gunHit(f,skill,d,aim)*exposure(g,t,u.x,u.z)*moving*(rides?R.horse:1));
  let hit:Unit|undefined=home?t:undefined;
  if(!home){const off=(roll(g,u,20+k)-.5)*2*R.wide+(roll(g,u,40+k)<.5?-1:1)*(t.r+.3)/d,a=yaw+off,sx=Math.sin(a),sz=Math.cos(a);
   // Half of those that go wide go over or into the ground as well.
   if(roll(g,u,60+k)<.5)hit=inTheWay(g,u,sx,sz,Math.min(f.reach*R.beyond,d*1.8),.1,o=>o!==t&&!o.prisoner&&(o.team===u.team?Math.hypot(o.x-u.x,o.z-u.z)>R.kneelRanks&&roll(g,u,80+k)<A.friend:g.isFoe(u.team,o.team)&&(o.militia||o.type!=='worker')))?.o;}
  if(hit!==t)noteShotAt(g,t,u.id);if(!hit)continue;
  if(hit.team===u.team)strikeFriend(g,hit,u.dmg*.42);else g.dealDamage(u,hit,true);
 }
}

