/** TRAINS. A finished line of rail (ladder/rail.ts) gets a train: one steam engine out of the stores, some iron and timber for the carriages. It goes to and fro between two stations,
 *  burns coal or logs, or draws current where the people has a power station, and stands still when there is neither or when the town at the other end is an enemy's.
 *  People are its freight. Whoever walks the way of the line and would get there sooner by rail waits on the platform, rides with all he carries, and gets off at the other end:
 *  traders, builders, soldiers on the march. One rule for every people. Rides survive a save. */
import type {Game} from './sim';
import type {GameState,Unit} from './types';
import {corridorLine,routeCorridors,type Corridor} from './routeWear';
import {railLaid} from './ladder/rail';
import {registerTickHook} from './extensions';
import {eachNear} from './strike';
export type Train={id:number;line:number;team:number;/** metres along the line of the end of the train that looks to `a` */at:number;way:1|-1;v:number;/** seconds it still stands */wait:number;cars:number;age:number;run:number;fire:number;held?:'fuel'|'war'};
export type TrainState={version:1;list:Train[]};
export const TRAINS={/** shortest line worth a train */least:80,engine:14.5,car:9.2,most:4,/** station to the end of the line */inset:5,stand:11,top:[15,15,15,15,15,15,15,18,22,32,40] as readonly number[],pull:1.8,brake:2.4,seats:10,
 /** who sees the station from here goes there */call:30,/** seconds one waits at most */patience:80,/** rides must save this many seconds */saves:8,cost:{steamEngine:1,pigIron:8,wood:24},
 /** metres on one coal, on one log */coal:260,log:70,side:3.1} as const;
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
const tops=new WeakMap<Track,{rev:number;y:Float64Array}>();
export function railY(g:Game,t:Track,s:number):number{
 const N=Math.max(2,Math.ceil(t.len/3)+1);let had=tops.get(t);const rev=Math.floor(g.state.time/40);
 if(!had||had.rev!==rev){const y=new Float64Array(N);for(let i=0;i<N;i++){const p=onTrack(t,i/(N-1)*t.len),w=g.waterAt(p.x,p.z),h=g.travelHeight(p.x,p.z);y[i]=Number.isFinite(w)&&w>g.height(p.x,p.z)-.05?Math.max(h,w+.7):h;}
  const rise=.16*3;for(let i=1;i<N;i++)y[i]=Math.max(y[i],y[i-1]-rise);for(let i=N-2;i>=0;i--)y[i]=Math.max(y[i],y[i+1]-rise);const q=y.slice();for(let i=1;i<N-1;i++)y[i]=Math.max(q[i],(q[i-1]+q[i]*2+q[i+1])/4);tops.set(t,had={rev,y});}
 const f=Math.max(0,Math.min(N-1.001,s/t.len*(N-1))),i=Math.floor(f);return had.y[i]+(had.y[i+1]-had.y[i])*(f-i)+.34;
}
/* ---------- who runs one ---------- */
const hallAt=(g:Game,p:P)=>{let best,d=110;for(const b of g.state.buildings){if(b.type!=='townhall'||b.hp<=0||!g.finished(b))continue;const q=Math.hypot(b.x-p.x,b.z-p.z);if(q<d){d=q;best=b;}}return best;};
const items=(g:Game,team:number)=>((g.tribe(team).items??={}) as Record<string,number|undefined>);
const current=(g:Game,team:number)=>g.tribe(team).age>=7&&g.state.buildings.some(b=>b.team===team&&b.hp>0&&b.type==='powerStation'&&g.finished(b));
export const trainKind=(age:number):0|1|2=>age>=9?2:age>=7?1:0;
function fit(g:Game){
 const s=g.state as GameState&{trains?:TrainState};
 for(const c of routeCorridors(g)){if(!railLaid(c)||c.len<TRAINS.least||s.trains?.list.some(t=>t.line===c.id))continue;
  const team=c.surface!.rail!.team,t=g.tribe(team),it=items(g,team),C=TRAINS.cost;if(!t?.alive||(it.steamEngine||0)<C.steamEngine||(it.pigIron||0)<C.pigIron||(t.wood||0)<C.wood)continue;
  it.steamEngine=(it.steamEngine||0)-C.steamEngine;it.pigIron=(it.pigIron||0)-C.pigIron;g.spend(team,{wood:C.wood});
  const cars=Math.max(1,Math.min(TRAINS.most,Math.floor((c.len-TRAINS.engine-34)/18)));
  // the way is cleared: what stands between the rails or on the platforms is felled or broken up, and goes to the stores
  {const k=trackOf(g,c),st=stationsOf(g,c,cars);let logs=0,rock=0;for(const n of [...g.state.trees,...g.state.stones]){if(!(n.amount>0))continue;let hit=[st.a,st.b].some(e=>{const dx=n.x-e.x,dz=n.z-e.z;return Math.abs(dx*Math.sin(e.yaw)+dz*Math.cos(e.yaw))<10&&Math.abs(dx*Math.cos(e.yaw)-dz*Math.sin(e.yaw))<4.4;});for(let i=0;!hit&&i<k.x.length;i++)hit=(k.x[i]-n.x)**2+(k.z[i]-n.z)**2<8.4;if(hit){if(n.kind==='tree')logs+=n.amount;else rock+=n.amount;n.amount=0;}}if(logs||rock){t.wood+=logs;t.stone+=rock;g.state.walkDirty=true;}}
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
const goal=(u:Unit):P|null=>['move','return','trade','attackmove','build'].includes(u.order)||u.order==='hold'&&u.tradeNeedsId!==undefined||u.order==='gather'&&!!u.node?{x:u.tx,z:u.tz}:null;
/** Free to take the train: on a peaceful walk, and with nothing that has to go beside him on the road. */
const mayRide=(g:Game,u:Unit,t:Train)=>u.hp>0&&!u.ride&&!u.boat&&!u.prisoner&&!u.emergency&&!u.wallStand&&u.gunId===undefined&&u.haulage!=='canoe'&&!u.husbandryWork&&u.type!=='tank'&&(u.team===t.team||u.team!==3&&!g.isFoe(u.team,t.team)&&u.tradeNeedsId!==undefined)&&(notNow.get(u)??0)<=g.state.time;
const riders=(g:Game,id:number)=>g.state.units.filter(u=>u.ride?.train===id&&u.hp>0);
/** Seconds sooner at his goal by rail from this end; negative when walking is as good. */
/** `go`: seconds until it leaves here; `round`: until it leaves here again. Gives also how long he will have to wait. */
function gain(u:Unit,here:P,there:P,ride:number,go:number,round:number){const to=goal(u);if(!to)return null;const w=Math.max(1.2,u.speed*.85),d=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z),walk=d(u,here)/w,leaves=walk<=go+4?Math.max(go,walk):go+round;return{saves:d(u,to)/w-(leaves+ride+d(there,to)/w),leaves};}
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
export const seatAt=(n:number,cars:number)=>{const c=coachesOf(cars),car=n%c,row=Math.floor(n/c);return{back:car*TRAINS.car+1.9+Math.floor(row/2)*1.3,across:row%2?.5:-.5};};
function seat(g:Game,u:Unit,t:Train,c:Corridor){const q=seatAt(u.ride!.seat,t.cars),k=trackOf(g,c),p=onTrack(k,t.at+q.back);u.x=p.x+Math.cos(p.yaw)*q.across;u.z=p.z-Math.sin(p.yaw)*q.across;u.y=railY(g,k,t.at+q.back)+1.1;u.vx=u.vz=0;u.facing=t.way>0?p.yaw:p.yaw+Math.PI;u.stuckT=0;}
function alight(g:Game,u:Unit,p:(P&{yaw:number;side:1|-1})|null){
 const n=u.ride?.seat??0;delete u.ride;const k=(n%8-3.5)*1.5,at=p?{x:p.x+Math.sin(p.yaw)*k+Math.cos(p.yaw)*p.side*1.2,z:p.z+Math.cos(p.yaw)*k-Math.sin(p.yaw)*p.side*1.2}:u,s=g.nearestWalk(u,at.x,at.z)??at;
 u.x=s.x;u.z=s.z;u.y=g.travelHeight(s.x,s.z);u.workReason='';notNow.set(u,g.state.time+25);g.invalidateRoute(u);
}
/* ---------- the run ---------- */
const patient=new WeakMap<Train,number>();
/** Nobody is run over: who stands on the rails jumps aside. */
function clear(g:Game,t:Train,c:Corridor){
 const nose=t.way>0?t.at+trainLength(t):t.at,p=onTrack(trackOf(g,c),nose+t.way*4),nx=Math.cos(p.yaw),nz=-Math.sin(p.yaw);
 const push=(u:{x:number;z:number})=>{const dx=u.x-p.x,dz=u.z-p.z,off=dx*nx+dz*nz,on=dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw);if(Math.abs(on)>6||Math.abs(off)>2)return null;const k=(off>=0?1:-1)*2.3-off;return{x:u.x+nx*k,z:u.z+nz*k};};
 eachNear(g,p.x,p.z,7,u=>{if(u.ride||u.type==='tank')return;const q=push(u);if(q&&g.canStep(u,q.x,q.z)){u.x=q.x;u.z=q.z;u.y=g.travelHeight(q.x,q.z);}});
 for(const list of [g.state.wildlife,g.state.livestock??[]])for(const a of list)if(a.hp>0&&Math.abs(a.x-p.x)<7&&Math.abs(a.z-p.z)<7){const q=push(a);if(q&&g.walkable(q.x,q.z)){a.x=q.x;a.z=q.z;}}
}
function run(g:Game,t:Train,c:Corridor,dt:number){
 const track=trackOf(g,c),L=trainLength(t),lo=TRAINS.inset,hi=Math.max(lo,track.len-TRAINS.inset-L),goalAt=t.way>0?hi:lo;
 if(t.wait>0){t.wait=Math.max(0,t.wait-dt);if(t.wait>0)return;
  // the guard holds the door for whoever is running up
  if(!t.held&&(patient.get(t)??0)<8){const st=stationsOf(g,c,t.cars),e=t.way>0?st.a:st.b;let late=false;eachNear(g,e.x,e.z,20,u=>{if(waiting.get(u)?.train===t.id)late=true;});if(late){patient.set(t,(patient.get(t)??0)+1);t.wait=1;return;}}patient.delete(t);
  const there=hallAt(g,onTrack(track,t.way>0?track.len:0)),here=hallAt(g,onTrack(track,t.way>0?0:track.len));
  if([there,here].some(h=>h&&h.team!==t.team&&g.isFoe(t.team,h.team))){t.held='war';t.wait=8;return;}
  if(!stoke(g,t)){t.held='fuel';t.wait=8;return;}delete t.held;t.age=Math.max(t.age,g.tribe(t.team).age);return;}
 const top=TRAINS.top[Math.min(10,t.age)],left=Math.abs(goalAt-t.at);
 t.v=left<=t.v*t.v/(2*TRAINS.brake)?Math.max(.5,t.v-TRAINS.brake*dt):Math.min(top,t.v+TRAINS.pull*dt);if(t.fire<=0&&!stoke(g,t))t.v=Math.max(1.2,Math.min(t.v,2)); // the last of the fire still brings it home
 const step=Math.min(left,t.v*dt);t.at+=t.way*step;t.run+=step;t.fire-=step;
 if(left-step<.05){t.at=goalAt;t.v=0;const st=stationsOf(g,c,t.cars),e=t.way>0?st.b:st.a;for(const u of riders(g,t.id))alight(g,u,e);t.way=t.way>0?-1:1;t.wait=TRAINS.stand;return;}
 if(t.v>2)clear(g,t,c);
}
const slow=new WeakMap<Game,number>();
registerTickHook('trains',(g,dt)=>{
 if(g.state.ladderE!==1||!(dt>0))return;const s=(g.state as {trains?:TrainState}).trains,now=g.state.time,sec=Math.floor(now),every=slow.get(g)!==sec;
 if(every){slow.set(g,sec);if(sec%10===0)fit(g);}
 if(!s)return;
 for(const t of [...s.list]){const c=lineOf(g,t);if(!c||!railLaid(c)||!g.tribe(t.team)?.alive){for(const u of riders(g,t.id))alight(g,u,null);s.list.splice(s.list.indexOf(t),1);continue;}run(g,t,c,dt);if(every&&!t.held)call(g,t,c);}
});
/** Keeps well-formed trains on lines that are there, and lets nobody ride a train that is not. Never throws. */
export function sanitizeTrains(s:GameState){
 const o=s as GameState&{trains?:unknown},r=o.trains as TrainState|undefined,ids=new Set<number>(),lines=new Set(((s as {routeWear?:{corridors?:{id:number;surface?:{rail?:unknown}}[]}}).routeWear?.corridors??[]).filter(c=>c?.surface?.rail).map(c=>c.id)),num=(n:unknown)=>typeof n==='number'&&Number.isFinite(n);
 if(r!==undefined){if(!r||typeof r!=='object'||r.version!==1||!Array.isArray(r.list))delete o.trains;else r.list=r.list.filter(t=>{const ok=!!t&&Number.isSafeInteger(t.id)&&!ids.has(t.id)&&lines.has(t.line)&&Number.isSafeInteger(t.team)&&!!s.tribes[t.team]&&num(t.at)&&(t.way===1||t.way===-1)&&num(t.v)&&num(t.wait)&&Number.isInteger(t.cars)&&t.cars>0&&t.cars<=TRAINS.most&&num(t.age)&&num(t.run)&&num(t.fire);if(ok){ids.add(t.id);lines.delete(t.line);}return ok;});}
 if(Array.isArray(s.units))for(const u of s.units)if(u?.ride!==undefined&&(!u.ride||!ids.has(u.ride.train)||!Number.isInteger(u.ride.seat)||u.ride.seat<0))delete u.ride;
}
