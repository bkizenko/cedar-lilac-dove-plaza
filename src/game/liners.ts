/** AIRPORTS AND AIRLINERS. An airport lays its own runway on level ground beside it. Two airports that may land at each other's (two of one people, or two peoples at peace) make a line.
 *  The passenger plane is a train without rails: whoever is on his way there and would be sooner by air walks over to it, takes a seat with all he carries, and gets out at the other end.
 *  The cargo plane carries goods between two peoples: what the one gives lies in its hold, is handed over there, and what the other gives comes home in it. If it is lost, so are they.
 *  Both are paid for out of the stores and burn motor fuel, or draw current in the last age. One rule for every people. Planes and those in them survive a save. */
import type {Game} from './sim';
import type {Building,GameState,Unit} from './types';
import type {LevelGround} from './excavation';
import type {CarriedFoodLots} from './tradeFood';
import {registerStateSanitizer,registerTickHook} from './extensions';
import {eachNear} from './strike';
import {awaitsTrain,goal,mayRide} from './trains';
import {FLY,STRIP,lieAt,pace,ofStrip,onStrip,stripY,tripOf,type Lie,type P,type Strip,type Trip} from './airways';
import {addStock,removeStock,tradeStock,TRADE_GOODS,type GoodKind} from './tradeNeeds';
import {bargains,forgetSheet,type Bargain} from './commerce/worth';
import {dealKept} from './commerce/ties';
import {knownSettlementSite} from './barter';
import {registerCardNote} from './eras/hooks';
import {registerChoices} from './eras/choices';
import {governsItself} from './warLead';
import {FOOD_NAMES} from './pantry';
import {ITEM_NAMES} from './production';
export type Freight={kind:GoodKind;amount:number;dish?:Bargain['give']['dish'];foodLots?:CarriedFoodLots};
export type Plane={id:number;team:number;goods?:true;age:number;/** its own airport, and where it is or came from last */home:number;at:number;slot:number;
 /** in the air or on its way there: since when, to which airport and stand, by which strips */fly?:{since:number;to:number;slot:number;a:Strip;b:Strip};/** the next place, as soon as those who wait are in */bound?:number;/** stands until */wait:number;fire:number;held?:'fuel'|'busy';
 /** a cargo plane: what lies in the hold, and the bargain it flies for */hold?:Freight[];deal?:{to:number;give:Freight;get:Freight;worth:number};runs:number};
export type Airways={v:1;strips:Strip[];planes:Plane[];/** peoples whose cargo planes trade by themselves: the player says so on the card */open?:number[]};
export const LINERS={/** nearer than this one walks */least:220,cost:{engineSet:2,steel:6,cloth:2},wood:20,seats:12,/** metres on one measure of motor fuel */fuel:240,stand:12,/** walkers so near an airport are asked */call:85,patience:110,saves:12,/** the cabin's floor over the wheels */floor:1.5,/** a walker's way over land is longer than the straight line */detour:1.25,
 /** seconds the plane waits once somebody is in */gather:22,/** loads in the hold */room:9,/** seconds between two looks for a bargain */look:20,/** metres that may be cut away or filled up at most, and how far off other buildings must stand */level:6.5,clear:7,links:5} as const;
