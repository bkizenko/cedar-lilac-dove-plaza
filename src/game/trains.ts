/** TRAINS. A finished line of rail (ladder/rail.ts) gets a train: one steam engine out of the stores, some iron and timber for the carriages. It goes to and fro between two stations,
 *  burns coal or logs, or draws current where the people has a power station, and stands still when there is neither or when the town at the other end is an enemy's.
 *  People are its freight. Whoever walks the way of the line and would get there sooner by rail waits on the platform, rides with all he carries, and gets off at the other end:
 *  traders, builders, soldiers on the march. One rule for every people. Rides survive a save. */
import type {Game} from './sim';
import type {GameState,Unit} from './types';
import {corridorLine,routeCorridors,type Corridor} from './routeWear';
import {payRailMetal,railLaid,railMetal} from './ladder/rail';
import {bedAt,cuttings,gradeOf,inBore} from './railGrade';
import {gapOf,mend,RAIL_WAR} from './railWar';
import {registerTickHook} from './extensions';
import {eachNear} from './strike';
export type Train={id:number;line:number;team:number;/** metres along the line of the end of the train that looks to `a` */at:number;way:1|-1;v:number;/** seconds it still stands */wait:number;cars:number;age:number;run:number;fire:number;held?:'fuel'|'war'|'rail'};
export type TrainState={version:1;list:Train[]};
export const TRAINS={/** shortest line worth a train */least:80,engine:14.5,car:9.2,most:4,/** station to the end of the line */inset:5,stand:11,top:[15,15,15,15,15,15,15,18,22,32,40] as readonly number[],pull:1.8,brake:2.4,seats:10,
 /** who sees the station from here goes there */call:30,/** seconds one waits at most */patience:80,/** rides must save this many seconds */saves:8,cost:{steamEngine:1,pigIron:8,wood:24},
 /** metres on one coal, on one log */coal:260,log:70,side:3.1,/** no tree nearer to the middle of the line */branches:6.2,/** seconds between two looks along the line */tidy:60} as const;
