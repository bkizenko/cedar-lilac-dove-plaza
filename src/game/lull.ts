/** Nobody hacks at a shield for ten minutes. Where two lines of foot have stood blade to blade for a while and neither gives, both draw off a few steps, get their breath, shout, and go in again.
 * It comes to both sides alike, and only while the fight hangs even: a line that is winning does not let go. After the rebuilt fights of hoplites and legions (docs/BATTLES_BY_AGE.md). */
import type {Game} from './sim';
import type {Unit} from './types';
import {eachOther,moments} from './strike';
import {fighter,nerveOf} from './battle';
import {isLeaving} from './battleState';
import {unitCombatRole} from './combatDoctrine';
import {handOf} from './fighterHands';
export const LULL={/** hand to hand this long, then apart this long */fight:8,rest:4.5,/** steps back, and within this of the enemy */back:4.2,near:5.5,/** people of each side in it, at least; how uneven it may be; how many on each side must still have heart */least:10,uneven:1.45,heart:.5,/** what a breath gives back */nerve:.02,/** from this age on it is fire that decides, and nobody stands blade to blade */until:6,every:1}as const;
type State={at:number;/** seconds the lines have been at it */hot:number;until:number;teams:Set<number>};
const states=new WeakMap<object,State>();
export const lullNow=(g:Game)=>{const s=states.get(g.state);return !!s&&g.state.time<s.until;};
const inHand=(u:Unit)=>u.hp>0&&u.range<8&&!u.boat&&!u.prisoner&&!u.wallStand&&!u.haulage&&u.gunId===undefined&&fighter(u)&&!isLeaving(u)&&unitCombatRole(u)!=='mounted'&&u.type!=='tank'&&!u.bowAside;
function look(g:Game):State{
 let s=states.get(g.state);const now=g.state.time;if(!s||now<s.at)states.set(g.state,s={at:now,hot:0,until:-1,teams:new Set()});if(now-s.at<LULL.every)return s;const dt=now-s.at;s.at=now;if(now<s.until)return s;
 const n=new Map<number,{all:number;brave:number;hp:number}>();for(const u of g.state.units){if(!inHand(u)||(u.target?.kind!=='unit'))continue;const m=moments.get(u);if(!m||now-Math.max(m.blowAt,m.hurtAt)>4)continue;const q=n.get(u.team)??{all:0,brave:0,hp:0};q.all++;q.hp+=u.hp;if(nerveOf(u)>.35)q.brave++;n.set(u.team,q);}
 const l=[...n].filter(([,q])=>q.all>=LULL.least).sort((a,b)=>b[1].all-a[1].all);if(l.length<2){s.hot=Math.max(0,s.hot-dt*.5);return s;}
 s.hot+=dt;if(s.hot<LULL.fight)return s;const [a,b]=[l[0][1],l[1][1]],even=Math.max(a.hp/b.hp,b.hp/a.hp)<=LULL.uneven&&a.brave/a.all>=LULL.heart&&b.brave/b.all>=LULL.heart;s.hot=even?-4:LULL.fight*.6;
 if(even){s.until=now+LULL.rest;s.teams=new Set([l[0][0],l[1][0]]);}return s;
}
/** True while this one stands back and breathes. */
export function lullAI(g:Game,u:Unit,dt:number):boolean{
 if(!g.fieldOnly&&!g.state.combatDoctrine?.counters)return false;const age=g.tribe(u.team)?.age??0;if(age>=LULL.until)return false;const s=look(g),now=g.state.time;if(now>=s.until||!s.teams.has(u.team)||!inHand(u)||handOf(u)||u.order!=='attack'&&u.order!=='attackmove'&&u.order!=='hold')return false;
 let foe:Unit|undefined,d:number=LULL.near+2;eachOther(g,u.team,u.x,u.z,d,(o,far)=>{if(far<d&&g.isFoe(u.team,o.team)&&fighter(o)&&!isLeaving(o)){d=far;foe=o;}});if(!foe)return s.until-now>1&&u.order==='attack'&&(u.vx=u.vz=0,true);
 // horsemen and those from elsewhere do not keep the truce: whoever is struck now defends himself
 const m=moments.get(u);if(m&&now-m.hurtAt<.9&&s.until-now<LULL.rest-1.2)return false;
 u.nerve=nerveOf(u)>=1?u.nerve:Math.min(1,nerveOf(u)+LULL.nerve*dt);u.facing=Math.atan2(foe.x-u.x,foe.z-u.z);u.workReason='Catching breath';
 if(d<LULL.back){const x=u.x-Math.sin(u.facing)*1.6,z=u.z-Math.cos(u.facing)*1.6;if(g.canStep(u,x,z)){const v=u.speed*.45,f=u.facing;u.vx=-Math.sin(f)*v;u.vz=-Math.cos(f)*v;const nx=u.x+u.vx*dt,nz=u.z+u.vz*dt;if(g.canStep(u,nx,nz)){u.x=nx;u.z=nz;u.y=g.travelHeight(nx,nz);u.stride+=v*dt;return true;}}}
 u.vx=u.vz=0;return true;
}