export const airwaysOf=(g:Pick<Game,'state'>)=>(g.state as {airways?:Airways}).airways;
const own=(g:Game)=>((g.state as {airways?:Airways}).airways??={v:1,strips:[],planes:[]});
export const planesOf=(g:Pick<Game,'state'>):readonly Plane[]=>airwaysOf(g)?.planes??[];
export const stripOf=(g:Pick<Game,'state'>,id:number)=>airwaysOf(g)?.strips.find(s=>s.id===id&&s.made&&!s.gone);
const port=(g:Game,id:number)=>{const b=g.state.buildings.find(b=>b.id===id);return b&&b.type==='airport'&&b.hp>0&&g.finished(b)?b:undefined;};
const items=(g:Game,team:number)=>((g.tribe(team).items??={}) as Record<string,number|undefined>);
const current=(g:Game,team:number)=>g.tribe(team).age>=10&&g.state.buildings.some(b=>b.team===team&&b.hp>0&&(b.type==='powerStation'||b.type==='solarField')&&g.finished(b));
/* ---------- the ground ---------- */
const APRON=[-STRIP.edge,STRIP.front] as const;
/** Dry and empty ground for a runway in front of a house at this place, no rougher than can be made level by cutting here and filling there; the best of the ways it could lie, or null. */
export function siteStrip(g:Game,x:number,z:number,ignore=-1):Strip|null{
 const old=(airwaysOf(g)?.strips??[]).find(s=>s.gone&&s.hx!==undefined&&Math.hypot(s.hx-x,s.hz!-z)<5);if(old)return{...old,id:ignore};
 let best:Strip|null=null,low=Infinity;const near=g.state.buildings.filter(b=>b.hp>0&&b.id!==ignore&&Math.abs(b.x-x)<90&&Math.abs(b.z-z)<90),others=(airwaysOf(g)?.strips??[]).filter(s=>s.id!==ignore&&Math.hypot(s.x-x,s.z-z)<140),half=g.world.size/2-STRIP.half-STRIP.ramp;
 // nor over the fire a people came to first
 const fires=g.state.tribes.filter(t=>t.alive&&t.id!==3).map(t=>g.campOf(t.id)).filter(c=>!!c&&Math.hypot(c.x-x,c.z-z)<90).map(c=>({x:c.x,z:c.z}));
 // the house looks to +z: the runway lies before it, along x or a little aslant
 for(const tilt of [0,.14,-.14,.28,-.28,.42,-.42])for(const slide of [0,14,-14]){
  const yaw=Math.PI/2+tilt,s:Strip={id:ignore,x:0,z:0,yaw,side:1,y:0,ka:0,kn:0,hx:x,hz:z};if(-Math.sin(yaw)*s.side>0)s.side=-1;
  const o=onStrip(s,slide,STRIP.house);s.x=x-o.x;s.z=z-o.z;if(Math.abs(s.x)>half||Math.abs(s.z)>half)continue;
  const box=(b:{x:number;z:number;w:number;d:number})=>{const q=ofStrip(s,b),r=Math.max(b.w,b.d)/2+LINERS.clear;return Math.abs(q.a)<STRIP.half+r&&q.n>APRON[0]-r&&q.n<STRIP.back+r||Math.abs(q.a)<62+r-LINERS.clear&&Math.abs(q.n)<9+r-LINERS.clear;};
  if(near.some(box)||fires.some(c=>box({...c,w:8,d:8}))||others.some(o=>[-34,-17,0,17,34].some(a=>[-4,8,20,30].some(n=>{const q=ofStrip(s,onStrip(o,a,n));return Math.abs(q.a)<STRIP.half+11&&q.n>APRON[0]-11&&q.n<STRIP.back+11;}))))continue;
  let n=0,sh=0,sn=0,sea=-Infinity,wet=false;const pts:[number,number,number][]=[],rim:[number,number,number][]=[];
  for(let a=-STRIP.half-8;a<=STRIP.half+8&&!wet;a+=6)for(let q=APRON[0]-6;q<=STRIP.back+6;q+=6){const p=onStrip(s,a,q),h=g.height(p.x,p.z),w=g.waterAt(p.x,p.z);if(w>h-.1){wet=true;break;}if(Number.isFinite(w))sea=Math.max(sea,w);if(Math.abs(a)>STRIP.half+2||q<APRON[0]-1||q>STRIP.back+1){rim.push([a,q,h]);continue;}pts.push([a,q,h]);n++;sh+=h;sn+=q;}
  if(wet)continue;const mh=sh/n,mn=sn/n;let sa=0,aa=0,nn=0,kn=0;for(const [a,q,h] of pts){sa+=a*(h-mh);aa+=a*a;nn+=(q-mn)**2;kn+=(q-mn)*(h-mh);}
  s.ka=Math.max(-.045,Math.min(.045,sa/aa));s.kn=Math.max(-.03,Math.min(.03,kn/nn));s.y=mh-s.kn*mn;let up=0,dn=0;for(const [a,q,h] of pts){const e=h-stripY(s,a,q);up=Math.max(up,e);dn=Math.min(dn,e);}
  // half cut, half fill, and well above the water beside it
  s.y+=(up+dn)/2;const work=(up-dn)/2;if(work>LINERS.level||s.y-1.8<sea+.4||rim.some(([a,q,h])=>Math.abs(h-stripY(s,a,q))>LINERS.level+2.5))continue; // no dam across a valley, no wall under a cliff
  // nobody's walls are left standing over a bank that was cut away under them
  if(near.some(b=>{const q=ofStrip(s,b),r=Math.max(b.w,b.d)/2,da=Math.max(0,Math.abs(q.a)-STRIP.half-r),dn=Math.max(0,q.n>STRIP.back?q.n-STRIP.back-r:APRON[0]-q.n-r),d=Math.hypot(da,dn);if(d>=STRIP.ramp)return false;const e=stripY(s,Math.max(-STRIP.half,Math.min(STRIP.half,q.a)),Math.max(APRON[0],Math.min(STRIP.back,q.n)));return Math.abs(g.height(b.x,b.z)-e)*(1-d/STRIP.ramp)>1.1;}))continue;
  let trees=0;for(const list of [g.state.trees,g.state.stones])for(const t of list)if(t.amount>0&&Math.abs(t.x-s.x)<50&&Math.abs(t.z-s.z)<50){const q=ofStrip(s,t);if(Math.abs(q.a)<STRIP.half+5&&q.n>APRON[0]-5&&q.n<STRIP.back)trees++;}
  const cost=Math.abs(tilt)*2+Math.abs(slide)*.03+work*3+trees*.08;if(cost<low){low=cost;best=s;}
 }
 return best;
}
const asked=new WeakMap<object,Map<string,string|null>>();
/** Why no airport can stand here, or null. */
export function airportIssue(g:Game,x:number,z:number,team:number):string|null{
 let m=asked.get(g.state.buildings);const k=`${team}:${x}:${z}:${g.state.buildings.length}`;if(!m||m.size>400)asked.set(g.state.buildings,m=new Map());let v=m.get(k);if(v===undefined){const s=siteStrip(g,x,z);v=!s?'The runway in front needs empty, fairly level ground':team===0&&[-STRIP.half,0,STRIP.half].some(a=>{const p=onStrip(s,a,0);return !g.exploredAt(p.x,p.z);})?'Explore the ground for the runway first':null;m.set(k,v);}return v;
}
/** Nothing is built on a runway. */
export function onRunway(g:Pick<Game,'state'>,x:number,z:number,w:number,d:number,ignore?:number):boolean{
 const r=Math.max(w,d)/2;for(const s of airwaysOf(g)?.strips??[]){if(s.id===ignore||s.gone||Math.abs(s.x-x)>60||Math.abs(s.z-z)>60)continue;const q=ofStrip(s,{x,z});if(Math.abs(q.a)<STRIP.half+1+r&&q.n>APRON[0]-1-r&&q.n<APRON[1]-1+r)return true;}return false;
}
/** Ground of an airport, or the way in and out over it: nothing grows there. */
export function keptBare(g:Pick<Game,'state'>,x:number,z:number,/** also what is tall */tall=false):boolean{
 for(const s of airwaysOf(g)?.strips??[]){if(!s.made||Math.abs(s.x-x)>90||Math.abs(s.z-z)>90)continue;const q=ofStrip(s,{x,z}),a=Math.abs(q.a);if(a<STRIP.half+(tall?7:.6)&&q.n>APRON[0]-(tall?5:.6)&&q.n<STRIP.back+(tall?2:0)||tall&&!s.gone&&Math.abs(q.n)<9.5&&a<78)return true;}return false;
}
/** Trees and rocks on the runway, under the wings and in the way of a plane that climbs or sinks go to the stores. */
function clearGround(g:Game,s:Strip,team:number){
 const t=g.tribe(team);let any=false;for(const list of [g.state.trees,g.state.stones,g.state.forage])for(const n of list){if(!(n.amount>0)||Math.abs(n.x-s.x)>84||Math.abs(n.z-s.z)>84)continue;const q=ofStrip(s,n),lane=n.kind==='tree'&&Math.abs(q.n)<9.5&&Math.abs(q.a)<78;if(!lane&&(Math.abs(q.a)>STRIP.half+7||q.n<APRON[0]-5||q.n>STRIP.back))continue;if(n.kind==='tree')t.wood+=n.amount;else if(n.kind==='stone')t.stone+=n.amount;n.amount=0;n.regenT=1200;any=true;}
 if(any)g.state.walkDirty=true;
}
/** The land is cut and filled, for good; whatever stands or lies there goes up or down with it. */
function dig(g:Game,s:Strip,b:Building){
 (g.state.levels??=[]).push({id:g.id(),x:s.x,z:s.z,yaw:s.yaw,side:s.side,a0:-STRIP.half,a1:STRIP.half,n0:APRON[0],n1:STRIP.back,y:s.y,ka:s.ka,kn:s.kn,ramp:STRIP.ramp});s.made=true;b.y=g.height(b.x,b.z);
 const R=62;for(const u of g.state.units)if(!u.ride&&!u.boat&&Math.abs(u.x-s.x)<R&&Math.abs(u.z-s.z)<R)u.y=g.travelHeight(u.x,u.z);
 for(const list of [g.state.trees,g.state.forage,g.state.stones,g.state.copper,g.state.iron,g.state.lodes??[]])for(const o of list)if(Math.abs(o.x-s.x)<R&&Math.abs(o.z-s.z)<R)o.y=g.height(o.x,o.z);g.state.walkDirty=true;g.workBoard.reset();
}
function lay(g:Game){
 const f=airwaysOf(g);for(const b of g.state.buildings){if(b.type!=='airport'||b.hp<=0)continue;let s=f?.strips.find(s=>s.id===b.id&&!s.gone);
  if(!s){const q=siteStrip(g,b.x,b.z,b.id);if(!q)continue;const a=own(g);s={...q,id:b.id};delete s.gone;a.strips=a.strips.filter(o=>!(o.gone&&o.hx===q.hx&&o.hz===q.hz));a.strips.push(s);}
  if(!s.made&&g.finished(b)){clearGround(g,s,b.team);dig(g,s,b);}}
 if(!f)return;const used=new Set(f.planes.flatMap(p=>p.fly?[p.at,p.fly.to]:[]));for(const s of f.strips)if(!s.gone&&!used.has(s.id)&&!g.state.buildings.some(b=>b.id===s.id&&b.hp>0&&b.type==='airport')){if(s.made)s.gone=true;else f.strips=f.strips.filter(o=>o!==s);}
}
/* ---------- the lines ---------- */
const peace=(g:Game,a:number,b:number)=>a===b||a!==3&&b!==3&&!!g.tribe(a)?.alive&&!!g.tribe(b)?.alive&&!g.isFoe(a,b);
/** Airports a plane from here may fly to, nearest first. */
export function linksOf(g:Game,b:Building):Building[]{
 const s=stripOf(g,b.id);if(!s)return[];return g.state.buildings.filter(o=>o.id!==b.id&&o.type==='airport'&&o.hp>0&&g.finished(o)&&!!stripOf(g,o.id)&&peace(g,b.team,o.team)&&Math.hypot(o.x-b.x,o.z-b.z)>=LINERS.least&&(o.team===b.team||!!knownSettlementSite(g,o.team,b.team))).sort((p,q)=>Math.hypot(p.x-b.x,p.z-b.z)-Math.hypot(q.x-b.x,q.z-b.z)).slice(0,LINERS.links);
}
/** How many more planes a people wants, for the workshop that makes their engines. */
export function planesWanted(g:Game,team:number):number{let n=0;for(const b of g.state.buildings)if(b.team===team&&port(g,b.id)){const mine=planesOf(g).filter(p=>p.home===b.id),to=linksOf(g,b);if(to.length&&!mine.some(p=>!p.goods))n++;if(to.some(o=>o.team!==team)&&!mine.some(p=>p.goods))n++;}return n;}
/** Whether an airport would be of use at all: somebody far enough off, at peace, who could have one. */
export const worthAnAirport=(g:Game,team:number)=>{const h=g.campOf(team);return g.state.tribes.some(t=>t.id!==team&&t.id!==3&&t.alive&&t.age>=7&&peace(g,team,t.id)&&(s=>!!s&&Math.hypot(s.x-h.x,s.z-h.z)>=LINERS.least)(knownSettlementSite(g,t.id,team)))||g.state.buildings.some(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b)&&Math.hypot(b.x-h.x,b.z-h.z)>=LINERS.least);};
/** Whether a plane from here would have somewhere to go: the airport of a people at peace, laid out or finished, or else its town, or a town of our own, far enough off. Two peoples that put their airports side by side on the plain between them fly nowhere. */
export function reaches(g:Game,team:number,x:number,z:number):boolean{
 const far=(p:{x:number;z:number},more=0)=>Math.hypot(p.x-x,p.z-z)>=LINERS.least+more;let any=false;
 for(const t of g.state.tribes){if(t.id===team||t.id===3||!t.alive||t.age<7||!peace(g,team,t.id))continue;const ports=g.state.buildings.filter(b=>b.team===t.id&&b.type==='airport'&&b.hp>0);if(ports.length){if(ports.some(b=>far(b)))any=true;continue;}const s=knownSettlementSite(g,t.id,team);if(s&&far(s,30))any=true;}
 return any||g.state.buildings.some(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&far(b,30));
}
/** Whether these trade by plane without being asked each time. */
export const flysFreely=(g:Game,team:number)=>team!==0||governsItself(g.state,0)||!!airwaysOf(g)?.open?.includes(0);
function buy(g:Game){
 for(const b of g.state.buildings){if(!port(g,b.id)||!stripOf(g,b.id)||!g.tribe(b.team)?.alive)continue;const mine=planesOf(g).filter(p=>p.home===b.id),to=linksOf(g,b);if(!to.length)continue;
  const goods=mine.some(p=>!p.goods)&&!mine.some(p=>p.goods)&&to.some(o=>o.team!==b.team);if(mine.some(p=>!p.goods)&&!goods)continue;const it=items(g,b.team),C=LINERS.cost,t=g.tribe(b.team);if((it.engineSet||0)<C.engineSet||(it.steel||0)<C.steel||(it.cloth||0)<C.cloth||t.wood<LINERS.wood)continue;
  for(const [k,n] of Object.entries(C))it[k]=(it[k]||0)-n;g.spend(b.team,{wood:LINERS.wood});own(g).planes.push({id:g.id(),team:b.team,...(goods?{goods:true as const}:{}),age:t.age,home:b.id,at:b.id,slot:goods?2:0,wait:g.state.time+LINERS.stand,fire:0,runs:0});
  if(b.team===0)g.banner(goods?'A cargo plane stands ready. Choose what it carries on the airport':'The plane is ready. Whoever goes that way flies along',6);return;}
}
function stoke(g:Game,p:Plane,metres:number):boolean{if(current(g,p.team))return true;const it=items(g,p.team),n=Math.max(0,Math.ceil((metres-p.fire)/LINERS.fuel));if((it.motorFuel||0)<n)return false;it.motorFuel=(it.motorFuel||0)-n;p.fire+=n*LINERS.fuel-metres;return true;}
/* ---------- one trip ---------- */
const trips=new WeakMap<object,Map<string,Trip>>();
export function tripOfPlane(g:Game,p:Plane):Trip|null{
 const f=p.fly;if(!f)return null;let m=trips.get(g.world);if(!m)trips.set(g.world,m=new Map());const key=`${p.id}:${f.since}:${f.to}:${p.slot}:${p.age}`,had=m.get(key);if(had)return had;if(m.size>40)m.clear();
 const t=tripOf(f.a,p.slot,f.b,f.slot,p.age,(x,z)=>{const h=g.height(x,z),w=g.waterAt(x,z);return Number.isFinite(w)?Math.max(h,w):h;},g.world.size/2);m.set(key,t);return t;
}
/** Where a plane is and how it lies at this moment. */
export function planeAt(g:Game,p:Plane,now=g.state.time):Lie|null{
 const t=tripOfPlane(g,p);const lean=p.age<8?.115:0;if(t&&p.fly){const s=now-p.fly.since,l=lieAt(t,s);if(lean&&(s<t.lift||s>t.down))l.pitch+=lean*Math.max(0,Math.min(1,(17-l.v)/8));return l;}const s=stripOf(g,p.at);if(!s)return null;const a=STRIP.slots[p.slot],q=onStrip(s,a,STRIP.stand);return{...q,y:stripY(s,a,STRIP.stand),yaw:s.yaw,/* the old ones sit back on a tail wheel */pitch:lean,bank:0,v:0};
}
/** The runways are used one at a time: when this trip needs them, against all that are under way. */
function free(g:Game,p:Plane,t:Trip,to:number):boolean{
 const now=g.state.time,mine=[[p.at,0,t.clearHere],[to,t.down-6,t.clearThere+3]] as const;
 for(const o of planesOf(g)){if(o===p)continue;const f=o.fly,q=f&&tripOfPlane(g,o);if(!f||!q)continue;const u=f.since-now;for(const [id,a,b] of [[o.at,u,u+q.clearHere],[f.to,u+q.down-6,u+q.clearThere+3]] as const)for(const [me,c,d] of mine)if(me===id&&a<d&&c<b)return false;}return true;
}
function leave(g:Game,p:Plane,to:number):boolean{
 const a=stripOf(g,p.at),b=stripOf(g,to);if(!a||!b)return false;const goal=to===p.home?p.goods?2:0:1;if(goal===1&&planesOf(g).some(o=>o!==p&&(o.fly?o.fly.to===to&&o.fly.slot===1:o.at===to&&o.slot===1))){p.held='busy';return false;}
 p.fly={since:g.state.time,to,slot:goal,a:{...a},b:{...b}};const t=tripOfPlane(g,p)!;if(!free(g,p,t,to)){delete p.fly;p.held='busy';return false;}if(!stoke(g,p,t.metres)){delete p.fly;p.held='fuel';return false;}
 delete p.held;delete p.bound;p.runs++;return true;
}
/* ---------- people ---------- */
type Ticket={plane:number;from:number;to:number;until:number;slot:number};
const tickets=new WeakMap<Unit,Ticket>(),notNow=new WeakMap<Unit,number>();
const aboard=(g:Game,id:number)=>g.state.units.filter(u=>u.ride?.train===id&&u.hp>0);
const waitingFor=(g:Game,p:Plane)=>g.state.units.filter(u=>u.hp>0&&tickets.get(u)?.plane===p.id);
/** Before the house, where one waits. */
const gate=(s:Strip,k=0):P=>onStrip(s,STRIP.slots[0]+6+(k%9)*1.25,STRIP.front-.9-Math.floor(k/9)*.95);
/** The foot of the steps: at the left of the plane, behind the wing. */
export const DOOR={x:2.5,z:-3.1} as const;
const steps=(g:Game,p:Plane):P|null=>{const l=planeAt(g,p);return l&&{x:l.x+Math.cos(l.yaw)*DOOR.x+Math.sin(l.yaw)*DOOR.z,z:l.z-Math.sin(l.yaw)*DOOR.x+Math.cos(l.yaw)*DOOR.z};};
function drop(u:Unit){tickets.delete(u);if(/ the plane$/.test(u.workReason??''))u.workReason='';}
/** Seconds sooner by air, and until he sits in it: `go` until the plane can leave from there, `ride` in the air and on the ground. */
function gain(u:Unit,here:P,there:P,ride:number,go:number){const to=goal(u);if(!to)return null;const w=Math.max(1.2,u.speed*.85),d=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z),leaves=Math.max(go,d(u,here)/w+2);return{saves:d(u,to)*LINERS.detour/w-(leaves+ride+d(there,to)/w),leaves};}
/** Sells the seats: to whoever is near one end, goes far, and would be sooner there. `back`: the plane stands abroad and flies home. */
function call(g:Game,p:Plane){
 const here=port(g,p.at);if(!here)return;let room=LINERS.seats-aboard(g,p.id).length-waitingFor(g,p).length;if(room<=0)return;const now=g.state.time,to=p.at===p.home?p.bound!==undefined?[port(g,p.bound)]:linksOf(g,here):[port(g,p.home)],v=pace(p.age).v;
 for(const o of to){if(!o)continue;const sa=stripOf(g,here.id),sb=stripOf(g,o.id);if(!sa||!sb)continue;const A=gate(sa),B=gate(sb),ride=Math.hypot(A.x-B.x,A.z-B.z)*1.35/v+27;let n=waitingFor(g,p).length;
  for(const [end,at,other] of [[here,A,B],[o,B,A]] as const){if(end===o&&(p.at!==p.home||p.bound!==undefined&&p.bound!==o.id))continue;const go=end===here?Math.max(0,p.wait-now)+4:ride+LINERS.stand+8;
   eachNear(g,at.x,at.z,LINERS.call,u=>{if(room<=0||tickets.has(u)||awaitsTrain(u)||(notNow.get(u)??0)>now||!mayRide(g,u,p)||p.bound!==undefined&&p.bound!==o.id&&p.at===p.home)return;const q=gain(u,at,other,ride,go);if(!q||q.saves<LINERS.saves||q.leaves>LINERS.patience+ride)return;
    tickets.set(u,{plane:p.id,from:end.id,to:end===here?o.id:here.id,until:now+q.leaves+45,slot:n++});room--;if(p.at===p.home)p.bound=o.id;});}
  if(p.bound!==undefined&&p.at===p.home)break;}
}
/** The player sends people by air: they walk to the plane, fly, and stand there. */
export function flyThese(g:Game,ids:readonly number[],from:number,to:number):{ok:boolean;reason:string}{
 const b=port(g,from),o=port(g,to),p=planesOf(g).find(p=>p.home===from&&!p.goods);if(!b||!o||!p)return{ok:false,reason:'There is no plane here yet'};if(p.at!==from||p.fly)return{ok:false,reason:'The plane is away'};if(p.bound!==undefined&&p.bound!==to)return{ok:false,reason:'The next flight goes elsewhere'};
 const there=gate(stripOf(g,to)!),now=g.state.time;let n=waitingFor(g,p).length,sent=0;for(const id of ids){const u=g.state.units.find(u=>u.id===id);if(!u||u.team!==p.team||n>=LINERS.seats)continue;g.interruptMission(u);u.order='move';u.node=null;u.target=null;u.tx=there.x;u.tz=there.z;g.invalidateRoute(u);if(!mayRide(g,u,p))continue;const d=Math.hypot(u.x-b.x,u.z-b.z)/Math.max(1.2,u.speed*.8);tickets.set(u,{plane:p.id,from,to,until:now+d+90,slot:n++});sent++;}
 if(!sent)return{ok:false,reason:'Nobody who was picked can fly'};p.bound=to;return{ok:true,reason:`${sent} ${sent===1?'goes':'go'} to the plane`};
}
/** Takes the step of anybody in a plane or on his way to one. */
export function flightAI(g:Game,u:Unit,dt:number):boolean{
 if(!airwaysOf(g))return false;const r=u.ride;if(r){const p=planesOf(g).find(p=>p.id===r.train);if(!p)return false;seat(g,u,p);return true;}
 const w=tickets.get(u);if(!w)return false;const p=planesOf(g).find(p=>p.id===w.plane),s=stripOf(g,w.from),now=g.state.time;
 if(!p||!s||!port(g,w.from)||now>w.until||!mayRide(g,u,p)||!goal(u)||p.fly&&p.fly.to!==w.from&&p.at===w.from){drop(u);notNow.set(u,now+60);return false;}
 const ready=!p.fly&&p.at===w.from,foot=ready?steps(g,p):null,q=foot??gate(s,w.slot),d=Math.hypot(u.x-q.x,u.z-q.z);
 if(foot&&d<1.7){const taken=new Set(aboard(g,p.id).map(o=>o.ride!.seat));let n=0;while(taken.has(n))n++;if(n>=LINERS.seats){drop(u);return false;}drop(u);u.ride={train:p.id,seat:n};u.workReason='In the plane';g.invalidateRoute(u);p.wait=Math.max(p.wait,now+3);seat(g,u,p);return true;}
 if(d>1){const tx=u.tx,tz=u.tz,o=u.order;u.tx=q.x;u.tz=q.z;u.order='move';g.steer(u,dt);u.tx=tx;u.tz=tz;u.order=o;u.workReason='Going to the plane';}
 else{u.vx=u.vz=0;u.facing=Math.atan2(s.x-u.x,s.z-u.z);u.workReason='Waiting for the plane';}
 return true;
}
/** The floor of the cabin over the wheels, and the seats: two and two halves, an aisle between. */
export const CABIN={floor:LINERS.floor,from:3.0,row:1.02,side:.56,aisle:.2,ends:[3.5,-3.4]} as const;
export type InPlane={x:number;z:number};
export const planeSeat=(n:number):InPlane=>({x:n%2?CABIN.side:-CABIN.side,z:CABIN.from-Math.floor(n/2)*CABIN.row});
/** A place in the plane, in the world. */
export function inPlane(l:Lie,x:number,y:number,z:number){
 const cb=Math.cos(l.bank),sb=Math.sin(l.bank),cp=Math.cos(l.pitch),sp=Math.sin(l.pitch),X=x*cb-y*sb,Y=x*sb+y*cb,Z=z*cp-Y*sp,H=z*sp+Y*cp,c=Math.cos(l.yaw),s=Math.sin(l.yaw);return{x:l.x+c*X+s*Z,y:l.y+H,z:l.z-s*X+c*Z};
}
const about=new WeakMap<Unit,InPlane>();
export const placeInPlane=(u:Unit)=>u.ride?about.get(u)??planeSeat(u.ride.seat):undefined;
function seat(g:Game,u:Unit,p:Plane){const l=planeAt(g,p);if(!l||!u.ride)return;const q=placeInPlane(u)!,o=inPlane(l,q.x,CABIN.floor,q.z);u.x=o.x;u.y=o.y;u.z=o.z;u.vx=u.vz=0;u.facing=l.yaw;u.stuckT=0;if(o.y-g.height(o.x,o.z)>4)u.ride.air=true;else delete u.ride.air;}
function out(g:Game,u:Unit,at:P|null,n=0){delete u.ride;about.delete(u);const p=at??u,s=g.nearestWalk(u,p.x+(n%3)*.7,p.z+Math.floor(n/3)*.7)??p;u.x=s.x;u.z=s.z;u.y=g.travelHeight(s.x,s.z);u.workReason='';notNow.set(u,g.state.time+40);g.invalidateRoute(u);const t=goal(u);if(t&&Math.hypot(t.x-u.x,t.z-u.z)<26&&u.order==='move'){u.tx=u.x;u.tz=u.z;}}
/* ---------- in person ---------- */
export const flightOf=(g:Pick<Game,'state'>,u:Unit)=>u.ride?planesOf(g).find(p=>p.id===u.ride!.train):undefined;
/** A plane at its stand whose steps are within a pace or two. */
export function planeBeside(g:Game,u:Unit):Plane|null{if(u.ride||u.boat||u.prisoner||u.type==='tank'||u.type==='cavalry')return null;for(const p of planesOf(g)){if(p.fly||p.goods||g.isFoe(u.team,p.team))continue;const q=steps(g,p);if(q&&Math.hypot(q.x-u.x,q.z-u.z)<2.6)return p;}return null;}
export function climbIn(g:Game,u:Unit,p:Plane):boolean{const taken=new Set(aboard(g,p.id).map(o=>o.ride!.seat));let n=0;while(taken.has(n))n++;if(n>=LINERS.seats||p.fly)return false;const here=port(g,p.at),to=p.at===p.home?p.bound??(here&&linksOf(g,here)[0]?.id):p.home;if(to===undefined)return false;g.interruptMission(u);u.ride={train:p.id,seat:n};u.order='hold';u.node=null;u.target=null;tickets.delete(u);g.invalidateRoute(u);about.set(u,{x:0,z:planeSeat(n).z});if(p.at===p.home)p.bound=to;p.wait=Math.max(p.wait,g.state.time+5);seat(g,u,p);return true;}
export function rise(u:Unit){if(u.ride&&!about.has(u))about.set(u,{x:0,z:planeSeat(u.ride.seat).z});}
export function walkCabin(u:Unit,dx:number,dz:number){const q=about.get(u);if(!q)return;q.z=Math.max(CABIN.ends[1],Math.min(CABIN.ends[0],q.z+dz));q.x=Math.max(-CABIN.aisle,Math.min(CABIN.aisle,q.x+dx));}
export function climbOut(g:Game,u:Unit):boolean{const p=flightOf(g,u);if(!p||p.fly)return !p;out(g,u,steps(g,p));return true;}
/** Back above he is a passenger like the others. */
export const sitBack=(u:Unit)=>{about.delete(u);};
/* ---------- goods ---------- */
const flightSeconds=(a:Building,b:Building)=>2*(Math.hypot(a.x-b.x,a.z-b.z)*1.35/32+34)+30;
export const airBargains=(g:Game,b:Building,most=3):Bargain[]=>linksOf(g,b).filter(o=>o.team!==b.team).filter((o,i,l)=>l.findIndex(q=>q.team===o.team)===i).flatMap(o=>bargains(g,b.team,o.team,{air:{room:LINERS.room,seconds:flightSeconds(b,o)}},most)).filter(d=>d.give.kind!=='goat'&&d.get.kind!=='goat').sort((p,q)=>Math.min(q.gainFrom,q.gainTo)-Math.min(p.gainFrom,p.gainTo)).slice(0,most);
const take=(g:Game,team:number,s:{kind:GoodKind;amount:number;dish?:Freight['dish']}):Freight|null=>{const n=Math.min(s.amount,Math.floor(tradeStock(g,team,s.kind)));if(n<1)return null;const r=removeStock(g,team,s.kind,n,false,s.dish);return r.ok?{kind:s.kind,amount:n,...(s.dish?{dish:s.dish}:{}),...(r.foodLots?{foodLots:r.foodLots}:{})}:null;};
const store=(g:Game,team:number,f:Freight)=>addStock(g,team,f.kind,f.amount,undefined,undefined,f.foodLots);
export function sendGoods(g:Game,p:Plane,d:Bargain):boolean{
 const b=port(g,p.home),o=b&&linksOf(g,b).find(o=>o.team===d.to);if(!o||p.fly||p.at!==p.home||p.hold?.length)return false;const f=take(g,p.team,d.give);if(!f)return false;p.hold=[f];p.deal={to:d.to,give:{...d.give},get:{...d.get},worth:TRADE_GOODS[d.give.kind].worth*d.give.amount};
 if(!leave(g,p,o.id)){store(g,p.team,f);delete p.hold;delete p.deal;return false;}forgetSheet(g,p.team);return true;
}
/** Unloads. Abroad the bargain is kept by both, or the goods come home again. */
function land(g:Game,p:Plane){
 const b=port(g,p.at),d=p.deal;if(!p.hold||!b)return;if(b.team===p.team){for(const f of p.hold)store(g,p.team,f);if(p.team===0&&d)g.banner(`The cargo plane is back with ${p.hold.map(name).join(' and ')}`,5);delete p.hold;delete p.deal;forgetSheet(g,p.team);return;}
 if(!d||b.team!==d.to||g.isFoe(p.team,b.team))return;const have=p.hold[0],share=have.amount/d.give.amount,back=take(g,b.team,{...d.get,amount:Math.max(1,Math.floor(d.get.amount*Math.min(1,share)))});if(!back||back.amount<d.get.amount*share*.5){if(back)store(g,b.team,back);return;}
 store(g,b.team,have);p.hold=[back];dealKept(g,p.team,b.team,d.give.kind,d.get.kind,d.worth);forgetSheet(g,b.team);if(b.team===0)g.banner(`A cargo plane from ${g.tribe(p.team).name} brings ${name(have)}`,5);
}
const name=(f:{kind:GoodKind;amount:number;dish?:Freight['dish']})=>`${Math.round(f.amount)} ${(f.dish?FOOD_NAMES[f.dish]??f.dish:(ITEM_NAMES as Record<string,string>)[f.kind]??({blades:'blades',bows:'bows',spears:'spears',paddedArmor:'padded coats'} as Record<string,string>)[f.kind]??f.kind).toLowerCase()}`;
/* ---------- the day's work ---------- */
const looked=new WeakMap<Plane,number>();
function arrive(g:Game,p:Plane){const f=p.fly!;p.at=f.to;p.slot=f.slot;delete p.fly;p.wait=g.state.time+LINERS.stand;p.age=Math.max(p.age,g.tribe(p.team).age);const foot=steps(g,p);let n=0;for(const u of aboard(g,p.id))if(!about.has(u))out(g,u,foot,n++);if(p.goods)land(g,p);}
function stand(g:Game,p:Plane){
 const now=g.state.time,home=p.at===p.home;if(p.goods){if(now<p.wait)return;if(!home){leave(g,p,p.home);return;}if(p.hold)land(g,p);if(!flysFreely(g,p.team)||(looked.get(p)??-99)+LINERS.look>now&&now>=(looked.get(p)??0))return;looked.set(p,now);const b=port(g,p.home);const d=b&&airBargains(g,b,2).find(d=>flysFreely(g,d.to));if(d)sendGoods(g,p,d);return;}
 call(g,p);const wait=waitingFor(g,p),here=wait.filter(u=>tickets.get(u)!.from===p.at),n=aboard(g,p.id).length;if(now<p.wait)return;if(home&&p.bound!==undefined&&!wait.length&&!n)delete p.bound;
 const to=home?p.bound:p.home;if(to===undefined)return;if(here.length&&n<LINERS.seats&&now<p.wait+(n?LINERS.gather:70))return; // those who are nearly there are waited for
 if(!port(g,to)||!peace(g,p.team,port(g,to)!.team)){delete p.bound;return;}leave(g,p,to);
}
/** Nobody is run over: who stands before a rolling plane steps aside. */
function clearWay(g:Game,l:Lie){if(l.v<.5)return;const f=5+l.v*.3,x=l.x+Math.sin(l.yaw)*f,z=l.z+Math.cos(l.yaw)*f;eachNear(g,x,z,7.5,u=>{if(u.ride)return;const dx=u.x-l.x,dz=u.z-l.z,a=dx*Math.sin(l.yaw)+dz*Math.cos(l.yaw),s=dx*Math.cos(l.yaw)-dz*Math.sin(l.yaw);if(a<-2||a>12||Math.abs(s)>2.4)return;const k=(s>=0?1:-1)*2.7-s,q={x:u.x+Math.cos(l.yaw)*k,z:u.z-Math.sin(l.yaw)*k};if(g.canStep(u,q.x,q.z)){u.x=q.x;u.z=q.z;u.y=g.travelHeight(q.x,q.z);}});
 for(const list of [g.state.wildlife,g.state.livestock??[]])for(const a of list)if(a.hp>0&&Math.abs(a.x-x)<6&&Math.abs(a.z-z)<6){const s=(a.x-l.x)*Math.cos(l.yaw)-(a.z-l.z)*Math.sin(l.yaw);if(Math.abs(s)<2.4){const k=(s>=0?1:-1)*3-s,q={x:a.x+Math.cos(l.yaw)*k,z:a.z-Math.sin(l.yaw)*k};if(g.walkable(q.x,q.z)){a.x=q.x;a.z=q.z;}}}}
