/** What stands against steel, and what comes out of it: a tank laughs at bullets and blades and fears shells, rockets and beams. Also the light weapons of the last age. The same for every people. */
import {COVER} from './cover';
import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {hash32} from '../skills';
import {eachNear} from '../strike';
import {smokeAt} from './gunfire';
import {unitCombatRole} from '../combatDoctrine';
import {markBurst} from '../guns/flight';
import {nerveOf,setNerve} from '../battle';
export const HEAVY={/** share of a blow that gets through a tank's steel */bullets:.012,manyBullets:.02,beam:.3,blade:.01,lightBlade:.45,/** a shell that bursts on it, in place of what it does to a man */shell:.4,
 /** a rocket from the shoulder: burst, harm to people, share of a tank's strength */rocket:{r:3.4,hit:1.05,steel:.5},/** a tank's own gun */gun:{r:3.6,hit:1.5,steel:.34,wide:.03},/** what a wall gets, times the blow */wall:1.6,
 /** the light blade: from this age, and how much worse than steel it cuts */sunAge:10,sunCut:1.7,fright:.07} as const;
const H=HEAVY;let rolls=0;const roll=(g:Game,n:number)=>hash32(g.state.seed|0,n,(rolls=(rolls+1)%100003))/4294967296;
/** A blade of held sunlight: every swordsman of a people of the last age has one. */
export const sunBladeOf=(g:Game,u:Pick<Unit,'type'|'team'|'range'>)=>u.type==='swordsman'&&u.range<8&&(g.tribe(u.team)?.age??0)>=H.sunAge;
/** What becomes of a blow on this target: steel turns it, or the light blade makes it worse. */
export function throughSteel(g:Game,source:Unit|undefined,target:Unit,dmg:number,shell=false):number{
 const sun=!!source&&sunBladeOf(g,source);if(target.type!=='tank')return sun?dmg*H.sunCut:dmg;
 if(!source)return shell?dmg*H.shell:dmg;if(sun)return dmg*H.lightBlade;const role=unitCombatRole(source);if(role==='artillery')return dmg;
 return dmg*(source.range<8?H.blade:source.firearm==='beamRifle'?H.beam:source.firearm==='machineGun'?H.manyBullets:H.bullets);
}
/** Something bursts here: worst in the middle, by luck farther out, friend or foe. */
export function blast(g:Game,by:Unit,x:number,z:number,k:{r:number;hit:number;steel:number},struck?:Unit){
 // whoever it strikes in the chest is dead, whatever the splinters do
 if(struck&&struck.type!=='tank'&&struck.team!==by.team)g.dealDamage(by,struck,true);
 const near:[Unit,number][]=[];eachNear(g,x,z,k.r+1,(u,d)=>{if(!u.boat&&!u.shelterId&&u!==by&&(u!==struck||u.type==='tank'||u.team===by.team))near.push([u,d]);});
 for(const [u,d] of near){const q=Math.max(0,1-Math.max(0,d-(u.type==='tank'?1.2:0))/k.r);if(q<=0)continue;const own=u.team===by.team;if(own&&u.type==='tank')continue;
  const harm=u.type==='tank'?u.maxHp*k.steel*(.7+.6*roll(g,u.id))*Math.max(.5,q):u.maxHp*k.hit*(u.posture&&u!==struck?COVER.blast[u.posture]:1)*(roll(g,u.id)<.3+q*.8?.2+q*.95:.06+.1*q);
  if(own){u.hp=Math.max(1,u.hp-harm*.5);continue;}g.applyCombatDamage(by.team,u,harm);if(u.hp>0)setNerve(u,Math.max(0,nerveOf(u)-H.fright*q));}
 for(const b of g.state.buildings)if(b.hp>0&&b.team!==by.team&&g.isFoe(by.team,b.team)&&Math.hypot(Math.max(0,Math.abs(b.x-x)-b.w/2),Math.max(0,Math.abs(b.z-z)-b.d/2))<1.2)g.applyCombatDamage(by.team,b,by.dmg*H.wall,by.id);
 markBurst(g,x,z,k.r);g.onSfx('shellburst',{x,z});
}
/** Flash, smoke and the crack of a tank's gun. */
export function tankMuzzle(g:Game,u:Unit){const f=u.facing??0,out=(g.tribe(u.team)?.age??7)>=8?4.3:1.9;g.onSfx('cannon',{x:u.x,z:u.z});smokeAt(g,u.x+Math.sin(f)*out,g.height(u.x,u.z)+1.8,u.z+Math.cos(f)*out,f,1.6,1.8,true);}
/** A tank fires: near the mark, not always on it. */
export function tankShot(g:Game,u:Unit,t:Unit|Building){
 tankMuzzle(g,u);const d=Math.hypot(t.x-u.x,t.z-u.z),off=d*H.gun.wide*(roll(g,u.id)+roll(g,u.id+1)-1)*2,a=Math.atan2(t.x-u.x,t.z-u.z);blast(g,u,t.x+Math.cos(a)*off,t.z-Math.sin(a)*off,H.gun);
}
/** Whoever carries a rocket looks for steel first. */
export function steelInReach(g:Game,u:Unit):Unit|undefined{let best:Unit|undefined,near=u.range;eachNear(g,u.x,u.z,u.range,(o,d)=>{if(o.type==='tank'&&o.hp>0&&d<near&&g.isFoe(u.team,o.team)){best=o;near=d;}});return best;}
export type Beam={x:number;y:number;z:number;tx:number;ty:number;tz:number;at:number};
const beams=new WeakMap<Game,Beam[]>();
/** For the picture: a line of light for a blink. */
export const beamsOf=(g:Game):readonly Beam[]=>beams.get(g)??[];
export function noteBeam(g:Game,u:Unit,tx:number,ty:number,tz:number){let l=beams.get(g);if(!l)beams.set(g,l=[]);const now=g.state.time;if(l.length&&(l[0].at>now||now-l[0].at>.3))l.splice(0,l.length,...l.filter(b=>b.at<=now&&now-b.at<.3));if(l.length<120)l.push({x:u.x+Math.sin(u.facing)*.9,y:u.y+1.35,z:u.z+Math.cos(u.facing)*.9,tx,ty,tz,at:now});}
