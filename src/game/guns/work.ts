/** A piece and its people: they bring it up, set it down, lay it, load it and shoot. Fewer hands are slower hands, and none are none. Whoever drives them off has the piece. */
import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {registerTickHook} from '../extensions';
import {combatLevel} from '../warfare';
import {onTop} from '../wallTop';
import {eachNear} from '../strike';
import {isLeaving} from '../battleState';
import {unitCombatRole} from '../combatDoctrine';
import {findPath} from '../navigation';
import {walkSlopeGrid} from '../walkSlope';
import {GUNS,GUN_RULES as R,type GunKind,type ShotKind} from './rules';
import {alive,ensureGuns,gunOf,gunsOf,type Gun,type P} from './state';
import {serveRam} from './ram';
import {skyGun} from '../air/below';
import {flyShots,hurtGun,lay,masked,muzzleOf,shoot} from './flight';
const dist=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z),turnTo=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a)),rad=Math.PI/180;
const fighter=(u:Unit)=>u.hp>0&&!u.prisoner&&!u.shelterId&&u.boat?.phase!=='aboard'&&(u.militia===true||u.type!=='worker');
const enemy=(g:Game,team:number,u:Unit)=>u.hp>0&&!u.prisoner&&!u.shelterId&&u.boat?.phase!=='aboard'&&g.isFoe(team,u.team)&&(u.militia||u.type!=='worker')&&!u.rout;
export const crewOf=(g:Game,q:Gun):Unit[]=>q.crew.map(id=>g.state.units.find(u=>u.id===id)).filter((u):u is Unit=>!!u&&u.hp>0&&u.team===q.team&&!u.prisoner&&!u.rout&&!u.withdraw);
export const atWork=(q:Gun,crew:readonly Unit[])=>crew.filter(u=>dist(u,q)<R.near+(q.kind==='trebuchet'?3:1)&&u.order!=='attack');
/** Horses or an engine bring it along while it has enough hands. */
const drawn=(q:Gun)=>GUNS[q.kind].team>0;
/** Put a piece on the ground with its people round it. */
export function placeGun(g:Game,kind:GunKind,team:number,at:P,facing:number,crew:readonly Unit[]):Gun{
 const s=ensureGuns(g),def=GUNS[kind],q:Gun={id:g.id(),team,kind,x:at.x,z:at.z,facing,hp:def.hp,maxHp:def.hp,crew:[],phase:'ready',set:1,load:1,shots:{...def.shots},fired:0};
 s.list.push(q);while(s.list.length>R.maxGuns)s.list.shift();for(const u of crew)join(g,q,u);
 for(const u of crewOf(g,q)){const p=postOf(q,u),w=g.nearestWalk(u,p.x,p.z)??p;u.x=w.x;u.z=w.z;u.y=g.travelHeight(w.x,w.z);u.facing=facing;}
 return q;
}
export function join(g:Game,q:Gun,u:Unit):boolean{
 if(!alive(q)||u.team!==q.team||q.crew.includes(u.id)||q.crew.length>=GUNS[q.kind].crew)return false;leave(g,u);q.crew.push(u.id);u.gunId=q.id;
 u.target=null;u.node=null;u.attackDestination=null;u.assault=undefined;u.pillage=-1;u.order='hold';u.stationOnArrival=true;delete u.playerTactical;g.invalidateRoute(u);return true;
}
export function leave(g:Game,u:Unit){if(u.gunId===undefined)return;for(const q of gunsOf(g)?.list??[])q.crew=q.crew.filter(id=>id!==u.id);delete u.gunId;}
/** Where each of them stands: the first lays, the second works the muzzle, the others carry from the store behind. They come and go as the loading goes on. */
export function postOf(q:Gun,u:Unit):P{
 const i=Math.max(0,q.crew.indexOf(u.id)),big=q.kind==='trebuchet'?2.2:q.kind==='bombard'||q.kind==='heavyHowitzer'||q.kind==='modernHowitzer'?1.35:1,front=GUNS[q.kind].muzzle[0]+.7,busy=q.phase==='ready'&&q.load<1,l=q.load;
 let a:[number,number];
 if(q.phase==='travel')a=drawn(q)?[(i%2?1.5:-1.5),-1.2-Math.floor(i/2)*1.4]:[(i%2?1.2:-1.2)*big,-.9*big+Math.floor(i/2)*1.1];
 else if(i===0)a=[-.95,-1.7];
 else if(i===1)a=busy&&l<.6?[.75,front]:[1.5,.9];
 else if(i===2)a=busy&&l>.25&&l<.7?[-.75,front]:[-1.5,.8];
 else{const turn=(l*3+i*.37)%1,back=busy?Math.abs(1-2*turn):1;a=[(i%2?1.1:-1.1)+(i>4?.7:0),-1.9-back*3.2];}
 const s=Math.sin(q.facing),c=Math.cos(q.facing);return{x:q.x+c*a[0]*big+s*a[1]*big,z:q.z-s*a[0]*big+c*a[1]*big};
}
/** A village says when its pieces are needed (ordnance.ts). */
let atPiece:(g:Game,q:Gun)=>boolean=()=>true;
export const callCrewsBy=(f:(g:Game,q:Gun)=>boolean)=>{atPiece=f;};
/** What a crewman does this step. False: he fights like anybody. */
export function crewAI(g:Game,u:Unit,dt:number):boolean{
 const q=gunOf(g,u);if(!q||!q.crew.includes(u.id)){delete u.gunId;return false;}
 if(!g.fieldOnly&&!atPiece(g,q))return false; // in a village they serve it when it is needed and live like other soldiers besides
 // with steel at their throats they let the piece be and defend themselves, badly
 const care=GUNS[q.kind].touch?R.atRam:R.melee;let foe:Unit|undefined,best=care as number;eachNear(g,u.x,u.z,care,(o,d)=>{if(d<best&&!onTop(o)&&enemy(g,u.team,o)){best=d;foe=o;}});
 if(foe){if(u.target!==foe||u.order!=='attack'){u.target=foe;u.order='attack';u.workReason='Defending the gun';g.invalidateRoute(u);}return false;}
 if(u.order!=='hold'){u.order='hold';u.target=null;u.attackDestination=null;u.assault=undefined;}
 const p=postOf(q,u),d=dist(u,p);
 if(d>.45){u.tx=p.x;u.tz=p.z;const way=q.phase==='travel'||d>9;if(way&&d>2.5)g.steer(u,dt);else{const step=Math.min(d,g.travelSpeed(u)*dt*(way?1:.55)),x=u.x+(p.x-u.x)/d*step,z=u.z+(p.z-u.z)/d*step;if(g.canStep(u,x,z)){u.vx=(x-u.x)/dt;u.vz=(z-u.z)/dt;u.x=x;u.z=z;u.y=g.travelHeight(x,z);u.stride+=step*3.6;u.facing+=turnTo(u.facing,Math.atan2(p.x-u.x,p.z-u.z))*Math.min(1,dt*8);}else if(d>1.5)g.steer(u,dt);}}
 else{u.vx=u.vz=0;const at=u.id===q.crew[1]&&q.phase==='ready'&&q.load<.6?q.facing+Math.PI:q.facing;u.facing+=turnTo(u.facing,at)*Math.min(1,dt*6);}
 u.workReason=q.phase==='travel'?'Bringing up the gun':q.phase==='setting'?'Setting up the gun':q.load<1?'Loading':'At the gun';return true;
}
type Way={key:string;pts:P[];i:number;tried:number};const ways=new WeakMap<Gun,Way>();
function wayOf(g:Game,q:Gun,to:P):Way{
 const key=`${Math.round(to.x)}|${Math.round(to.z)}|${g.navigationRevision()}`,old=ways.get(q);if(old?.key===key)return old;const W=g.walkW,half=g.world.size/2,cell=g.world.size/W,c=(n:number)=>Math.max(0,Math.min(W-1,Math.floor((n+half)/cell))),at=(p:P)=>{const x=c(p.x),z=c(p.z);for(let r=0;r<=4;r++)for(let dz=-r;dz<=r;dz++)for(let dx=-r;dx<=r;dx++){const i=Math.min(W-1,Math.max(0,z+dz))*W+Math.min(W-1,Math.max(0,x+dx));if(g.walk[i])return i;}return -1;};
 const a=at(q),b=at(to),path=a<0||b<0?null:findPath(g.walk,W,a,b,60000,walkSlopeGrid(g,W)),pts=(path??[]).map(i=>({x:-half+(i%W+.5)*cell,z:-half+(Math.floor(i/W)+.5)*cell}));if(path)pts.push({x:to.x,z:to.z});const w={key,pts,i:0,tried:g.state.time};ways.set(q,w);return w;
}
function travel(g:Game,q:Gun,crew:readonly Unit[],hands:number,dt:number){
 const def=GUNS[q.kind],to=q.want!,near=dist(q,to);
 if(near<.7){const f=to.facing??q.facing;q.want=undefined;q.phase='setting';q.set=0;q.facing+=turnTo(q.facing,f);return;}
 // a few steps are made by hand; farther off the team is hitched
 const w=wayOf(g,q,to);if(!w.pts.length){q.why='No way there';q.want=undefined;q.phase='setting';return;}
 const teamed=drawn(q)&&near>10||q.set===0&&drawn(q)&&near>4;if(!teamed&&hands<def.min||teamed&&hands<1){q.why='Too few hands';return;}
 let p=w.pts[w.i];while(w.i<w.pts.length-1&&dist(q,p)<1.6)p=w.pts[++w.i];
 const d=dist(q,p),want=Math.atan2(p.x-q.x,p.z-q.z),turn=turnTo(q.facing,want);q.facing+=Math.max(-2.2*dt,Math.min(2.2*dt,turn));if(Math.abs(turn)>1.2)return;
 const climb=(g.height(q.x+Math.sin(want)*2,q.z+Math.cos(want)*2)-g.height(q.x,q.z))/2,soft=1-.45*Math.min(1,g.state.forces?.wet??0),pace=(teamed?def.team:def.hand*Math.min(1,hands/def.crew+.15))*soft*Math.max(.25,1-Math.max(0,climb)*2.2),step=Math.min(d,pace*dt),x=q.x+(p.x-q.x)/(d||1)*step,z=q.z+(p.z-q.z)/(d||1)*step;
 if(crew.length&&crew.every(u=>dist(u,q)>7))return; // it does not run away from its people
 if(!g.walkable(x,z)&&g.walkable(q.x,q.z)){ways.delete(q);w.tried++;q.x+=(p.x-q.x)*.02;q.z+=(p.z-q.z)*.02;return;}q.x=x;q.z=z;q.why=undefined;
}
type Aim=P&{y:number;foe:number;d:number;unit?:Unit;building?:Building};
/** Where to lay: a little ahead of whoever walks. */
function aimAt(g:Game,q:Gun,m:NonNullable<Gun['mark']>):Aim|null{
 const u=m.unit===undefined?undefined:g.state.units.find(u=>u.id===m.unit&&u.hp>0&&!u.prisoner&&g.isFoe(q.team,u.team)),b=m.building===undefined?undefined:g.state.buildings.find(b=>b.id===m.building&&b.hp>0&&g.isFoe(q.team,b.team));
 if(m.unit!==undefined&&(!u||!m.given&&(isLeaving(u)||u.hp<u.maxHp*.2))||m.building!==undefined&&!b)return null;const def=GUNS[q.kind],shell=def.shots.shell!==undefined&&def.lay==='flat';let x=u?.x??b?.x??m.x,z=u?.z??b?.z??m.z;
 if(u){const t=def.lay==='flat'?dist(q,u)/def.speed:Math.min(6,Math.sqrt(dist(q,u)/6));x+=(u.vx||0)*t*.7;z+=(u.vz||0)*t*.7;}
 const ground=g.height(x,z);return{x,z,y:b?b.y+1.6:ground+(shell?.2:def.lay==='flat'?.95:0),foe:u?.team??b?.team??g.state.tribes.find(t=>t.alive&&g.isFoe(q.team,t.id))?.id??q.team,d:dist(q,{x,z}),unit:u,building:b};
}
/** What a gunner picks by himself: whoever is about to be on him, else the thickest crowd he can reach, else a gun, else the wall that keeps his people out. */
/** A wall of fire that walks before our own foot (from the great war on): while they go forward over open ground, the pieces that throw high lay on a line a little ahead of them, each on his own stretch,
 * and lift it as they come on. When they are at the enemy's line the ordinary rule takes over again. */