const secs=new WeakMap<Game,number>();
registerTickHook('liners',(g,dt)=>{
 if(!(dt>0))return;const now=g.state.time,sec=Math.floor(now),every=secs.get(g)!==sec;if(every){secs.set(g,sec);if(sec%2===0)lay(g);if(sec%8===0)buy(g);if(sec%60===0)for(const s of airwaysOf(g)?.strips??[]){const b=s.gone?undefined:port(g,s.id);if(b)clearGround(g,s,b.team);}}
 const f=airwaysOf(g);if(!f)return;if(!f.strips.length&&!f.planes.length){delete (g.state as {airways?:Airways}).airways;return;}
 for(const p of [...f.planes]){
  if(p.fly){const t=tripOfPlane(g,p)!,at=now-p.fly.since;if(at>=t.total)arrive(g,p);else if(at<t.lift||at>t.down)clearWay(g,planeAt(g,p)!);continue;}
  if(!every)continue;const h=port(g,p.home),at=port(g,p.at);
  // an airport that fell or was taken: the plane goes with it, or finds another home
  if(!at||!h||h.team!==p.team){if(at&&at.team!==p.team&&at.id===p.home)p.team=at.team;else{const o=g.state.buildings.find(b=>b.team===p.team&&port(g,b.id)&&stripOf(g,b.id)&&!f.planes.some(q=>q!==p&&q.home===b.id&&!!q.goods===!!p.goods));if(at&&o)p.home=o.id;else{for(const u of aboard(g,p.id))out(g,u,null);f.planes.splice(f.planes.indexOf(p),1);}}continue;}
  stand(g,p);
 }
});
/* ---------- on the airport's card ---------- */
registerCardNote('airport',(g,b)=>{
 if(b.type!=='airport')return null;if(!stripOf(g,b.id))return'No level ground is left for the runway';const mine=planesOf(g).filter(p=>p.home===b.id),to=linksOf(g,b);if(!to.length)return'Needs a second airport: yours or a friendly people\'s, far enough away';
 if(!mine.length){const C=LINERS.cost;return`Next: a plane. It takes ${C.engineSet} engine sets, ${C.steel} steel, ${C.cloth} cloth, ${LINERS.wood} wood`;}
 return mine.map(p=>{const at=p.goods?'Cargo plane':'Plane',n=aboard(g,p.id).length;return p.fly?`${at}: ${p.fly.to===p.home?'coming home':'on its way to '+(g.tribe(port(g,p.fly.to)?.team??p.team)?.name??'')}${n?`, ${n} in it`:''}${p.hold?`, ${p.hold.map(name).join(', ')}`:''}`:p.held==='fuel'?`${at}: out of motor fuel`:p.at!==p.home?`${at}: unloading over there`:`${at}: ready${n?`, ${n} in it`:''}`;}).join(' · ');
});
const picked=(g:Game)=>g.state.units.filter(u=>u.team===0&&u.hp>0&&(u as {selected?:boolean}).selected).map(u=>u.id);
registerChoices('airport',{
 list:(g,b)=>{if(b.type!=='airport')return[];const mine=planesOf(g).filter(p=>p.home===b.id),out:{answer:string;label:string;blocked?:string|null}[]=[],p=mine.find(p=>!p.goods),c=mine.find(p=>p.goods);
  if(p)for(const o of linksOf(g,b)){const n=Math.min(LINERS.seats,fliers(g,b).length);out.push({answer:`fly-${o.id}`,label:`Fly ${n||'fighters'} to ${o.team===0?'our other airport':g.tribe(o.team).name}`,blocked:!n?'No fighters are near':p.fly||p.at!==b.id?'The plane is away':null});}
  if(c){for(const d of airBargains(g,b))out.push({answer:`send-${d.to}-${d.give.kind}-${d.get.kind}`,label:`Fly ${name(d.give)} to ${g.tribe(d.to).name} for ${name(d.get)}`,blocked:c.fly||c.at!==b.id||c.hold?'The cargo plane is away':null});
   const on=!!airwaysOf(g)?.open?.includes(0);out.push({answer:on?'auto-off':'auto-on',label:on?'Stop trading by air on its own':'Trade by air on its own'});}
  return out;},
 run:(g,b,a)=>{const w=a.split('-');if(!b)return{ok:false,reason:'That airport is gone'};if(w[0]==='auto'){own(g).open=w[1]==='on'?[0]:[];return{ok:true,reason:w[1]==='on'?'The cargo plane flies whenever a trade pays':'The cargo plane waits for you'};}
  if(w[0]==='fly')return flyThese(g,(l=>l.length?l:fliers(g,b).map(u=>u.id))(picked(g)),b.id,Number(w[1]));
  const c=planesOf(g).find(p=>p.home===b.id&&p.goods),d=airBargains(g,b).find(d=>d.to===Number(w[1])&&d.give.kind===w[2]&&d.get.kind===w[3]);if(!c||!d)return{ok:false,reason:'That trade is gone'};return sendGoods(g,c,d)?{ok:true,reason:`The cargo plane leaves with ${name(d.give)}`}:{ok:false,reason:c.held==='fuel'?'Not enough motor fuel':'The runway is busy. Try again soon'};}});
