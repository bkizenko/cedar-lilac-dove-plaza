import {companiesOf,opposite} from './lineOfBattle';
import type {Game} from './sim';
import type {Unit} from './types';
import {eachNear,moments} from './strike';
import {isLeaving} from './battleState';
import {formationOf,unitCombatRole} from './combatDoctrine';
import {fighter,nerveOf,strength} from './battle';
import {craftOf,type HostArms} from './battleCraft';

/** How a leader fights a battle, for every people that leads itself: let the bows work while they win, pin the front, send a wing round,
 * keep some back and send them where it hurts, go all in, gather again. He knows only what stands in sight. What each single fighter does
 * about the enemy before him stays with the ordinary rules (battle.ts, ranks.ts). */
export const COMMAND_RULES={sight:62,/** fewer than this just fight */least:8,/** share of foot sent round with the riders, and how many foot a host needs for it */wingShare:.22,wingFoot:24,wingOdds:.85,wingOut:15,wingSeconds:22,
 /** the front waits this far off for the wing, beyond a bowshot */pin:19,/** the longest shooting match, by boldness: careful to bold */shoot:[26,16,7],better:1.15,
 /** some stand back, this far behind */reserveShare:.14,reserveFoot:36,reserveBack:12,reserveSeconds:8,shaken:.78,/** the front is closed with at this distance */close:9,
 /** a beaten host gathers and comes again while this much of it stands */again:.4,/** and only when plainly beaten: an even fight goes on */lost:.6,/** a leader gives a fight up only when it has looked lost this long */sureSeconds:10,/** a handful simply goes at them from here */goMeters:34} as const;
const R=COMMAND_RULES;
const armsOf=(l:readonly Unit[]):HostArms=>{const a={foot:0,bows:0,riders:0,guns:0};for(const u of l){const r=unitCombatRole(u);if(r==='mounted')a.riders++;else if(r==='gun'||r==='artillery')a.guns++;else if(u.range>=8)a.bows++;else a.foot++;}return a;};
type Point={x:number;z:number};
type Task={kind:'round'|'back'|'wait';x:number;z:number};
type Plan={host:string;phase:'close'|'shoot'|'all';since:number;wing:Set<number>;reserve:Set<number>;side:1|-1;goal:Point|null;wingAt:number;met:number;started:number;at:number;/** has looked at their whole host and decided whom to keep back */sorted?:boolean};
const plans=new WeakMap<Game,Map<string,Plan>>(),tasks=new WeakMap<Unit,Task&{at:number}>();
const mean=(l:readonly Point[]):Point=>{let x=0,z=0;for(const p of l){x+=p.x;z+=p.z;}return{x:x/(l.length||1),z:z/(l.length||1)};};
const power=(l:readonly Unit[])=>l.reduce((n,u)=>n+strength(u),0);
/** What the leader of this host is about, for the panels and the tests. */
export const planOf=(g:Game,host:string)=>plans.get(g)?.get(host);
export const taskOf=(u:Unit)=>tasks.get(u);