type P={x:number;z:number};
export const trainsOf=(g:Pick<Game,'state'>):readonly Train[]=>(g.state as {trains?:TrainState}).trains?.list??[];
export const trainLength=(t:Pick<Train,'cars'>)=>TRAINS.engine+t.cars*TRAINS.car;
/* ---------- the line ---------- */
export type Track={x:Float64Array;z:Float64Array;s:Float64Array;len:number};
const tracks=new WeakMap<Corridor,{key:string;t:Track}>();
export function trackOf(g:Pick<Game,'state'>,c:Corridor):Track{
 const key=c.pts.length+':'+c.len+':'+c.pts[0]+':'+c.pts[c.pts.length-1],had=tracks.get(c);if(had?.key===key)return had.t;
 let p=corridorLine(c,g.state.seed,2,false);for(let k=0;k<6;k++){const q=p.slice();for(let i=2;i<p.length-2;i+=2){q[i]=(p[i-2]+2*p[i]+p[i+2])/4;q[i+1]=(p[i-1]+2*p[i+1]+p[i+3])/4;}p=q;} // rails do not turn corners as a footpath does
 const n=p.length/2,x=new Float64Array(n),z=new Float64Array(n),s=new Float64Array(n);for(let i=0;i<n;i++){x[i]=p[i*2];z[i]=p[i*2+1];if(i)s[i]=s[i-1]+Math.hypot(x[i]-x[i-1],z[i]-z[i-1]);}
 const t={x,z,s,len:s[n-1]||0};tracks.set(c,{key,t});return t;
}
/** Where one is `s` metres along; yaw looks from `a` to `b`. */
export function onTrack(t:Track,s:number):{x:number;z:number;yaw:number}{
 let lo=0,hi=t.s.length-1;const v=Math.max(0,Math.min(t.len,s));while(hi-lo>1){const m=(lo+hi)>>1;if(t.s[m]<=v)lo=m;else hi=m;}
 const d=t.s[hi]-t.s[lo]||1,k=(v-t.s[lo])/d,dx=t.x[hi]-t.x[lo],dz=t.z[hi]-t.z[lo];return{x:t.x[lo]+dx*k,z:t.z[lo]+dz*k,yaw:Math.atan2(dx,dz)};
}
export const lineOf=(g:Pick<Game,'state'>,t:Train)=>routeCorridors(g as Game).find(c=>c.id===t.line);
/** The middle of the platform at either end, and which side of the rails it lies on: the side with more room. */
export function stationsOf(g:Game,c:Corridor,cars:number):{a:P&{s:number;yaw:number;side:1|-1};b:P&{s:number;yaw:number;side:1|-1}}{
 const t=trackOf(g,c),L=TRAINS.engine+cars*TRAINS.car,at=(s:number)=>{const p=onTrack(t,s),near=(side:number)=>{const x=p.x+Math.cos(p.yaw)*side*6,z=p.z-Math.sin(p.yaw)*side*6;let n=g.walkable(x,z)?0:3;for(const b of g.state.buildings)if(b.hp>0&&Math.abs(b.x-x)<b.w/2+5&&Math.abs(b.z-z)<b.d/2+5)n+=2;if(g.waterAt(x,z)>g.height(x,z))n+=4;return n;},side:1|-1=near(1)<=near(-1)?1:-1;
  return{x:p.x+Math.cos(p.yaw)*side*TRAINS.side,z:p.z-Math.sin(p.yaw)*side*TRAINS.side,s,yaw:p.yaw,side};};
 const mid=(L-TRAINS.engine)/2;return{a:at(TRAINS.inset+mid),b:at(t.len-TRAINS.inset-L+mid)};
}
/** Height of the rails: on the ground, and over water on a trestle. The rise is spread over the way there, so no train climbs a step. */
export const railY=(g:Game,t:Track,s:number):number=>bedAt(gradeOf(g,t),s)+.34;
/** The hills in the way are opened, once for each line; whoever stands there goes down with the ground. */
const opened=new WeakMap<Corridor,object>();
export function openHills(g:Game){
 for(const c of routeCorridors(g)){if(!railLaid(c)||opened.get(c)===g.world)continue;opened.set(c,g.world);const l=g.state.levels??[];if(l.some(q=>q.rail===c.id)||l.length>500)continue;
  const t=trackOf(g,c),cut=cuttings(t,gradeOf(g,t),c.id,()=>g.id());if(!cut.length)continue;g.state.levels=[...l,...cut];
  const near=(o:{x:number;z:number})=>cut.some(q=>Math.abs(q.x-o.x)<12&&Math.abs(q.z-o.z)<12);for(const list of [g.state.trees,g.state.stones,g.state.forage,g.state.copper,g.state.iron,g.state.lodes??[]])for(const o of list)if(near(o))o.y=g.height(o.x,o.z);for(const u of g.state.units)if(!u.ride&&!u.boat&&near(u))u.y=g.travelHeight(u.x,u.z);g.state.walkDirty=true;g.workBoard.reset();}
}
/* ---------- who runs one ---------- */
const hallAt=(g:Game,p:P)=>{let best,d=110;for(const b of g.state.buildings){if(b.type!=='townhall'||b.hp<=0||!g.finished(b))continue;const q=Math.hypot(b.x-p.x,b.z-p.z);if(q<d){d=q;best=b;}}return best;};
const items=(g:Game,team:number)=>((g.tribe(team).items??={}) as Record<string,number|undefined>);
const current=(g:Game,team:number)=>g.tribe(team).age>=7&&g.state.buildings.some(b=>b.team===team&&b.hp>0&&b.type==='powerStation'&&g.finished(b));
export const trainKind=(age:number):0|1|2=>age>=9?2:age>=7?1:0;
/** The way is kept clear: what stands between the rails or on the platforms, and trees whose branches would brush the carriages, are felled or broken up and go to the stores. Young trees come back, so it is looked at again. */
function tidy(g:Game,c:Corridor,cars:number,team:number){
 const k=trackOf(g,c),st=stationsOf(g,c,cars),t=g.tribe(team);let logs=0,rock=0,x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(let i=0;i<k.x.length;i++){x0=Math.min(x0,k.x[i]);x1=Math.max(x1,k.x[i]);z0=Math.min(z0,k.z[i]);z1=Math.max(z1,k.z[i]);}
 for(const list of [g.state.trees,g.state.stones])for(const n of list){if(!(n.amount>0)||n.x<x0-14||n.x>x1+14||n.z<z0-14||n.z>z1+14)continue;const reach=n.kind==='tree'?TRAINS.branches**2:8.4;
  let hit=[st.a,st.b].some(e=>{const dx=n.x-e.x,dz=n.z-e.z;return Math.abs(dx*Math.sin(e.yaw)+dz*Math.cos(e.yaw))<10&&Math.abs(dx*Math.cos(e.yaw)-dz*Math.sin(e.yaw))<4.4;});for(let i=0;!hit&&i<k.x.length;i++)hit=(k.x[i]-n.x)**2+(k.z[i]-n.z)**2<reach;
  if(hit){if(n.kind==='tree')logs+=n.amount;else rock+=n.amount;n.amount=0;}}
 if(logs||rock){t.wood+=logs;t.stone+=rock;g.state.walkDirty=true;}
}
function fit(g:Game){
 const s=g.state as GameState&{trains?:TrainState};
 for(const c of routeCorridors(g)){if(!railLaid(c)||c.len<TRAINS.least||s.trains?.list.some(t=>t.line===c.id))continue;
  const team=c.surface!.rail!.team,t=g.tribe(team),it=items(g,team),C=TRAINS.cost;if(!t?.alive||(it.steamEngine||0)<C.steamEngine||railMetal(g,team)<C.pigIron||(t.wood||0)<C.wood)continue;
  it.steamEngine=(it.steamEngine||0)-C.steamEngine;payRailMetal(g,team,C.pigIron);g.spend(team,{wood:C.wood});
  const cars=Math.max(1,Math.min(TRAINS.most,Math.floor((c.len-TRAINS.engine-34)/18)));
  tidy(g,c,cars,team);
  (s.trains??={version:1,list:[]}).list.push({id:g.id(),line:c.id,team,at:TRAINS.inset,way:1,v:0,wait:TRAINS.stand,cars,age:t.age,run:0,fire:0});
  if(team===0)g.banner('The train stands at the platform. Whoever goes that way rides along',6);}
}
/** Pays for the next stretch, or says why the train stays where it is. */
function stoke(g:Game,t:Train):boolean{
 if(t.fire>0)return true;if(current(g,t.team)){t.fire=TRAINS.log;return true;}
 const it=items(g,t.team),tr=g.tribe(t.team);if((it.coal||0)>=1){it.coal=(it.coal||0)-1;t.fire=TRAINS.coal;return true;}
 if((tr.wood||0)>=30){g.spend(t.team,{wood:1});t.fire=TRAINS.log;return true;}return false;
}
/* ---------- people ---------- */
const waiting=new WeakMap<Unit,{train:number;end:0|1;until:number;slot:number}>(),notNow=new WeakMap<Unit,number>();
export const goal=(u:Unit):P|null=>['move','return','trade','attackmove','build'].includes(u.order)||u.order==='hold'&&u.tradeNeedsId!==undefined||u.order==='gather'&&!!u.node?{x:u.tx,z:u.tz}:null;
/** Free to take the train: on a peaceful walk, and with nothing that has to go beside him on the road. */
export const awaitsTrain=(u:Unit)=>waiting.has(u);
export const mayRide=(g:Game,u:Unit,t:{team:number})=>u.hp>0&&!u.ride&&!u.boat&&!u.prisoner&&!u.emergency&&!u.wallStand&&u.gunId===undefined&&u.haulage!=='canoe'&&!u.husbandryWork&&u.type!=='tank'&&(u.team===t.team||u.team!==3&&!g.isFoe(u.team,t.team)&&u.tradeNeedsId!==undefined)&&(notNow.get(u)??0)<=g.state.time;
const riders=(g:Game,id:number)=>g.state.units.filter(u=>u.ride?.train===id&&u.hp>0);
/** Seconds sooner at his goal by rail from this end; negative when walking is as good. */
/** `go`: seconds until it leaves here; `round`: until it leaves here again. Gives also how long he will have to wait. */
export function gain(u:Unit,here:P,there:P,ride:number,go:number,round:number){const to=goal(u);if(!to)return null;const w=Math.max(1.2,u.speed*.85),d=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z),walk=d(u,here)/w,leaves=walk<=go+4?Math.max(go,walk):go+round;return{saves:d(u,to)/w-(leaves+ride+d(there,to)/w),leaves};}
function call(g:Game,t:Train,c:Corridor){
 const st=stationsOf(g,c,t.cars),top=TRAINS.top[Math.min(10,t.age)],L=trainLength(t),track=trackOf(g,c),aboard=riders(g,t.id).length,room=coachesOf(t.cars)*TRAINS.seats;
 let queued=0;for(const u of g.state.units)if(waiting.get(u)?.train===t.id)queued++;
 if(aboard+queued>=room)return;
 for(const end of [0,1] as const){const here=end?st.b:st.a,there=end?st.a:st.b,stop=end?track.len-TRAINS.inset-L:TRAINS.inset,other=end?TRAINS.inset:track.len-TRAINS.inset-L,ride=Math.abs(st.b.s-st.a.s)/top+top/TRAINS.pull/2+top/TRAINS.brake/2,round=2*(ride+TRAINS.stand),
   go=t.v===0&&Math.abs(t.at-stop)<1.5?t.wait:t.way===(end?1:-1)?Math.abs(stop-t.at)/top+5+TRAINS.stand:Math.abs(other-t.at)/top+5+TRAINS.stand+ride+TRAINS.stand;
  eachNear(g,here.x,here.z,TRAINS.call,u=>{if(aboard+queued>=room||waiting.has(u)||!mayRide(g,u,t))return;const q=gain(u,here,there,ride,go,round);if(!q||q.saves<TRAINS.saves||q.leaves>TRAINS.patience)return;waiting.set(u,{train:t.id,end,until:g.state.time+q.leaves+10,slot:queued++});});
 }
}
/** Takes the step of anybody on a train or on his way to one. */
export function trainAI(g:Game,u:Unit,dt:number):boolean{
 const r=u.ride;if(r){const t=trainsOf(g).find(t=>t.id===r.train),c=t&&lineOf(g,t);if(!t||!c){alight(g,u,null);return false;}seat(g,u,t,c);return true;}
 const w=waiting.get(u);if(!w)return false;
 const t=trainsOf(g).find(t=>t.id===w.train),c=t&&lineOf(g,t);if(!t||!c||g.state.time>w.until||!mayRide(g,u,t)||!goal(u)){waiting.delete(u);notNow.set(u,g.state.time+45);if(/ the train$/.test(u.workReason??''))u.workReason='';return false;}
 const s=stationsOf(g,c,t.cars),e=w.end?s.b:s.a,k=(w.slot%8-3.5)*1.5,row=.35+Math.floor(w.slot/8)*.9,p={x:e.x+Math.sin(e.yaw)*k+Math.cos(e.yaw)*e.side*row,z:e.z+Math.cos(e.yaw)*k-Math.sin(e.yaw)*e.side*row};
 const stands=t.v===0&&Math.abs(t.at-(w.end?trackOf(g,c).len-TRAINS.inset-trainLength(t):TRAINS.inset))<1.5&&!t.held;
 if(Math.hypot(u.x-p.x,u.z-p.z)>1.1){const tx=u.tx,tz=u.tz,o=u.order;u.tx=p.x;u.tz=p.z;u.order='move';g.steer(u,dt);u.tx=tx;u.tz=tz;u.order=o;u.workReason='Going to the train';if(!stands||Math.hypot(u.x-e.x,u.z-e.z)>7)return true;}
 else{u.vx=u.vz=0;u.facing=e.yaw-e.side*Math.PI/2;u.workReason='Waiting for the train';}
 if(stands&&Math.hypot(u.x-e.x,u.z-e.z)<=9){waiting.delete(u);const taken=new Set(riders(g,t.id).map(o=>o.ride!.seat));let n=0;while(taken.has(n))n++;if(n<coachesOf(t.cars)*TRAINS.seats){u.ride={train:t.id,seat:n};u.workReason='On the train';g.invalidateRoute(u);seat(g,u,t,c);}}
 return true;
}
/** Where a seat is: along the train from its end towards `a`, and across. */
/** With two carriages or more the one behind the engine is for goods. */
export const coachesOf=(cars:number)=>cars>1?cars-1:1;
export const seatAt=(n:number,cars:number)=>{const c=coachesOf(cars),car=n%c,row=Math.floor(n/c);return{back:car*TRAINS.car+2+Math.floor(row/2)*1.3,across:row%2?.62:-.62};};
/** back: metres from the end towards `a`; across: to the side; up: the floor over the rails. */
export type Aboard={back:number;across:number;up?:number};
export function spotOn(g:Game,c:Corridor,at:number,q:Aboard){const k=trackOf(g,c),p=onTrack(k,at+q.back);return{x:p.x+Math.cos(p.yaw)*q.across,z:p.z-Math.sin(p.yaw)*q.across,y:railY(g,k,at+q.back)+(q.up??1.1),yaw:p.yaw};}
/** The player walks about in the carriage; everybody else keeps his seat. */
const about=new WeakMap<Unit,Aboard>();
export const placeAboard=(u:Unit)=>u.ride?about.get(u):undefined;
function seat(g:Game,u:Unit,t:Train,c:Corridor){const room=coachesOf(t.cars)*TRAINS.seats;if(u.ride!.seat>=room&&!about.has(u)){const taken=new Set(riders(g,t.id).map(o=>o.ride!.seat));let n=0;while(taken.has(n)&&n<room-1)n++;u.ride!.seat=n;}const q=about.get(u)??seatAt(u.ride!.seat,t.cars),p=spotOn(g,c,t.at,q);u.x=p.x;u.z=p.z;u.y=p.y;u.vx=u.vz=0;u.facing=t.way>0?p.yaw:p.yaw+Math.PI;u.stuckT=0;}
function alight(g:Game,u:Unit,p:(P&{yaw:number;side:1|-1})|null,place?:number){
 const n=u.ride?.seat??0;delete u.ride;about.delete(u);const k=place??(n%8-3.5)*1.5,at=p?{x:p.x+Math.sin(p.yaw)*k+Math.cos(p.yaw)*p.side*1.2,z:p.z+Math.cos(p.yaw)*k-Math.sin(p.yaw)*p.side*1.2}:u,s=g.nearestWalk(u,at.x,at.z)??at;
 u.x=s.x;u.z=s.z;u.y=g.travelHeight(s.x,s.z);u.workReason='';notNow.set(u,g.state.time+25);g.invalidateRoute(u);
}
/* ---------- in person ---------- */
/** Who drives: power 1 steam on, 0 let her roll, -1 brake. At the end of the line the lever has to be let go once. */
type Driver={u:Unit;power:number;latch:boolean};const drivers=new WeakMap<Train,Driver>();
const driverOf=(t:Train)=>{const d=drivers.get(t);if(d&&(d.u.hp<=0||d.u.ride?.train!==t.id||!about.has(d.u))){drivers.delete(t);return undefined;}return d;};
/** The floor of the cab, and where one stands in it. */
export const cabOf=(t:Pick<Train,'cars'|'age'>):Aboard=>{const f=t.cars*TRAINS.car,k=trainKind(t.age);return k===0?{back:f+9.75-3.3,across:1.45,up:1.4}:k===1?{back:f+7.2+3.3,across:.45,up:1.15}:{back:f+7.2+2.2,across:0,up:1.1};};
const still=(t:Train)=>t.v<.6;
/** A train that stands within a step, with room, and whether one would get into the cab or a carriage. */
export function trainBeside(g:Game,u:Unit):{train:Train;cab:boolean}|null{
 if(u.ride||u.boat||u.prisoner||u.type==='tank'||u.type==='cavalry')return null;
 for(const t of trainsOf(g)){if(!still(t)||g.isFoe(u.team,t.team))continue;const c=lineOf(g,t);if(!c)continue;const near=(back:number)=>{const p=onTrack(trackOf(g,c),t.at+back);return Math.hypot(p.x-u.x,p.z-u.z);};
  if(t.team===u.team&&!driverOf(t)&&near(cabOf(t).back)<4.4)return{train:t,cab:true};
  for(let b=1;b<coachesOf(t.cars)*TRAINS.car;b+=2)if(near(b)<4.2)return{train:t,cab:false};}
 return null;
}
export function board(g:Game,u:Unit,t:Train,cab:boolean):boolean{
 const c=lineOf(g,t);if(!c||!still(t))return false;const taken=new Set(riders(g,t.id).map(o=>o.ride!.seat));let n=cab?999:0;while(taken.has(n))n++;if(!cab&&n>=coachesOf(t.cars)*TRAINS.seats)return false;
 g.interruptMission(u);u.ride={train:t.id,seat:n};u.order='hold';u.node=null;u.target=null;waiting.delete(u);g.invalidateRoute(u);
 if(cab){about.set(u,cabOf(t));drivers.set(t,{u,power:0,latch:false});}else{const q=seatAt(n,t.cars);about.set(u,{back:q.back,across:0});}seat(g,u,t,c);return true;
}
/** Whoever is taken in hand in the middle of a ride gets up from his seat. */
export function standUp(u:Unit,t:Train){if(u.ride&&!about.has(u))about.set(u,{back:seatAt(u.ride.seat,t.cars).back,across:0});}
export const rideOf=(g:Pick<Game,'state'>,u:Unit)=>u.ride?trainsOf(g).find(t=>t.id===u.ride!.train):undefined;
export const drives=(u:Unit,t:Train)=>driverOf(t)?.u===u;
export function drive(u:Unit,t:Train,power:number){const d=driverOf(t);if(!d||d.u!==u)return;if(d.latch){if(power<=0)d.latch=false;d.power=Math.min(0,power);}else d.power=power;}
/** Steps along the aisle: metres towards `b`, and to the side. */
export function walkAboard(u:Unit,t:Train,along:number,side:number){const q=about.get(u);if(!q||drives(u,t))return;const all=coachesOf(t.cars)*TRAINS.car,b=Math.max(.6,Math.min(all-.6,q.back+along)),in_=((b%TRAINS.car)+TRAINS.car)%TRAINS.car,open=in_<1.05||in_>TRAINS.car-1.05,w=open?.7:.24;if(Math.abs(q.across)>w&&!open&&Math.abs(q.across)>.3)return;q.back=b;q.across=Math.max(-w,Math.min(w,q.across+side));}
/** Down to the platform, or beside the line where she was stopped. */
export function stepDown(g:Game,u:Unit):boolean{
 const t=rideOf(g,u),c=t&&lineOf(g,t);if(!t||!c){delete u.ride;about.delete(u);return true;}if(!still(t))return false;
 const st=stationsOf(g,c,t.cars),e=[st.a,st.b].find(e=>Math.hypot(e.x-u.x,e.z-u.z)<30&&Math.abs(t.at-(e===st.a?TRAINS.inset:trackOf(g,c).len-TRAINS.inset-trainLength(t)))<2),q=about.get(u),p=onTrack(trackOf(g,c),t.at+(q?.back??0));
 if(e){const k=Math.max(-7,Math.min(7,(u.x-e.x)*Math.sin(e.yaw)+(u.z-e.z)*Math.cos(e.yaw)));alight(g,u,{...e,x:e.x+Math.sin(e.yaw)*k,z:e.z+Math.cos(e.yaw)*k},0);}
 else{u.x=p.x+Math.cos(p.yaw)*2.6;u.z=p.z-Math.sin(p.yaw)*2.6;alight(g,u,null);}
 return true;
}
/** Back above: he is a traveller like the others and gets off at the next stop. */
export function sitDown(u:Unit){about.delete(u);}
/** Metres to the end of the line she runs to. */
export const toGo=(g:Pick<Game,'state'>,t:Train)=>{const c=lineOf(g,t);return c?t.way>0?Math.max(0,trackOf(g,c).len-TRAINS.inset-trainLength(t)-t.at):Math.max(0,t.at-TRAINS.inset):0;};
/* ---------- the run ---------- */
const patient=new WeakMap<Train,number>();
/** Nobody is run over: who stands on the rails jumps aside. */
function clear(g:Game,t:Train,c:Corridor){
 const nose=t.way>0?t.at+trainLength(t):t.at;if(inBore(gradeOf(g,trackOf(g,c)),nose+t.way*4))return;/* the hill is over it */const p=onTrack(trackOf(g,c),nose+t.way*4),nx=Math.cos(p.yaw),nz=-Math.sin(p.yaw);
 const push=(u:{x:number;z:number})=>{const dx=u.x-p.x,dz=u.z-p.z,off=dx*nx+dz*nz,on=dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw);if(Math.abs(on)>6||Math.abs(off)>2)return null;const k=(off>=0?1:-1)*2.3-off;return{x:u.x+nx*k,z:u.z+nz*k};};
 eachNear(g,p.x,p.z,7,u=>{if(u.ride||u.type==='tank')return;const q=push(u);if(q&&g.canStep(u,q.x,q.z)){u.x=q.x;u.z=q.z;u.y=g.travelHeight(q.x,q.z);}});
 for(const list of [g.state.wildlife,g.state.livestock??[]])for(const a of list)if(a.hp>0&&Math.abs(a.x-p.x)<7&&Math.abs(a.z-p.z)<7){const q=push(a);if(q&&g.walkable(q.x,q.z)){a.x=q.x;a.z=q.z;}}
}
/** Where she has to stop for a rail that is gone, or null: nothing gone, or it lies behind her. */
function stopAt(t:Train,c:Corridor):number|null{
 const gap=gapOf(c);if(gap===undefined)return null;const L=trainLength(t);
 return t.way>0?t.at+L<=gap?gap-RAIL_WAR.halt-L:null:t.at>=gap?gap+RAIL_WAR.halt:null;
}
/** A rail was lifted right in front of a fast train: she leaves the line, and that is the end of her. */
function wreck(g:Game,t:Train,c:Corridor,at:number){
 const p=onTrack(trackOf(g,c),at);for(const u of riders(g,t.id)){alight(g,u,null);u.hp=Math.max(Math.min(u.hp,1),u.hp-12-t.v*1.2);}
 const s=(g.state as {trains?:TrainState}).trains;if(s)s.list.splice(s.list.indexOf(t),1);g.onSfx('collapse',{x:p.x,z:p.z});
 if(t.team===0)g.banner('The train ran off the torn line. A new engine is needed',8);
}
function run(g:Game,t:Train,c:Corridor,dt:number){
 const track=trackOf(g,c),L=trainLength(t),lo=TRAINS.inset,hi=Math.max(lo,track.len-TRAINS.inset-L),halt=stopAt(t,c),goalAt=halt??(t.way>0?hi:lo),d=driverOf(t);
 if(halt!==null){const room=(halt-t.at)*t.way,stops=t.v*t.v/(4*TRAINS.brake);
  if(stops>room+RAIL_WAR.halt){wreck(g,t,c,gapOf(c)!);return;}
  if(room<.06){ // she stands before the gap, or it opened so near that she brakes hard
   if(t.v>.6){t.v=Math.max(0,t.v-2*TRAINS.brake*dt);t.at+=t.way*t.v*dt;return;}
   t.v=0;t.held='rail';const how=mend(g,c,t.team,dt);if(how==='enemy')for(const u of riders(g,t.id))if(!about.has(u)&&(u.militia||!['worker','leader'].includes(u.type)))alight(g,u,null);if(how==='mended'){delete t.held;t.wait=2;}return;}
 }else if(t.held==='rail')delete t.held;
 if(d&&t.v<=0){if(d.power<=0){t.wait=Math.max(t.wait,.5);return;}if(!stoke(g,t)){t.held='fuel';return;}delete t.held;t.wait=0;}
 else if(t.wait>0){t.wait=Math.max(0,t.wait-dt);if(t.wait>0)return;
  // the guard holds the door for whoever is running up
  if(!t.held&&(patient.get(t)??0)<8){const st=stationsOf(g,c,t.cars),e=t.way>0?st.a:st.b;let late=false;eachNear(g,e.x,e.z,20,u=>{if(waiting.get(u)?.train===t.id)late=true;});if(late){patient.set(t,(patient.get(t)??0)+1);t.wait=1;return;}}patient.delete(t);
  const there=hallAt(g,onTrack(track,t.way>0?track.len:0)),here=hallAt(g,onTrack(track,t.way>0?0:track.len));
  if([there,here].some(h=>h&&h.team!==t.team&&g.isFoe(t.team,h.team))){t.held='war';t.wait=8;return;}
  if(!stoke(g,t)){t.held='fuel';t.wait=8;return;}delete t.held;t.age=Math.max(t.age,g.tribe(t.team).age);return;}
 const top=TRAINS.top[Math.min(10,t.age)],left=Math.abs(goalAt-t.at);
 t.v=left<=t.v*t.v/(2*TRAINS.brake)?Math.max(.5,t.v-TRAINS.brake*dt):d&&d.power<=0?Math.max(0,t.v-(d.power<0?TRAINS.brake:.3)*dt):Math.min(top,t.v+TRAINS.pull*dt);if(d&&t.v<=0){t.v=0;t.wait=.5;return;}if(t.fire<=0&&!stoke(g,t))t.v=Math.max(1.2,Math.min(t.v,2)); // the last of the fire still brings it home
 const step=Math.min(left,t.v*dt);t.at+=t.way*step;t.run+=step;t.fire-=step;
 if(left-step<.05&&halt!==null){t.at=goalAt;t.v=0;return;}
 if(left-step<.05){t.at=goalAt;t.v=0;const st=stationsOf(g,c,t.cars),e=t.way>0?st.b:st.a;for(const u of riders(g,t.id))if(!about.has(u))alight(g,u,e);if(d){d.latch=true;d.power=0;}t.way=t.way>0?-1:1;t.wait=TRAINS.stand;return;}
 if(t.v>2)clear(g,t,c);
}
const slow=new WeakMap<Game,number>();
registerTickHook('trains',(g,dt)=>{
 if(g.state.ladderE!==1||!(dt>0))return;const s=(g.state as {trains?:TrainState}).trains,now=g.state.time,sec=Math.floor(now),every=slow.get(g)!==sec;
 if(every){slow.set(g,sec);if(sec%10===0){openHills(g);fit(g);}if(sec%TRAINS.tidy===0&&s)for(const t of s.list){const c=lineOf(g,t);if(c)tidy(g,c,t.cars,t.team);}}
 if(!s)return;
 for(const t of [...s.list]){const c=lineOf(g,t);if(!c||!railLaid(c)||!g.tribe(t.team)?.alive){for(const u of riders(g,t.id))alight(g,u,null);s.list.splice(s.list.indexOf(t),1);continue;}run(g,t,c,dt);if(every&&!t.held)call(g,t,c);}
});
/** Keeps well-formed trains on lines that are there, and lets nobody ride a train that is not. Never throws. */
export function sanitizeTrains(s:GameState){
 const o=s as GameState&{trains?:unknown},r=o.trains as TrainState|undefined,ids=new Set<number>(),lines=new Set(((s as {routeWear?:{corridors?:{id:number;surface?:{rail?:unknown}}[]}}).routeWear?.corridors??[]).filter(c=>c?.surface?.rail).map(c=>c.id)),num=(n:unknown)=>typeof n==='number'&&Number.isFinite(n);
 if(r!==undefined){if(!r||typeof r!=='object'||r.version!==1||!Array.isArray(r.list))delete o.trains;else r.list=r.list.filter(t=>{const ok=!!t&&Number.isSafeInteger(t.id)&&!ids.has(t.id)&&lines.has(t.line)&&Number.isSafeInteger(t.team)&&!!s.tribes[t.team]&&num(t.at)&&(t.way===1||t.way===-1)&&num(t.v)&&num(t.wait)&&Number.isInteger(t.cars)&&t.cars>0&&t.cars<=TRAINS.most&&num(t.age)&&num(t.run)&&num(t.fire);if(ok){ids.add(t.id);lines.delete(t.line);}return ok;});}
 const planes=(s as {airways?:{planes?:{id:number}[]}}).airways?.planes;if(Array.isArray(planes))for(const p of planes)if(Number.isSafeInteger(p?.id))ids.add(p.id); // seats in a plane are the same record (liners.ts)
 if(Array.isArray(s.units))for(const u of s.units)if(u?.ride!==undefined&&(!u.ride||!ids.has(u.ride.train)||!Number.isInteger(u.ride.seat)||u.ride.seat<0))delete u.ride;
}