/** Fighters about the airport. */
const fliers=(g:Game,b:Building)=>g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type!=='worker'&&u.type!=='leader'&&u.type!=='tank'&&u.type!=='cavalry'&&!u.ride&&Math.hypot(u.x-b.x,u.z-b.z)<LINERS.call).slice(0,LINERS.seats);
/* ---------- a save ---------- */
const num=(n:unknown,a=-1e7,b=1e9)=>typeof n==='number'&&Number.isFinite(n)&&n>=a&&n<=b;
const goodStrip=(s:unknown):s is Strip=>{const q=s as Strip;return !!q&&typeof q==='object'&&Number.isSafeInteger(q.id)&&num(q.x,-1e5,1e5)&&num(q.z,-1e5,1e5)&&num(q.yaw,-100,100)&&(q.side===1||q.side===-1)&&num(q.y,-1e4,1e4)&&num(q.ka,-1,1)&&num(q.kn,-1,1)&&(q.hx===undefined||num(q.hx,-1e5,1e5)&&num(q.hz,-1e5,1e5));};
const goodLevel=(l:unknown)=>{const q=l as LevelGround;return !!q&&typeof q==='object'&&Number.isSafeInteger(q.id)&&(q.side===1||q.side===-1)&&[q.x,q.z,q.y].every(n=>num(n,-1e5,1e5))&&num(q.yaw,-100,100)&&[q.a0,q.a1,q.n0,q.n1].every(n=>num(n,-300,300))&&num(q.ka,-1,1)&&num(q.kn,-1,1)&&num(q.ramp,1,60);};
registerStateSanitizer('levels',(s:GameState)=>{if(s.levels===undefined)return;s.levels=Array.isArray(s.levels)?s.levels.filter(goodLevel).slice(0,700):[];if(!s.levels.length)delete s.levels;});
const goodFreight=(f:unknown)=>{const q=f as Freight;return !!q&&typeof q==='object'&&typeof q.kind==='string'&&Object.hasOwn(TRADE_GOODS,q.kind)&&num(q.amount,0,1e5);};
registerStateSanitizer('liners',(s:GameState)=>{
 const o=s as GameState&{airways?:unknown},a=o.airways as Airways|undefined;if(a===undefined)return;if(!a||typeof a!=='object'||a.v!==1||!Array.isArray(a.strips)||!Array.isArray(a.planes)){delete o.airways;return;}
 const ports=new Set(s.buildings.filter(b=>b?.type==='airport').map(b=>b.id)),ids=new Set<number>(),teams=s.tribes.length;a.strips=a.strips.filter(goodStrip);const told=a.planes.map(p=>p?.id);
 a.planes=a.planes.filter(p=>{const ok=!!p&&typeof p==='object'&&Number.isSafeInteger(p.id)&&!ids.has(p.id)&&Number.isInteger(p.team)&&p.team>=0&&p.team<teams&&num(p.age,0,10)&&ports.has(p.home)&&(ports.has(p.at)||!!p.fly)&&[0,1,2].includes(p.slot)&&num(p.wait)&&num(p.fire)&&num(p.runs)&&(p.fly===undefined||!!p.fly&&num(p.fly.since)&&Number.isSafeInteger(p.fly.to)&&[0,1,2].includes(p.fly.slot)&&goodStrip(p.fly.a)&&goodStrip(p.fly.b))&&(p.hold===undefined||Array.isArray(p.hold)&&p.hold.every(goodFreight))&&(p.deal===undefined||!!p.deal&&goodFreight(p.deal.give)&&goodFreight(p.deal.get));if(ok)ids.add(p.id);return ok;});
 for(const u of s.units??[])if(u?.ride&&told.includes(u.ride.train)&&!ids.has(u.ride.train))delete u.ride;
 if(a.open!==undefined)a.open=Array.isArray(a.open)&&a.open.includes(0)?[0]:[];
});