/** One look at the field, every judgement. `bold` runs from 0 (careful) to 1. */
export function commandHost(g:Game,host:string,here:readonly Unit[],odds:number,bold:number){
 const all=plans.get(g)??new Map<string,Plan>();plans.set(g,all);const now=g.state.time;
 for(const [k,p] of all)if(now-p.at>30||p.at>now)all.delete(k);
 const us=mean(here),foes:Unit[]=[];eachNear(g,us.x,us.z,R.sight,o=>{if(o.team!==here[0].team&&fighter(o)&&!isLeaving(o)&&g.isFoe(here[0].team,o.team))foes.push(o);});
 if(here.length<R.least||!foes.length){all.delete(host);for(const u of here)tasks.delete(u);if(foes.length){const m=mean(foes);if(Math.hypot(m.x-us.x,m.z-us.z)<R.goMeters)for(const u of here)goAt(g,u,m);}return;}
 const them=mean(foes),d=Math.hypot(them.x-us.x,them.z-us.z)||1,fx=(them.x-us.x)/d,fz=(them.z-us.z)/d,across=(p:Point)=>(p.x-them.x)*fz-(p.z-them.z)*fx;
 let near=Infinity;const some=foes.length>60?foes.filter((_,i)=>i%2===0):foes;for(const u of here)for(const f of some)near=Math.min(near,Math.hypot(u.x-f.x,u.z-f.z));
 // What a leader of this age has learned, for these arms against those in sight; boldness is already in it.
 const C=craftOf(g.tribe(here[0].team)?.age??0,armsOf(here),armsOf(foes),bold);
 const far=(u:Unit)=>u.range>=8,rider=(u:Unit)=>unitCombatRole(u)==='mounted',foot=here.filter(u=>!far(u)&&!rider(u)),bows=here.filter(far),riders=here.filter(rider);
 let p=all.get(host);
 if(!p){p={host,phase:'close',since:now,wing:new Set(),reserve:new Set(),side:1,goal:null,wingAt:now,met:Infinity,started:now,at:now};all.set(host,p);if(near>10)divide();}
 p.at=now;if(near<4&&p.met===Infinity)p.met=now;
 if(!p.sorted&&near<42){p.sorted=true;if(near>10)keepBack();}

 let aims:Map<Unit,Point>|undefined;
 // The front: shoot while it pays, pin until the wing is round, then go in together.
 const wing=here.filter(u=>p!.wing.has(u.id)),front=foot.filter(u=>!p!.wing.has(u.id)&&!p!.reserve.has(u.id)),reach=Math.max(12,...bows.map(u=>u.range));
 const struck=here.some(u=>{const m=moments.get(u);return !!m&&!p!.wing.has(u.id)&&now-m.hurtAt<2&&near<C.close;}),round=wing.length>0&&p.goal!==null&&now-p.wingAt<R.wingSeconds;
 const pin=Math.max(C.pin,...foes.filter(far).map(f=>f.range+3)),ourBows=power(bows),theirBows=power(foes.filter(far)),wins=bows.length>=4&&ourBows>theirBows*C.better,patience=C.shoot;
 if(p.phase!=='all'){
  const next=near<=C.close||struck?'all':wins&&near<reach+6&&now-p.started<patience+20?'shoot':'close';
  if(next==='shoot'&&p.phase==='shoot'&&now-p.since>patience&&!round)p.phase='all';
  else if(next!==p.phase){p.phase=next;p.since=now;}
  if(p.phase==='close'&&!round&&near<pin)p.phase='all';
 }
 // Told to attack, everyone picks the best foe in sight and stays at it: the same order the player gives.
 if(p.phase==='all')for(const u of [...front,...bows])goAt(g,u,facing(u));
 for(const u of front){
  if(p.phase==='shoot'&&near<reach+1.5||p.phase==='close'&&round&&near<pin)set(u,'wait',u.x,u.z);else tasks.delete(u);
 }
 for(const u of bows)if(p.phase==='close'&&round&&near<pin&&near>u.range+1)set(u,'wait',u.x,u.z);else tasks.delete(u);

 // The wing: out past the end of their line, then in on whoever is weakest there, the shooters before all.
 if(wing.length){
  if(round&&p.goal){
   // Their line moves while the wing marches: the way round is worked out afresh.
   const goal=way(p.side);if(goal)p.goal=goal;
   const c=mean(wing),there=Math.hypot(c.x-p.goal.x,c.z-p.goal.z)<8;
   // Once the front is in it nobody walks on round the edge: a blow from the side now is worth more than one from behind later.
   if(there||p.phase==='all'&&now-p.since>2.5)p.wingAt=-1e9;
   else wing.forEach((u,i)=>set(u,'round',p!.goal!.x+fz*((i%6)-2.5)*1.7*p!.side,p!.goal!.z-fx*((i%6)-2.5)*1.7*p!.side));
  }
  if(p.wingAt<0||!round){
   if(p.goal){p.goal=null;const prey=foes.filter(far),at=mean(wing);
    for(const u of wing){tasks.delete(u);const mark=(prey.length?prey:foes).slice().sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z))[0];
     if(mark&&Math.hypot(mark.x-at.x,mark.z-at.z)<45){u.target=mark;u.order='attack';g.invalidateRoute(u);}}
    for(const u of wing)p.wing.delete(u.id);
    if(p.phase!=='all'){p.phase='all';p.since=now;}
   }
  }
 }
 // The reserve: behind the middle until the line shakes, the day is nearly won, or it has waited long enough.
 const kept=here.filter(u=>p!.reserve.has(u.id));
 if(kept.length){
  const nerve=front.reduce((n,u)=>n+nerveOf(u),0)/(front.length||1),line=front.length?mean(front):us;
  if(now-p.met>R.reserveSeconds||p.met<Infinity&&(nerve<R.shaken||odds>1.6)||kept.some(u=>foes.some(f=>Math.hypot(f.x-u.x,f.z-u.z)<7))){for(const u of kept){tasks.delete(u);send(u);}p.reserve.clear();}
  else kept.forEach((u,i)=>set(u,'back',line.x-fx*R.reserveBack+fz*(i-(kept.length-1)/2)*1.8,line.z-fz*R.reserveBack-fx*(i-(kept.length-1)/2)*1.8));
 }
 function set(u:Unit,kind:Task['kind'],x:number,z:number){const old=tasks.get(u);tasks.set(u,kind==='wait'&&old?.kind==='wait'?{...old,at:now}:{kind,x,z,at:now});}
 function send(u:Unit){goAt(g,u,facing(u));}
 /** Each company goes for whoever stands opposite. */
 function facing(u:Unit){if(!aims){aims=new Map();const bodies=companiesOf(g,here);opposite(g,bodies,them).forEach((at,i)=>{for(const o of bodies[i])aims!.set(o,at);});}return aims.get(u)??them;}
 function way(side:1|-1):Point|null{
  const wide=foes.map(f=>across(f)*side).sort((a,b)=>b-a)[Math.floor(foes.length*.06)]??0;
  for(const out of [C.wingOut,C.wingOut-5,C.wingOut+7]){const x=them.x+fz*side*(wide+out)+fx*3,z=them.z-fx*side*(wide+out)+fz*3;
   if(g.walkable(x,z)&&g.workBoard.connected(g,here[0].x,here[0].z,x,z))return{x,z};}
  return null;
 }
 /** Only once the whole of them is in sight, or half an army looks like an easy prey. */
 function keepBack(){
  const plan=p!;
  if(foot.length>=C.reserveFoot&&C.reserveShare>0){const depth=(u:Unit)=>(u.x-us.x)*fx+(u.z-us.z)*fz;
   const free=companies().filter(l=>!l.some(u=>plan.wing.has(u.id)));if(free.length>1){const last=free.sort((a,b)=>mean(a.map(u=>({x:depth(u),z:0}))).x-mean(b.map(u=>({x:depth(u),z:0}))).x)[0];if(last.length<=foot.length*.45)for(const u of last)plan.reserve.add(u.id);}}
 }
 /** The foot by company; those in none count as one more. */
 function companies(){const m=new Map<number,Unit[]>();for(const u of foot){const k=formationOf(g,u)?.id??-1,l=m.get(k);if(l)l.push(u);else m.set(k,[u]);}return [...m.values()];}
 function divide(){
  // A company is never torn apart: only a host of several sends one round.
  const plan=p!,parts=companies(),enough=parts.length>1&&foot.length>=C.wingFoot&&odds>=R.wingOdds&&C.wingShare>.05;
  if(riders.length>=3||enough){
   // Round the side that is open; when both are, the one the riders are nearer to already.
   const lean=mean(riders.length?riders:foot),first=across(lean)>=0?1:-1 as const,pick=([first,-first] as (1|-1)[]).find(s=>way(s));
   if(pick){plan.side=pick;plan.goal=way(pick);plan.wingAt=now;for(const u of riders)plan.wing.add(u.id);
    if(enough){const by=foot.slice().sort((a,b)=>(across(b)-across(a))*pick);const one=parts.filter(l=>l.includes(by[0])&&l.length<=foot.length*.55)[0];for(const u of one??[])plan.wing.add(u.id);}}
  }
 }
}
function goAt(g:Game,u:Unit,at:Point){if(u.assault||u.order==='attack'||u.order!=='attackmove'&&u.order!=='idle')return;u.assault={x:at.x,z:at.z};u.order='attackmove';u.tx=at.x;u.tz=at.z;u.attackDestination={x:at.x,z:at.z};g.invalidateRoute(u);}
/** Does this one do now what the leader told them, instead of going at the nearest enemy? */
export function commandedAI(g:Game,u:Unit,dt:number):boolean{
 const t=tasks.get(u);if(!t)return false;
 if(g.state.time-t.at>4||t.at>g.state.time||u.order!=='attack'&&u.order!=='attackmove'&&u.order!=='idle'){tasks.delete(u);return false;}
 const m=moments.get(u);
 // Whoever is struck, or has an enemy at arm's length, fights.
 let close=m&&g.state.time-m.hurtAt<1.5&&t.kind!=='round'||false;if(!close)eachNear(g,u.x,u.z,t.kind==='round'?4.5:6.5,o=>{close||=o.team!==u.team&&fighter(o)&&!isLeaving(o)&&g.isFoe(u.team,o.team);});
 if(close)return false;
 u.target=null;
 if(t.kind==='wait'||Math.hypot(t.x-u.x,t.z-u.z)<1.6){u.workReason=t.kind==='back'?'Kept back until needed':t.kind==='round'?'Ready on the flank':'Holding the front';
  let nx=0,nz=0,q=30;eachNear(g,u.x,u.z,q,(o,d)=>{if(d<q&&o.team!==u.team&&fighter(o)&&g.isFoe(u.team,o.team)){q=d;nx=o.x;nz=o.z;}});if(q<30)u.facing=Math.atan2(nx-u.x,nz-u.z);return true;}
 u.workReason=t.kind==='round'?'Going round their flank':'Kept back until needed';
 const x=u.tx,z=u.tz,o=u.order;u.tx=t.x;u.tz=t.z;u.order='move';g.steer(u,dt,t.kind==='round'?1.25:1);u.tx=x;u.tz=z;u.order=o;return true;
}