const CREEP={from:7,ahead:17,least:8,stretch:7,speed:.8}as const;
function creep(g:Game,q:Gun):Gun['mark']|undefined{
 const def=GUNS[q.kind];if((g.tribe(q.team)?.age??0)<CREEP.from||!def.burst||def.lay==='flat')return undefined;let n=0,x=0,z=0,vx=0,vz=0;for(const u of g.state.units)if(u.team===q.team&&u.hp>0&&fighter(u)&&!isLeaving(u)&&u.gunId===undefined&&!u.wallStand&&unitCombatRole(u)!=='mounted'&&Math.hypot(u.vx,u.vz)>CREEP.speed&&(u.order==='attackmove'||u.order==='attack')){n++;x+=u.x;z+=u.z;vx+=u.vx;vz+=u.vz;}
 if(n<CREEP.least)return undefined;x/=n;z/=n;const v=Math.hypot(vx,vz);if(v/n<CREEP.speed*.6)return undefined;const fx=vx/v,fz=vz/v;let lead=-1e9,first=1e9;for(const u of g.state.units){if(u.hp<=0||u.prisoner)continue;const s=(u.x-x)*fx+(u.z-z)*fz,w=Math.abs((u.x-x)*fz-(u.z-z)*fx);if(w>40)continue;if(u.team===q.team&&fighter(u)&&unitCombatRole(u)!=='mounted'){if(s<30)lead=Math.max(lead,s);}else if(enemy(g,q.team,u)&&s>0)first=Math.min(first,s);}
 const at=lead+CREEP.ahead+def.burst*.5;if(!(first<1e9)||at>first+9)return undefined;const mine=gunsOf(g)!.list.filter(o=>o.team===q.team&&GUNS[o.kind].burst&&GUNS[o.kind].lay!=='flat'&&o.phase!=='wreck'),i=mine.indexOf(q)-(mine.length-1)/2,side=i*CREEP.stretch+(((q.fired??0)*37)%9-4)*.9,m={x:x+fx*at+fz*side,z:z+fz*at-fx*side};const d=dist(q,m);return d>def.range||d<def.near?undefined:m;
}
function choose(g:Game,q:Gun):Gun['mark']|undefined{
 const wall=creep(g,q);if(wall)return wall;
 const def=GUNS[q.kind],near:Unit[]=[];for(const u of g.state.units)if(enemy(g,q.team,u)&&(q.team!==0||g.visibleAt(u.x,u.z))){const d=dist(u,q);if(d<=def.range&&(d>=def.near||def.canister&&d<=def.canister))near.push(u);}
 const deadly=def.canister?near.filter(u=>dist(u,q)<=def.canister!).length>2:false;let best:{u:Unit;v:number}|undefined;const step=Math.max(1,Math.floor(near.length/24));
 for(let i=0;i<near.length;i+=step){const u=near[i],d=dist(u,q);if(def.lay==='flat'&&masked(g,q,{x:u.x,z:u.z,y:g.height(u.x,u.z)+.95}))continue;let n=0,own=0;eachNear(g,u.x,u.z,Math.max(3.5,def.burst),o=>{if(enemy(g,q.team,o))n++;else if(o.team===q.team&&o.hp>0)own++;});
  if(def.burst&&own>n*.3)continue;const v=n-own*2+(u.type==='gunner'?2.5:0)+(deadly&&d<=def.canister!?8-d*.1:0)-d*.012-Math.abs(turnTo(q.facing,Math.atan2(u.x-q.x,u.z-q.z)))/rad/def.turn*.35;if(!best||v>best.v)best={u,v};}
 if(best)return{x:best.u.x,z:best.u.z,unit:best.u.id};
 if(def.wall[0]<20)return undefined;const walls=g.state.buildings.filter(b=>b.hp>0&&g.finished(b)&&g.isFoe(q.team,b.team)&&['gate','palisade','stonewall','watchtower','keep','townhall'].includes(b.type)&&dist(b,q)<=def.range&&dist(b,q)>=def.near);if(!walls.length)return undefined;
 const mates=new Map<number,number>();for(const o of gunsOf(g)!.list)if(o!==q&&o.team===q.team&&o.mark?.building!==undefined)mates.set(o.mark.building,(mates.get(o.mark.building)??0)+1);
 const b=walls.sort((a,c)=>dist(a,q)-(mates.get(a.id)??0)*25-(a.type==='gate'?6:0)-(dist(c,q)-(mates.get(c.id)??0)*25-(c.type==='gate'?6:0))||a.id-c.id)[0];return{x:b.x,z:b.z,building:b.id};
}
function shotFor(q:Gun,a:Aim):ShotKind|undefined{
 const def=GUNS[q.kind],has=(k:ShotKind)=>(q.shots[k]??0)>0;if(def.canister&&a.unit&&a.d<=def.canister&&has('canister'))return 'canister';
 for(const k of ['ball','shell','stone','bolt'] as const)if(has(k))return k;return def.canister&&a.d<=def.canister&&has('canister')?'canister':undefined;
}
const looked=new WeakMap<Gun,number>();
function serve(g:Game,q:Gun,crew:readonly Unit[],hands:number,dt:number){
 const def=GUNS[q.kind],now=g.state.time,able=hands>=def.min,known=crew.some(u=>u.type==='gunner')?1:.6,quick=able?Math.min(1,.35+.65*hands/def.crew)*known*(.85+.05*Math.max(0,...crew.map(combatLevel))):0;
 if(q.phase==='setting'){q.set=Math.min(1,q.set+quick*dt/def.setUp);if(q.set>=1)q.phase='ready';return;}
 if(!able){q.why=crew.length?'Too few hands':'Nobody serves it';return;}
 if(def.touch){serveRam(g,q,crew,quick,dt);return;}
 q.load=Math.min(1,q.load+quick*dt/def.load);if(q.kind==='airGun'&&skyGun(g,q,dt))return;
 if(q.quiet){q.why='Told to hold fire';return;}
 let a=q.mark?aimAt(g,q,q.mark):null;if(q.mark&&!a)q.mark=undefined;
 const spot=(m:Aim)=>m.d>def.range?'Out of reach':m.d<def.near&&!(def.canister&&m.d<=def.canister)?'Too near':null;
 if(a&&q.mark!.given&&spot(a)==='Out of reach'&&!q.want&&(def.team||def.hand>.5)){const k=1-(def.range*.85)/a.d;q.want={x:q.x+(a.x-q.x)*k,z:q.z+(a.z-q.z)*k,facing:Math.atan2(a.x-q.x,a.z-q.z)};q.phase='travel';return;}
 if((!a||!q.mark!.given||spot(a))&&(now-(looked.get(q)??-9)>=R.look||now<(looked.get(q)??0))){looked.set(q,now);const m=choose(g,q);if(m&&!(q.mark?.given&&a)){q.mark=m;a=aimAt(g,q,m);}else if(!q.mark?.given){q.mark=undefined;a=null;}}
 if(!a){q.why='Nothing in reach';if(q.advance&&!q.want)goForward(g,q);return;}const why=spot(a);if(why){q.why=why;return;}
 const want=Math.atan2(a.x-q.x,a.z-q.z),turn=turnTo(q.facing,want),most=def.turn*rad*dt*Math.min(1,hands/def.crew+.2);q.facing+=Math.max(-most,Math.min(most,turn));if(Math.abs(turn)>1.5*rad||q.load<1){q.why=undefined;return;}
 const kind=shotFor(q,a);if(!kind){q.why='No shot left';return;}if(masked(g,q,a)){q.why='Our own people stand in the way';if(!q.mark?.given)q.mark=undefined;return;}
 if(!lay(q.kind,a.d,a.y-muzzleOf(g,q).y)){q.why='Out of reach';return;}
 if(!shoot(g,q,crew,a,a.foe,kind))return;q.why=undefined;q.load=0;for(const u of crew)u.combatXP=Math.min(150,(u.combatXP||0)+.25);
 g.onSfx(def.powder?'cannon':q.kind==='boltThrower'?'bow':'engine',{x:q.x,z:q.z});
 if(def.recoil&&g.walkable(q.x-Math.sin(q.facing)*def.recoil,q.z-Math.cos(q.facing)*def.recoil)&&dist(q,ran.get(q)??q)<def.recoil*1.5){ran.set(q,ran.get(q)??{x:q.x,z:q.z});q.x-=Math.sin(q.facing)*def.recoil;q.z-=Math.cos(q.facing)*def.recoil;}
 if(q.kind==='bombard'&&((q.fired*2654435761+q.id*97)>>>0)%1000<R.burstOdds*1000){for(const u of crew)g.applyCombatDamage(a.foe,u,u.maxHp*.7,q.id);hurtGun(g,q,q.maxHp);g.banner('The bombard has burst.',4);}
}
/** Run up again to where it stood before the kick, while they load. */
const ran=new WeakMap<Gun,P>();
function runUp(q:Gun,dt:number){const p=ran.get(q);if(!p||q.phase!=='ready')return;const d=dist(q,p);if(d<.05||d>4){ran.delete(q);return;}if(q.load<.12)return;const k=Math.min(1,.9*dt/d);q.x+=(p.x-q.x)*k;q.z+=(p.z-q.z)*k;}
/** Nearer to the enemy, but not beyond its own foot. */
function goForward(g:Game,q:Gun){
 const def=GUNS[q.kind];if(!def.team&&def.hand<.5)return;let foe:Unit|undefined,best=Infinity;for(const u of g.state.units)if(enemy(g,q.team,u)){const d=dist(u,q);if(d<best){best=d;foe=u;}}if(!foe||best<=def.range*.8)return;
 const k=1-def.range*.7/best;q.want={x:q.x+(foe.x-q.x)*k,z:q.z+(foe.z-q.z)*k,facing:Math.atan2(foe.x-q.x,foe.z-q.z)};q.phase='travel';
}
/** An abandoned piece belongs to whoever stands at it. They turn it round. */
function change(g:Game,q:Gun,crew:readonly Unit[]){
 if(crew.some(u=>dist(u,q)<9)){q.taking=undefined;return;}let foe:Unit|undefined,own=false;eachNear(g,q.x,q.z,R.takeMetres,u=>{if(u.prisoner||isLeaving(u)||!fighter(u))return;if(u.team===q.team)own=true;else if(g.isFoe(u.team,q.team))foe??=u;});
 if(foe&&!own){if(q.taking?.team!==foe.team)q.taking={team:foe.team,since:g.state.time};else if(g.state.time-q.taking.since>=R.takeSeconds){for(const u of g.state.units)if(u.gunId===q.id)delete u.gunId;const was=q.team;q.team=foe.team;q.crew=[];q.mark=q.want=q.laid=q.taking=q.quiet=undefined;q.phase='setting';q.set=.3;q.load=0;if(q.team===0||was===0)g.banner(`${q.team===0?'We have taken':'They have taken'} a ${GUNS[q.kind].name.toLowerCase()}.`,4);}}
 else q.taking=undefined;
 // whoever is free there lends a hand, gunners first
 if(crew.length<GUNS[q.kind].min&&Math.floor(g.state.time*2)%4===0){let near=false;eachNear(g,q.x,q.z,14,u=>{if(enemy(g,q.team,u))near=true;});if(near)return;const l:Unit[]=[];eachNear(g,q.x,q.z,R.hands,u=>{if(u.team===q.team&&fighter(u)&&!isLeaving(u)&&!u.prisoner&&u.gunId===undefined&&u.type!=='leader'&&u.type!=='cavalry'&&(u.type==='gunner'||u.order==='hold'||u.order==='idle'))l.push(u);});l.sort((a,b)=>Number(b.type==='gunner')-Number(a.type==='gunner')||dist(a,q)-dist(b,q));for(const u of l.slice(0,GUNS[q.kind].min-crew.length))join(g,q,u);}
}
/** One step of all pieces and all that flies. A village runs it with its other rules, the battle field from fieldStep.ts. */
export function tickGuns(g:Game,dt:number){
 const s=g.state.guns;if(!s||!(dt>0))return;flyShots(g,dt);
 for(const q of s.list){if(!alive(q))continue;const crew=crewOf(g,q);if(crew.length!==q.crew.length){for(const id of q.crew)if(!crew.some(u=>u.id===id)){const u=g.state.units.find(u=>u.id===id);if(u)delete u.gunId;}q.crew=crew.map(u=>u.id);}
  change(g,q,crew);const hands=atWork(q,crew).length;if(q.want&&q.phase!=='travel'){q.phase='travel';ran.delete(q);}
  if(q.phase==='travel'){if(!q.want){q.phase='setting';q.set=0;}else travel(g,q,crew,hands,dt);q.load=Math.min(q.load,1);}else{serve(g,q,crew,hands,dt);runUp(q,dt);}
 }
}
registerTickHook('guns:work',tickGuns);
// -- orders ------------------------------------------------------------------------------------------------------------
export const gunsWith=(g:Game,units:readonly Unit[]):Gun[]=>{const ids=new Set(units.map(u=>u.gunId));return(gunsOf(g)?.list??[]).filter(q=>alive(q)&&ids.has(q.id));};
/** Those of `units` who serve no gun; the guns of the others get the order. */
export function gunOrder(g:Game,units:Unit[],o:{move?:P;ground?:P;at?:Unit|Building;stop?:true;/** as they think best */free?:true;back?:P}):Unit[]{
 const list=gunsWith(g,units);if(!list.length)return units;
 if(o.move||o.back){const to=(o.move??o.back)!,c={x:list.reduce((n,q)=>n+q.x,0)/list.length,z:list.reduce((n,q)=>n+q.z,0)/list.length},f=Math.atan2(to.x-c.x,to.z-c.z),face=o.back?f+Math.PI:f;
  [...list].sort((a,b)=>((a.x-c.x)*Math.cos(f)-(a.z-c.z)*Math.sin(f))-((b.x-c.x)*Math.cos(f)-(b.z-c.z)*Math.sin(f))).forEach((q,i)=>{const others=units.length-list.reduce((n,p)=>n+p.crew.length,0),wing=others>=6?Math.min(34,others*.45)+6:0,k=wing?(i%2?1:-1)*(wing+Math.floor(i/2)*7):(i-(list.length-1)/2)*7;/* with an army they go on its wings, where they can see */q.want={x:to.x+Math.cos(f)*k,z:to.z-Math.sin(f)*k,facing:face};q.mark=undefined;delete q.advance;});}
 else if(o.at||o.ground)for(const q of list){const p=(o.at??o.ground)!;q.mark={x:p.x,z:p.z,...(o.at?.kind==='unit'?{unit:o.at.id}:o.at?{building:o.at.id}:{}),given:true};q.want=undefined;delete q.quiet;}
 else if(o.free)for(const q of list){q.mark=q.want=undefined;delete q.quiet;q.advance=true;}
 else if(o.stop)for(const q of list){q.want=undefined;q.mark=undefined;delete q.advance;}
 return units.filter(u=>u.gunId===undefined);
}
/** The piece under the pointer. */
export const gunNear=(g:Game,p:P,reach=2.6):Gun|undefined=>(gunsOf(g)?.list??[]).filter(q=>alive(q)&&dist(q,p)<reach+(q.kind==='trebuchet'?1.5:0)&&(q.team===0||g.visibleAt(q.x,q.z))).sort((a,b)=>dist(a,p)-dist(b,p))[0];
/** For the card. */
export type GunCard={ids:number[];kind:GunKind;name:string;count:number;crew:number;full:number;/** the slowest of them */load:number;state:string;shots:{kind:ShotKind;n:number}[];quiet:boolean;given:boolean};
const STATE={travel:'On the move',setting:'Setting up',ready:'Ready',wreck:'Wrecked'} as const;
export function gunCards(g:Game,units:readonly Unit[]):GunCard[]{
 const by=new Map<GunKind,Gun[]>();for(const q of gunsWith(g,units)){const l=by.get(q.kind);if(l)l.push(q);else by.set(q.kind,[q]);}
 return[...by].map(([kind,l])=>{const def=GUNS[kind],sum=(f:(q:Gun)=>number)=>l.reduce((n,q)=>n+f(q),0),why=l.find(q=>q.why)?.why;
  return{ids:l.map(q=>q.id),kind,name:def.name,count:l.length,crew:sum(q=>q.crew.length),full:def.crew*l.length,load:sum(q=>q.phase==='setting'?q.set:q.load)/l.length,state:l[0].phase==='ready'?why??(l[0].load<1?'Loading':'Ready'):STATE[l[0].phase],shots:(Object.keys(def.shots) as ShotKind[]).map(k=>({kind:k,n:sum(q=>q.shots[k]??0)})),quiet:l.every(q=>!!q.quiet),given:l.some(q=>!!q.mark?.given)};});
}
