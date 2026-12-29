import {companiesOf,opposite} from './lineOfBattle';
import type {Game} from './sim';
import type {Unit} from './types';
import {eachNear,moments} from './strike';
import {isLeaving} from './battleState';
import {formationOf,unitCombatRole} from './combatDoctrine';
import {fighter,nerveOf,strength} from './battle';
import {craftOf,type HostArms} from './battleCraft';
import {planFor,widestGap,type PlanName} from './battlePlans';

/** How a leader fights a battle, for every people that leads itself: let the bows work while they win, pin the front, send a wing round,
 * keep some back and send them where it hurts, go all in, gather again. He knows only what stands in sight. What each single fighter does
 * about the enemy before him stays with the ordinary rules (battle.ts, ranks.ts). */
export const COMMAND_RULES={/** seconds after the lines meet before those at the back run round the ends, at what odds, and how many of the foot */lapAfter:2.5,lapOdds:.85,lapShare:.4,sight:62,/** fewer than this just fight */least:8,/** share of foot sent round with the riders, and how many foot a host needs for it */wingShare:.22,wingFoot:24,wingOdds:.85,wingOut:15,wingSeconds:22,
 /** the front waits this far off for the wing, beyond a bowshot */pin:19,/** the longest shooting match, by boldness: careful to bold */shoot:[26,16,7],better:1.15,
 /** some stand back, this far behind */reserveShare:.14,reserveFoot:36,reserveBack:12,reserveSeconds:8,shaken:.78,/** the front is closed with at this distance */close:9,
 /** a beaten host gathers and comes again while this much of it stands */again:.4,/** and only when plainly beaten: an even fight goes on */lost:.6,/** a leader gives a fight up only when it has looked lost this long */sureSeconds:10,/** a handful simply goes at them from here */goMeters:34} as const;
