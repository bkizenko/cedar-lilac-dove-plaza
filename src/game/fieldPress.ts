import type {Game} from './sim';
import type {Unit} from './types';
import {dismissHost,fighter,orderAssault,strength} from './battle';
import {assignCompanies,unitCombatRole} from './combatDoctrine';
import {leavingField} from './fieldStep';
import {GUNS} from './guns';
import {moments} from './strike';
import {tellPace} from './looseBody';

/** What the leader of an attacking army never lets happen on the battle page, whatever plan fieldCommand.ts has made: standing under fire he cannot answer, standing about while the enemy is there,
 *  and letting a beaten few get away. Troops under guns either go at them at a run or get out of their reach; the riders go for the guns first. */
export const PRESS_RULES={look:1.2,/** struck so lately, with nobody nearer than this: it is fire from afar */fireSeconds:3,far:16,/** share of them struck so before he sends them in */struck:.04,/** so much stronger he makes an end of it */over:2.2,/** standing so long with nothing to do */idle:2} as const;
const R=PRESS_RULES;
type State={at:number;stormed:boolean;ended:boolean;idle:WeakMap<Unit,number>};
const states=new WeakMap<Game,State>();
/** For the tests and the panel. */
export const pressOf=(g:Game)=>states.get(g);
const power=(l:readonly Unit[])=>l.reduce((n,u)=>n+strength(u),0);
export function pressOn(g:Game,team:number,attacks:boolean){
 let s=states.get(g);const now=g.state.time;if(!s||s.at>now)states.set(g,s={at:-1e9,stormed:false,ended:false,idle:new WeakMap()});if(now-s.at<R.look||!attacks)return;s.at=now;
 const able=(u:Unit)=>u.hp>0&&!u.prisoner&&fighter(u)&&!leavingField(u),us=g.state.units.filter(u=>u.team===team&&able(u)&&u.gunId===undefined&&!u.wallStand),them=g.state.units.filter(u=>u.team!==team&&able(u)&&g.isFoe(team,u.team));
 if(!us.length||!them.length)return;
 const nearest=(u:Unit)=>{let b=them[0],d=Infinity;for(const o of them){const q=Math.hypot(o.x-u.x,o.z-u.z);if(q<d){d=q;b=o;}}return{o:b,d};};
 const guns=(g.state.guns?.list??[]).filter(q=>q.team!==team&&q.phase!=='wreck'&&q.hp>0&&q.crew.length>0),mine=(g.state.guns?.list??[]).filter(q=>q.team===team&&q.phase!=='wreck'&&q.crew.length>0);
 if(!s.stormed){
  let hit=0;for(const u of us){const m=moments.get(u);if(m&&now-Math.max(m.hurtAt,m.shotAt??-1e9)<R.fireSeconds&&nearest(u).d>R.far)hit++;}
  const reach=Math.max(0,...us.filter(u=>u.range>=8).map(u=>u.range)),theirs=Math.max(0,...them.filter(u=>u.range>=8).map(u=>u.range)),outranged=guns.length>mine.length||theirs>reach*1.15;
  if(outranged&&hit>=Math.max(2,us.length*R.struck)||guns.length>mine.length&&us.some(u=>guns.some(q=>Math.hypot(q.x-u.x,q.z-u.z)<GUNS[q.kind].range&&q.fired>0))){s.stormed=true;storm(g,us,them,guns);return;}
 }
 if(!s.ended&&power(us)>power(them)*R.over){s.ended=true;dismissHost(us);spread(g,us,them);return;}
 // Whoever has nothing before him goes where the fight is.
 const lost:Unit[]=[];for(const u of us){const busy=u.order==='attack'||u.order==='attackmove'&&Math.hypot(u.vx,u.vz)>.3||nearest(u).d<u.range+3;if(busy){s.idle.delete(u);continue;}const t=s.idle.get(u);if(t===undefined)s.idle.set(u,now);else if(now-t>(s.stormed||s.ended?R.idle:R.idle*5)){lost.push(u);s.idle.delete(u);}}
 if(lost.length){dismissHost(lost);spread(g,lost,them);}
}
/** Everybody at whoever is nearest to him, so that no crowd runs after one man. */
function spread(g:Game,us:readonly Unit[],them:readonly Unit[]){
 const taken=new Map<Unit,number>(),groups=new Map<Unit,Unit[]>();
 for(const u of us){let b=them[0],low=Infinity;for(const o of them){const d=Math.hypot(o.x-u.x,o.z-u.z)+(taken.get(o)??0)*4;if(d<low){low=d;b=o;}}taken.set(b,(taken.get(b)??0)+1);const l=groups.get(b);if(l)l.push(u);else groups.set(b,[u]);}
 for(const [o,l] of groups)orderAssault(g,l,{x:o.x,z:o.z});tellPace(g,us,true);
}
/** Under guns: the riders at the pieces, the foot in open order and at a run at their line. */
function storm(g:Game,us:Unit[],them:Unit[],guns:readonly {x:number;z:number}[]){
 dismissHost(us);const riders=guns.length?us.filter(u=>unitCombatRole(u)==='mounted'):[],rest=us.filter(u=>!riders.includes(u)),mid={x:them.reduce((n,u)=>n+u.x,0)/them.length,z:them.reduce((n,u)=>n+u.z,0)/them.length};
 if(riders.length){const c={x:riders.reduce((n,u)=>n+u.x,0)/riders.length,z:riders.reduce((n,u)=>n+u.z,0)/riders.length},q=[...guns].sort((a,b)=>Math.hypot(a.x-c.x,a.z-c.z)-Math.hypot(b.x-c.x,b.z-c.z))[0];orderAssault(g,riders,{x:q.x,z:q.z});}
 if(rest.length){if(rest.length>=4)assignCompanies(g,rest,mid.x,mid.z,'loose',true);orderAssault(g,rest,mid);}
 tellPace(g,us,true);
}
