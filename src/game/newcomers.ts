/** Families looking for a home look at every village they could walk to, and go where people live best: food put by, free beds, health, rest, safety and a good name
 *  (migration.villageAppeal, the measure the player's village was always judged by). The player's own stream of arrivals is as it was; this is the rest of the world's.
 *  There are as many such families as there are other peoples to receive them. They bring the clothes they walk in and nothing else, and are fed from the village's own store. */
import type {Game} from './sim';
import type {Unit} from './types';
import {sharedAuto} from './autoScope';
import {villageAppeal,foodAttention,migrationSettings} from './migration';
import {reserveSeconds,canFeedMore} from './settlement';
import {raidPush} from './raidMemory';
import {arriveClothed} from './clothingGuide';
import {noteArrivals} from './societyCivicRuntime';
import {birthHall} from './settlements/hearthCap';
import {makeRng,hash32} from './rulerCore';
export const NEWCOMERS={/** how much more a better life weighs in the choice */keen:3,least:.44,ring:[45,30,18,12],meal:8,most:5} as const;
const next=new WeakMap<object,number>();
/** Could this village take people in, and how good does it look to them? 0: no. */
export function welcomeOf(g:Game,team:number):number{
 const t=g.tribe(team);if(!t?.alive||team!==0&&!sharedAuto(g,team)||team===0&&g.state.growthPolicy==='stable')return 0;
 if(t.food<NEWCOMERS.meal*2||g.popNow(team)>=g.popCap(team)||reserveSeconds(g,team)<migrationSettings(team===0?g.state.growthPolicy:undefined).foodReserveSeconds||!canFeedMore(g,team,2))return 0;
 const a=villageAppeal(g,team)*(1-.45*raidPush(g,team));return a<NEWCOMERS.least?0:a;
}
/** Which of these villages a family picks. Pure for a given draw (0..1). */
export function chooseVillage(rows:readonly {team:number;appeal:number}[],draw:number):number|null{
 const w=rows.filter(r=>r.appeal>0).map(r=>({t:r.team,w:r.appeal**NEWCOMERS.keen}));let x=draw*w.reduce((n,r)=>n+r.w,0);
 for(const r of w){x-=r.w;if(x<=0)return r.t;}return w.at(-1)?.t??null;
}
function settle(g:Game,team:number,rng:()=>number):Unit[]{
 if(team===0){g.landSeaFolk();return[];}
 const t=g.tribe(team),hall=birthHall(g,team)??g.state.buildings.find(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b));if(!hall||!g.finished(hall))return[];
 const doors:{x:number;z:number}[]=[];for(const m of [2,4,7])for(let i=0;i<12;i++){const a=i*Math.PI/6,x=hall.x+Math.cos(a)*(hall.w*.5+m),z=hall.z+Math.sin(a)*(hall.d*.5+m);if(g.walkable(x,z))doors.push({x,z});}
 if(!doors.length)return[];const from:{x:number;z:number;door:{x:number;z:number}}[]=[],turn=rng()*Math.PI*2;
 for(const r of NEWCOMERS.ring){for(let i=0;i<16&&from.length<4;i++){const a=turn+i*Math.PI/8,x=hall.x+Math.sin(a)*r,z=hall.z+Math.cos(a)*r;if(!g.walkable(x,z))continue;const door=doors.find(p=>g.workBoard.connected(g,x,z,p.x,p.z));if(door)from.push({x,z,door});}if(from.length)break;}
 if(!from.length)return[];
 const n=Math.min(NEWCOMERS.most,g.popCap(team)-g.popNow(team),Math.floor(t.food/NEWCOMERS.meal),1+Math.floor(rng()*(migrationSettings(undefined).groupSpread+Math.floor(foodAttention(g,team)*3)))),out:Unit[]=[];
 for(let i=0;i<n;i++){t.food-=NEWCOMERS.meal;const p=from[i%from.length],u=g.spawnUnit('worker',p.x,p.z,team);arriveClothed(g,u);u.tx=p.door.x;u.tz=p.door.z;u.homeHall=hall.id;u.recalled=true;u.order='move';u.workReason='Walking to the welcoming village hearth';out.push(u);}
 if(out.length)noteArrivals(g,team,out.length,false);return out;
}
export function tickNewcomers(g:Game):Unit[]{
 const s=g.state;if(s.ended||!g.started)return[];const others=s.tribes.filter(t=>t&&sharedAuto(g,t.id)&&t.id!==0).length;if(!others)return[];
 const rng=makeRng(hash32('newcomers',s.seed,Math.floor(s.time))),wait=()=>migrationSettings(undefined).baseIntervalSeconds*(1+rng())/others,due=next.get(s);
 if(due===undefined){next.set(s,s.time+wait());return[];}if(due>s.time)return[];next.set(s,s.time+wait());
 const team=chooseVillage(s.tribes.filter(t=>t&&t.id!==3).map(t=>({team:t.id,appeal:welcomeOf(g,t.id)})),rng());
 return team===null?[]:settle(g,team,rng);
}