const R=COMMAND_RULES;
const armsOf=(l:readonly Unit[]):HostArms=>{const a={foot:0,bows:0,riders:0,guns:0};for(const u of l){const r=unitCombatRole(u);if(r==='mounted')a.riders++;else if(r==='gun'||r==='artillery')a.guns++;else if(u.range>=8)a.bows++;else a.foot++;}return a;};
type Point={x:number;z:number};
type Task={kind:'round'|'back'|'wait'|'yield';x:number;z:number};
type Plan={host:string;phase:'close'|'shoot'|'all';since:number;wing:Set<number>;reserve:Set<number>;side:1|-1;goal:Point|null;wingAt:number;met:number;started:number;at:number;/** has looked at their whole host and decided whom to keep back */lap?:Map<number,{side:1|-1;in?:true;at:number}>;sorted?:boolean;/** what he set out to do; done once it is sprung */way:PlanName|null;first:Set<number>;stage:number;stageAt:number;from:Point|null};
const plans=new WeakMap<Game,Map<string,Plan>>(),tasks=new WeakMap<Unit,Task&{at:number}>();
const mean=(l:readonly Point[]):Point=>{let x=0,z=0;for(const p of l){x+=p.x;z+=p.z;}return{x:x/(l.length||1),z:z/(l.length||1)};};
const power=(l:readonly Unit[])=>l.reduce((n,u)=>n+strength(u),0);
/** For the bench and the tests: this host is given a plan, or (null) none. */
export const planForced=new WeakMap<Game,(host:string,team:number)=>PlanName|null|undefined>();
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
 if(!p){p={host,phase:'close',since:now,wing:new Set(),reserve:new Set(),side:1,goal:null,wingAt:now,met:Infinity,started:now,at:now,way:null,first:new Set(),stage:0,stageAt:now,from:null};all.set(host,p);if(near>10){choose();divide();}}
 p.at=now;if(near<4&&p.met===Infinity)p.met=now;
 if(!p.sorted&&near<42){p.sorted=true;if(near>10)keepBack();}

 let aims:Map<Unit,Point>|undefined;
 if(p.way&&p.phase!=='all'&&carryOut())return;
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

 // Those behind who reach nobody do not queue: they run round the ends of their line, both ends, and fall on them from the side and behind.
 if(p.phase==='all'&&p.met<Infinity&&now-p.met>R.lapAfter&&odds>=R.lapOdds&&foes.length>=6){
  const lap=p.lap??=new Map<number,{side:1|-1;in?:true;at:number}>(),wide=(s:1|-1)=>foes.map(f=>across(f)*s).sort((a,b)=>b-a)[Math.floor(foes.length*.06)]??0,out={1:wide(1),[-1]:wide(-1)} as Record<1|-1,number>;
  const reachOne=(u:Unit)=>foes.some(f=>Math.hypot(f.x-u.x,f.z-u.z)<u.range+1.4);
  if(lap.size<front.length*R.lapShare)for(const u of front){if(lap.has(u.id)||lap.size>=front.length*R.lapShare||nerveOf(u)<.55||reachOne(u)||Math.min(...some.map(f=>Math.hypot(f.x-u.x,f.z-u.z)))>20)continue;const a=across(u),s:1|-1=a>=0?1:-1;if(!way(s))continue;lap.set(u.id,{side:s,at:now});}
  let k=0;for(const u of front){const l=lap.get(u.id);if(!l||l.in)continue;k++;const deep=2+k%4*1.6,x=them.x+fz*l.side*(out[l.side]+4+k%3*1.5)+fx*deep,z=them.z-fx*l.side*(out[l.side]+4+k%3*1.5)+fz*deep;
   if(reachOne(u)||now-l.at>14||Math.hypot(u.x-x,u.z-z)<4){l.in=true;tasks.delete(u);const m=foes.filter(f=>!isLeaving(f)).sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z))[0];if(m){u.target=m;u.order='attack';g.invalidateRoute(u);}}
   else set(u,'round',x,z);}
 }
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
 function choose(){
  const plan=p!,team=here[0].team,arms=armsOf(here),forced=planForced.get(g)?.(host,team),parts=companies().sort((a,b)=>power(b)-power(a));
  plan.way=forced!==undefined?forced:planFor({age:g.tribe(team)?.age??0,mine:arms,theirs:armsOf(foes),bodies:parts.length,odds,bold,luck:((here[0].id*37+(g.state.seed|0))%97+97)%97/97});
  if(plan.way==='strongWing'){for(const u of parts[0])plan.first.add(u.id);const c=across(mean(parts[0]));plan.side=c>=0?1:-1;}
  else if(plan.way==='bait'){const weak=parts[parts.length-1];for(const u of weak)plan.first.add(u.id);plan.side=across(mean(weak))>=0?1:-1;}
 }
 /** The bodies are moved as the plan has it. False once it is sprung or spoiled: from then on everyone fights as usual. */
 function carryOut():boolean{
  const plan=p!,first=here.filter(u=>plan.first.has(u.id)),rest=here.filter(u=>!plan.first.has(u.id)),spring=()=>{plan.way=null;plan.phase='all';plan.since=now;for(const u of here){tasks.delete(u);plan.reserve.delete(u.id);}for(const u of here)if(!plan.wing.has(u.id))send(u);return false;};
  if(now-plan.started>75)return spring();const hit=(l:readonly Unit[])=>l.filter(u=>{const m=moments.get(u);return !!m&&now-m.hurtAt<2.5;}).length;
  const edgeOf=(side:number)=>foes.map(f=>across(f)*side).sort((a,b)=>b-a)[Math.floor(foes.length*.1)]??0;
  if(plan.way==='strongWing'){
   // The strong body goes for the end of their line; the others follow a stone's throw behind it, slantwise, until it has bitten.
   if(!first.length)return spring();const c=mean(first),e=edgeOf(plan.side)*plan.side*.7,mark={x:them.x+fz*e,z:them.z-fx*e};for(const u of first){tasks.delete(u);goAt(g,u,mark);}
   const gap=Math.min(...first.map(u=>Math.min(...some.map(f=>Math.hypot(u.x-f.x,u.z-f.z)))));if(gap<3.5&&!plan.stage){plan.stage=1;plan.stageAt=now;}
   if(plan.stage&&now-plan.stageAt>1.2||hit(rest)>rest.length*.06)return spring();
   const lead=(c.x-us.x)*fx+(c.z-us.z)*fz;for(const u of rest){const a=across(u),depth=(u.x-us.x)*fx+(u.z-us.z)*fz,behind=lead-(4+Math.min(5,Math.abs(a-across(c))*.15));const step=behind-depth;if(far(u)&&near<u.range+1){tasks.delete(u);continue;}if(step>1.5)set(u,'back',u.x+fx*step,u.z+fz*step);else set(u,'wait',u.x,u.z);}
   return true;
  }
  if(plan.way==='bait'){
   // The weak body goes forward and holds; the rest stand off until their line has turned to it.
   if(!first.length)return spring();const c=mean(first);for(const u of first){const step=(near>16?1:0)*6;if(step)set(u,'back',u.x+fx*step,u.z+fz*step);else set(u,'wait',u.x,u.z);}
   const drawn=foes.filter(f=>Math.hypot(f.x-c.x,f.z-c.z)<16).length/foes.length;if(drawn>.4||hit(rest)>rest.length*.12||hit(first)&&now-plan.stageAt>14)return spring();if(!hit(first))plan.stageAt=now;
   for(const u of rest)if(near>30)set(u,'back',u.x+fx*4,u.z+fz*4);else set(u,'wait',u.x,u.z);return true;
  }
  if(plan.way==='givingMiddle'){
   // The horse, and a body of foot if there is one to spare, go round; the middle meets them and steps back, a pace at a time.
   const round=here.filter(u=>plan.wing.has(u.id)),mid=here.filter(u=>!plan.wing.has(u.id));if(!round.length||!plan.goal)return spring();const goal=way(plan.side);if(goal)plan.goal=goal;const c=mean(round);
   if(Math.hypot(c.x-plan.goal.x,c.z-plan.goal.z)<9||now-plan.wingAt>R.wingSeconds+8){for(const u of round)tasks.delete(u);const prey=foes.filter(far);for(const u of round){const m=(prey.length?prey:foes).slice().sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z))[0];if(m){u.target=m;u.order='attack';g.invalidateRoute(u);}}plan.wing.clear();return spring();}
   round.forEach((u,i)=>set(u,'round',plan.goal!.x+fz*((i%6)-2.5)*1.7*plan.side,plan.goal!.z-fx*((i%6)-2.5)*1.7*plan.side));
   plan.from??=mean(mid);const gone=(plan.from.x-mean(mid).x)*fx+(plan.from.z-mean(mid).z)*fz;
   for(const u of mid)if(far(u)&&near<u.range+1)tasks.delete(u);else if(near<7&&gone<15)set(u,'yield',u.x-fx*5,u.z-fz*5);else if(near<24)gone>=15?tasks.delete(u):set(u,'wait',u.x,u.z);else tasks.delete(u);
   return true;
  }
  if(plan.way==='falseFlight'){
   // At them, away, and round upon whoever ran after.
   if(!riders.length)return spring();const foot=here.filter(u=>!rider(u)),c=mean(riders),rd=Math.min(...riders.map(u=>Math.min(...some.map(f=>Math.hypot(u.x-f.x,u.z-f.z)))));for(const u of foot)set(u,'wait',u.x,u.z);
   if(plan.stage===0){plan.from??=c;for(const u of riders){tasks.delete(u);goAt(g,u,them);}if(rd<11||rd<18&&riders.filter(far).length*2>riders.length){plan.stage=1;plan.stageAt=now;}return true;}
   const near2=foes.filter(f=>Math.hypot(f.x-c.x,f.z-c.z)<22).length;
    if(plan.stage===1){plan.stage=2;plan.stageAt=now;}
   const back=plan.from!,home=Math.hypot(c.x-back.x,c.z-back.z);if(home<8||now-plan.stageAt>9){const wide=foes.map(f=>across(f)).sort((a,b)=>a-b),deep=foes.map(f=>(f.x-them.x)*fx+(f.z-them.z)*fz).sort((a,b)=>a-b),q=(l:number[],k:number)=>l[Math.floor((l.length-1)*k)],strung=q(deep,.9)-q(deep,.1)>10||near2<foes.length*.6||q(wide,.9)-q(wide,.1)>30;if(strung||now-plan.stageAt>12)return spring();}
   for(const u of riders)set(u,'yield',back.x+(u.x-c.x)*.6,back.z+(u.z-c.z)*.6);return true;
  }
  // Through the gap: the horse rides along their front and draws them wide; where the line opens it goes in, after the shooters and whoever leads.
  const horse=here.filter(rider);if(!horse.length)return spring();const line=foes.filter(f=>!rider(f)),hole=near<34?widestGap(line.map(across)):null,c=mean(horse);
  if(hole&&now-plan.started>5||now-plan.started>18){if(hole){const e=hole.at,mark={x:them.x+fz*e+fx*6,z:them.z-fx*e+fz*6};const prey=foes.filter(f=>far(f)&&!rider(f));for(const u of horse){tasks.delete(u);plan.wing.delete(u.id);const m=prey.filter(f=>Math.hypot(f.x-mark.x,f.z-mark.z)<30).sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z))[0];if(m){u.target=m;u.order='attack';g.invalidateRoute(u);}else goAt(g,u,mark);}}plan.wing.clear();return spring();}
  const out=(edgeOf(plan.side)+10)*plan.side,to={x:them.x+fz*out-fx*20,z:them.z-fx*out-fz*20};if(g.walkable(to.x,to.z))horse.forEach((u,i)=>set(u,'round',to.x+(u.x-c.x)*.5,to.z+(u.z-c.z)*.5));
  for(const u of here)if(!rider(u)){if(near<C.pin&&!(far(u)&&near<u.range+1))set(u,'wait',u.x,u.z);else tasks.delete(u);}
  return near>C.close||spring();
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
 if(t.kind==='yield'){if(Math.hypot(t.x-u.x,t.z-u.z)<1.2)return false;u.target=null;const x=u.tx,z=u.tz,o=u.order;u.tx=t.x;u.tz=t.z;u.order='move';g.steer(u,dt,unitCombatRole(u)==='mounted'?1.25:.8);u.tx=x;u.tz=z;u.order=o;u.workReason='Giving ground, as planned';if(unitCombatRole(u)!=='mounted'){let nx=0,nz=0,q=20;eachNear(g,u.x,u.z,q,(e,d)=>{if(d<q&&e.team!==u.team&&fighter(e)&&g.isFoe(u.team,e.team)){q=d;nx=e.x;nz=e.z;}});if(q<20)u.facing=Math.atan2(nx-u.x,nz-u.z);}return true;}
 // Whoever is struck, or has an enemy at arm's length, fights.
 let close=m&&g.state.time-m.hurtAt<1.5&&t.kind!=='round'||false;if(!close)eachNear(g,u.x,u.z,t.kind==='round'?4.5:6.5,o=>{close||=o.team!==u.team&&fighter(o)&&!isLeaving(o)&&g.isFoe(u.team,o.team);});
 if(close)return false;
 u.target=null;
 if(t.kind==='wait'||Math.hypot(t.x-u.x,t.z-u.z)<1.6){u.workReason=t.kind==='back'?'Kept back until needed':t.kind==='round'?'Ready on the flank':'Holding the front';
  let nx=0,nz=0,q=30;eachNear(g,u.x,u.z,q,(o,d)=>{if(d<q&&o.team!==u.team&&fighter(o)&&g.isFoe(u.team,o.team)){q=d;nx=o.x;nz=o.z;}});if(q<30)u.facing=Math.atan2(nx-u.x,nz-u.z);return true;}
 u.workReason=t.kind==='round'?'Going round their flank':'Kept back until needed';
 const x=u.tx,z=u.tz,o=u.order;u.tx=t.x;u.tz=t.z;u.order='move';g.steer(u,dt,t.kind==='round'?1.25:1);u.tx=x;u.tz=z;u.order=o;return true;
}
