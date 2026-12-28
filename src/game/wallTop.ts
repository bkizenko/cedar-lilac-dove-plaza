/** People on the walls and people coming over them. Whoever is sent onto a wall goes up inside it and stands on top: bows carry farther from there, little hits them, and only those who climb
 *  can reach them hand to hand. Attackers on foot set ladders, go up one behind the other, are pushed off, fight for the top, and jump down inside. The same for every people. */
import type {Game} from './sim';
import type {Building,Unit} from './types';
import {eachNear,hot} from './strike';
import {gunOf} from './arms/firearms';
import {shoot} from './arms/gunfire';
import {hasFired,waitsToFire} from './arms/fireWord';
import {registerStateSanitizer} from './extensions';
type P={x:number;z:number};
/** top: stands up there. climb: seconds left on the ladder. ladder: whose. over: seconds left of the jump down inside. */
export type WallStand={b:number;side:-1|1;top?:true;climb?:number;ladder?:number;down?:number;/** came over from outside */foe?:true;/** went up unasked: what they go back to */auto?:{job:import('./types').Unit['job'];lock:boolean;worker:boolean}};
export type Ladder={id:number;team:number;b:number;/** foot of it, outside */x:number;z:number;/** seconds until it stands */up:number;fell?:number;next:number};
export type Ladders={list:Ladder[];/** how many each people brought */left:Record<number,number>};
export const WALL_TOP={height:{palisade:1.9,stonewall:3,gate:3.2} as Record<string,number>,perPiece:2,/** share a bow gains in reach */reach:.3,/** what gets through to them from below */cover:.4,upSeconds:1.6,climbSeconds:3.2,between:1.1,raiseSeconds:3,crew:3,/** seconds between tries of one defender to push a ladder off, and the chance */push:3.5,pushOdds:.3,fall:.45,again:7,grab:16,/** spears and axes against timber and stone, where there are ladders and engines for that work */hack:.08} as const;
const R=WALL_TOP,dist=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z),TOPS=new Set(['palisade','stonewall','gate']);
export const topOf=(b:Building)=>b.y+(R.height[b.type]??2);
export const onTop=(u:Unit)=>!!u.wallStand?.top;
const wallOf=(g:Game,id:number)=>g.state.buildings.find(b=>b.id===id&&b.hp>0);
const own=(g:Game,b:Building)=>g.state.buildings.filter(o=>o.team===b.team&&o.hp>0&&o.type==='townhall').sort((p,q)=>dist(p,b)-dist(q,b))[0]??g.campOf(b.team);
/** Which way is in: along one axis, as walls run. */
export function inward(g:Game,b:Building):P{const row=(dx:number,dz:number)=>g.state.buildings.some(o=>o!==b&&o.hp>0&&TOPS.has(o.type)&&Math.abs(o.x-b.x-dx)<1&&Math.abs(o.z-b.z-dz)<1),c=own(g,b),alongX=row(4,0)||row(-4,0),alongZ=row(0,4)||row(0,-4),x=c.x-b.x,z=c.z-b.z;if(alongX&&!alongZ||alongX===alongZ&&Math.abs(z)>=Math.abs(x))return{x:0,z:Math.sign(z)||1};return{x:Math.sign(x)||1,z:0};}
const place=(b:Building,i:P,side:number,k:number):P=>({x:b.x+i.x*k+i.z*side,z:b.z+i.z*k+i.x*side});
const foot=(b:Building,i:P,side:number,out=false)=>place(b,i,side,(out?-1:1)*(Math.max(b.w,b.d)*.4+1.1));
/** The nearest open ground inside from which one goes up; none where houses or towers stand against it. */
function way(g:Game,u:Unit|undefined,b:Building,side:number):P|null{const i=inward(g,b),k=Math.max(b.w,b.d)*.4;for(const out of [1.1,1.9,2.8])for(const s of [side,-side]){const p=place(b,i,s,k+out);if(g.walkable(p.x,p.z)&&(!u||g.workBoard.connected(g,u.x,u.z,p.x,p.z)))return p;}return null;}
const stand=(b:Building,i:P,side:number,foe=false)=>place(b,i,side,(b.type==='palisade'?.7:0)+(foe?.45:0));
function set(g:Game,u:Unit,p:P,y:number){u.x=p.x;u.z=p.z;u.y=y;u.vx=u.vz=0;u.stuckT=0;}
function leave(g:Game,u:Unit,p?:P){delete u.wallStand;if(p){const w=g.walkable(p.x,p.z)?p:g.nearestWalk(u,p.x,p.z)??p;set(g,u,w,g.travelHeight(w.x,w.z));}g.invalidateRoute(u);}
/** Send these people onto this wall and the pieces beside it, bows first. Returns how many go. `now`: they stand there already, before a battle begins. */
export function manWall(g:Game,units:readonly Unit[],at:Building,now=false):number{
 if(!TOPS.has(at.type)||at.hp<=0||!g.finished(at))return 0;const pieces=g.state.buildings.filter(b=>b.team===at.team&&b.hp>0&&TOPS.has(b.type)&&g.finished(b)).sort((a,b)=>dist(a,at)-dist(b,at));
 const taken=new Set(g.state.units.filter(u=>u.wallStand&&!units.includes(u)&&u.hp>0).map(u=>u.wallStand!.b+':'+u.wallStand!.side)),free:{b:Building;side:-1|1}[]=[];
 for(const b of pieces)if(b.type!=='gate'||pieces.every(p=>p.type==='gate'))for(const side of [-1,1] as const)if(!taken.has(b.id+':'+side)&&dist(b,at)<=60&&way(g,undefined,b,side))free.push({b,side});
 const go=units.filter(u=>u.hp>0&&u.team===at.team&&!u.prisoner&&!u.boat&&!u.rout&&u.type!=='cavalry'&&u.gunId===undefined).sort((a,b)=>Number(b.range>=8)-Number(a.range>=8)||a.id-b.id);let n=0,up=0;
 const inPost=new Set(go.filter(u=>u.wallStand?.top));for(const u of inPost){const k=free.findIndex(f=>f.b.id===u.wallStand!.b&&f.side===u.wallStand!.side);if(k>=0)free.splice(k,1);}
 for(const u of go){if(u.wallStand?.top&&!u.wallStand.foe&&u.order==='hold'&&(wallOf(g,u.wallStand.b)?dist(wallOf(g,u.wallStand.b)!,at):99)<=60){up++;continue;}const f=free[n];if(!f||dist(f.b,at)>60)break;n++;if(u.wallStand?.top&&u.wallStand.b===f.b.id){u.wallStand.side=f.side;continue;}if(u.wallStand?.top)leave(g,u,foot(wallOf(g,u.wallStand.b)??f.b,inward(g,f.b),0));
  u.wallStand={b:f.b.id,side:f.side};if(now){u.wallStand.top=true;set(g,u,stand(f.b,inward(g,f.b),f.side),topOf(f.b));}u.order='hold';u.stationOnArrival=true;u.target=null;u.node=null;u.assault=undefined;u.attackDestination=null;u.pillage=-1;delete u.playerTactical;delete u.withdraw;g.invalidateRoute(u);}
 return n+up;
}
/** Trees a stone's throw from the host. */
export const timberNear=(g:Game,p:P)=>g.state.trees.filter(w=>w.amount>=LADDER_WOOD&&dist(w,p)<70);
/** Ladders are knocked together for an assault, out of the people's own timber: one for every eight on foot. */
function cutLadders(g:Game,go:readonly Unit[]){
 const team=go[0].team,t=g.tribe(team),L=g.state.ladders??={list:[],left:{}},want=Math.min(8,Math.ceil(go.filter(melee).length/8))-(L.left[team]??0),n=t?Math.max(0,Math.min(want,Math.floor(t.wood/LADDER_WOOD))):0;if(!t||t.age<1)return;if(n>0){t.wood-=n*LADDER_WOOD;L.left[team]=(L.left[team]??0)+n;}
 // an army without timber cuts what stands about
 let more=want-Math.max(0,n);for(const w of timberNear(g,go[0])){while(more>0&&w.amount>=LADDER_WOOD){w.amount-=LADDER_WOOD;more--;L.left[team]=(L.left[team]??0)+1;}if(more<=0)break;}
}
export const LADDER_WOOD=6;
/** Sent at a wall of theirs: the foot spreads over several pieces, each with its ladder; bows stand off and shoot at those on top; horse waits behind them. */
export function stormWall(g:Game,units:readonly Unit[],at:Building):number{
 if(!TOPS.has(at.type)||at.hp<=0)return 0;const go=units.filter(u=>u.hp>0&&g.isFoe(u.team,at.team)&&!u.prisoner&&!u.boat&&!u.rout&&u.gunId===undefined);if(!go.length)return 0;
 if(!g.fieldOnly)cutLadders(g,go);
 const i=inward(g,at),hands=go.filter(melee),bows=go.filter(u=>u.range>=8),horse=go.filter(u=>!hands.includes(u)&&!bows.includes(u)),along=(p:P)=>p.x*i.z+p.z*i.x,left=g.state.ladders?.left[go[0].team]??0;
 const pieces=g.state.buildings.filter(b=>b.team===at.team&&b.hp>0&&TOPS.has(b.type)&&(b.type!=='gate'||!left)&&Math.abs((b.x-at.x)*i.x+(b.z-at.z)*i.z)<1.5).sort((p,q)=>dist(p,at)-dist(q,at)||p.id-q.id).slice(0,Math.max(1,Math.min(left,Math.ceil(hands.length/8)))).sort((p,q)=>along(p)-along(q));
 const free=(u:Unit)=>{if(u.wallStand)leave(g,u);u.target=null;u.node=null;u.assault=undefined;u.attackDestination=null;u.pillage=-1;u.stationOnArrival=undefined;delete u.playerTactical;delete u.withdraw;delete u.standingGuard;g.invalidateRoute(u);};
 for(const u of hands)u.storm={b:at.id,team:at.team,x:at.x,z:at.z};
 hands.sort((p,q)=>along(p)-along(q)||p.id-q.id).forEach((u,k)=>{free(u);const b=pieces[Math.min(pieces.length-1,Math.floor(k*pieces.length/hands.length))]??at,p=foot(b,i,0,true);u.pillage=0;u.order='attack';u.target=b;u.tx=p.x;u.tz=p.z;u.workReason='To the wall with ladders';});
 const row=(l:Unit[],out:number,why:string)=>[...l].sort((p,q)=>along(p)-along(q)||p.id-q.id).forEach((u,k)=>{free(u);u.pillage=0;const wide=Math.min(l.length,16),side=(k%wide-(wide-1)/2)*1.8*(l.length>wide?1:1),p=place(at,i,side,-out-Math.floor(k/wide)*1.8);u.storm={b:-1,team:at.team,x:p.x,z:p.z};u.order='attackmove';u.tx=p.x;u.tz=p.z;u.attackDestination=p;u.workReason=why;});
 row(bows,17,'Covering the climbers');row(horse,34,'Waiting for a way in');return go.length;
}
const canStrike=(g:Game,a:Unit,b:Unit)=>b.hp>0&&!b.prisoner&&!b.shelterId&&g.isFoe(a.team,b.team)&&!b.rout;
const fights=(u:Unit)=>u.militia===true||u.type!=='worker';
/** Up there they do their own fighting: hand to hand with whoever has come over, else with the bow. */
function fight(g:Game,u:Unit,dt:number){
 u.cd=Math.max(0,u.cd-dt);let foe:Unit|undefined,best=Infinity;eachNear(g,u.x,u.z,4.2,(o,d)=>{if(d<best&&onTop(o)&&canStrike(g,u,o)){best=d;foe=o;}});
 const bow=u.range>=8;if(foe){u.target=foe;u.facing=Math.atan2(foe.x-u.x,foe.z-u.z);u.workReason='Fighting on the wall';if(u.cd<=0){u.cd=Math.max(.7,bow?1.3:u.rof);g.dealDamage(u,foe);}return;}
 if(!bow){u.target=null;u.workReason='On the wall';return;}
 const reach=u.range*(1+R.reach);let pick:Unit|undefined,low=Infinity;eachNear(g,u.x,u.z,reach,(o,d)=>{if(!canStrike(g,u,o)||!fights(o)||onTop(o)&&o.team===u.team||u.team===0&&!g.visibleAt(o.x,o.z))return;const v=d+(o.wallStand?.climb!==undefined?-14:0)+(o===u.target?-3:0);if(v<low){low=v;pick=o;}});
 u.target=pick??null;u.workReason=pick?'Shooting from the wall':'Watching from the wall';if(!pick)return;u.facing=Math.atan2(pick.x-u.x,pick.z-u.z);if(u.cd>0)return;
 if(gunOf(g,u)){shoot(g,u,pick);return;}if(waitsToFire(g,u)){u.cd=.05;u.workReason='Waiting for the word to shoot';return;}hasFired(u);u.cd=u.rof;g.fireArrow(u,pick);
}
/** After a scuffle they go back to what they were sent for: the wall, a gap in it, or the hall once they are in. */
function goOn(g:Game,u:Unit){
 const w=u.storm!;if(u.hp<=0||u.prisoner){delete u.storm;return;}if(u.withdraw||u.rout||u.floored||u.target&&u.order==='attack'&&u.target.hp>0||u.order==='attackmove'||u.hp<u.maxHp*.3||(Math.floor(g.state.time*4)+u.id)%6)return;
 let near=false;eachNear(g,u.x,u.z,7,o=>{if(!near&&canStrike(g,u,o)&&!onTop(o)&&fights(o))near=true;});if(near)return;delete u.emergency;
 const to=(p:P,why:string)=>{u.order='attackmove';u.pillage=0;u.target=null;u.stationOnArrival=undefined;u.tx=p.x;u.tz=p.z;u.attackDestination={x:p.x,z:p.z};u.workReason=why;g.invalidateRoute(u);};
 if(w.b<0){if(dist(u,w)>5)to(w,'Covering the climbers');return;}
 const walls=g.state.buildings.filter(b=>b.team===w.team&&b.hp>0&&TOPS.has(b.type)&&b.type!=='gate'&&Math.hypot(b.x-w.x,b.z-w.z)<26),hall=g.state.buildings.find(b=>b.team===w.team&&b.hp>0&&b.type==='townhall')??g.campOf(w.team);
 if(w.in||!walls.length||g.workBoard.connected(g,u.x,u.z,hall.x,hall.z+7)){to(hall,'Into the town');return;}
 const up=g.state.ladders?.list.filter(l=>l.team===u.team).map(l=>wallOf(g,l.b)).filter((b):b is Building=>!!b)??[],b=(up.length?up:walls).sort((p,q)=>dist(p,u)-dist(q,u))[0],p=foot(b,inward(g,b),0,true);u.order='attack';u.pillage=0;u.target=b;u.tx=p.x;u.tz=p.z;u.workReason='Back to the ladders';g.invalidateRoute(u);
}
/** Takes the step of anyone on a wall, on a ladder or on the way to either. */
export function wallAI(g:Game,u:Unit,dt:number):boolean{
 const s=u.wallStand;if(!s){if(u.storm)goOn(g,u);return joinLadder(g,u,dt);}const b=wallOf(g,s.b);
 if(!b){const was=s.top||s.climb!==undefined;leave(g,u,was?{x:u.x,z:u.z}:undefined);if(was)g.applyCombatDamage(g.state.tribes.find(t=>t.id!==u.team&&g.isFoe(u.team,t.id))?.id??3,u,u.maxHp*R.fall);return false;}
 // the alarm of the town does not call them down: this is their post
 if(!s.foe&&s.down===undefined&&u.order!=='hold'&&(u.emergency||(u.order==='attack'||u.order==='attackmove')&&!u.playerTactical&&!u.assault&&u.pillage<0)){delete u.emergency;u.order='hold';u.target=null;}
 const i=inward(g,b);
 if(s.down!==undefined){s.down-=dt;const to=foot(b,i,s.side),k=Math.max(0,Math.min(1,1-s.down/.8)),from=stand(b,i,s.side),y=topOf(b);set(g,u,{x:from.x+(to.x-from.x)*k,z:from.z+(to.z-from.z)*k},y+(g.travelHeight(to.x,to.z)-y)*k*k);if(s.down<=0){const foe=s.foe;leave(g,u,to);if(foe){if(u.storm)u.storm.in=true;u.order='attackmove';const c=own(g,b);u.tx=c.x;u.tz=c.z;u.attackDestination={x:c.x,z:c.z};u.target=null;u.stationOnArrival=undefined;u.workReason='Over the wall';}}return true;}
 if(s.top){
  const at=stand(b,i,s.side,!!s.foe),far=dist(u,at),y=topOf(b);
  if(far>.15&&far<9&&Math.abs(u.y-y)<1.6){const k=Math.min(1,g.travelSpeed(u)*.7*dt/far);u.facing=Math.atan2(at.x-u.x,at.z-u.z);u.stride+=far*k*3.6;set(g,u,{x:u.x+(at.x-u.x)*k,z:u.z+(at.z-u.z)*k},y);}else set(g,u,at,y);
  if(u.order!=='hold'&&!s.foe){s.down=.8;return true;}
  fight(g,u,dt);if(!s.foe)u.order='hold';else if(!u.target&&(s.climb=(s.climb??1.2)-dt)<=0){delete s.climb;s.down=.8;}
  if(!s.foe){pushOff(g,u,b);if(u.range<8&&!u.target)meet(g,u,b);}return true;
 }
 if(s.climb!==undefined){ // on the rungs
  const l=g.state.ladders?.list.find(l=>l.id===s.ladder&&l.up<=0);if(!l){leave(g,u,foot(b,i,s.side,true));return false;}
  s.climb-=dt*(u.hp<u.maxHp*.5?.7:1);const k=Math.max(0,Math.min(1,1-s.climb/R.climbSeconds)),to=stand(b,i,s.side,true),base=g.height(l.x,l.z);set(g,u,{x:l.x+(to.x-l.x)*k*.8,z:l.z+(to.z-l.z)*k*.8},base+(topOf(b)-base)*k);u.facing=Math.atan2(b.x-l.x,b.z-l.z);u.stride+=dt*5;u.target=null;u.workReason='Climbing';if(s.climb<=0){s.climb=1.2;s.top=true;}return true;
 }
 if(u.order!=='hold'){leave(g,u);return false;}
 const p=ways.get(u)?.b===b.id?ways.get(u)!.p:way(g,u,b,s.side)??foot(b,i,s.side);ways.set(u,{b:b.id,p});const d=dist(u,p);if(d<1.5){s.down=undefined;const up=up0.get(u)??0;up0.set(u,up+dt);u.workReason='Going up';if(up+dt>=R.upSeconds){up0.delete(u);s.top=true;}return true;}
 u.tx=p.x;u.tz=p.z;u.workReason='Going up to the wall';g.steer(u,dt);return true;
}
const ways=new WeakMap<Unit,{b:number;p:P}>();
const up0=new WeakMap<Unit,number>(),pushed=new WeakMap<Unit,number>();
/** Hand fighters go along the top, piece by piece, to where a ladder stands or somebody has come over. */
function meet(g:Game,u:Unit,b:Building){
 const s=u.wallStand!,now=g.state.time;if(now<(moved.get(u)??0))return;moved.set(u,now+.6);const L=g.state.ladders?.list.filter(l=>g.isFoe(l.team,u.team)&&dist(l,u)<34);if(!L?.length)return;const to=L.sort((p,q)=>dist(p,u)-dist(q,u))[0],d=dist(stand(b,inward(g,b),s.side),to);
 const taken=new Set(g.state.units.filter(o=>o!==u&&o.hp>0&&o.wallStand&&!o.wallStand.foe).map(o=>o.wallStand!.b+':'+o.wallStand!.side));let best:{b:number;side:-1|1}|undefined,low=d-.5;
 for(const o of g.state.buildings)if(o.team===b.team&&o.hp>0&&TOPS.has(o.type)&&g.finished(o)&&dist(o,b)<4.8)for(const side of [-1,1] as const){if(taken.has(o.id+':'+side))continue;const p=stand(o,inward(g,o),side),k=dist(p,to);if(k<low&&dist(p,u)<6){low=k;best={b:o.id,side};}}
 if(best){s.b=best.b;s.side=best.side;}
}
const moved=new WeakMap<Unit,number>();
/** With both hands free, a man on the wall sends the ladder back with whoever is on it. */
function pushOff(g:Game,u:Unit,b:Building){
 const now=g.state.time;if(u.target&&onTop(u.target as Unit)||now<(pushed.get(u)??0))return;const l=g.state.ladders?.list.find(l=>l.up<=0&&g.isFoe(l.team,u.team)&&Math.hypot(l.x-u.x,l.z-u.z)<4.6);if(!l)return;pushed.set(u,now+R.push);const on=g.state.units.filter(o=>o.wallStand?.ladder===l.id&&!o.wallStand.top&&o.hp>0);
 if((((u.id*2654435761)^Math.floor(now*7)*40503)>>>0)%1000/1000>R.pushOdds/(1+on.length*.35))return;
 l.up=R.again;l.fell=now;for(const o of on){leave(g,o,{x:l.x,z:l.z});g.applyCombatDamage(u.team,o,o.maxHp*R.fall,u.id);if(o.hp>0)o.nerve=Math.max(0,(o.nerve??1)-.2);}hot.set(g,now);g.onSfx('drop',{x:l.x,z:l.z});void b;
}
const melee=(u:Unit)=>u.range<8&&u.type!=='cavalry'&&u.type!=='worker'&&u.type!=='gunner'&&!u.rout&&!u.withdraw&&!u.prisoner;
/** Someone on foot whose way is barred by a wall: help set a ladder there, or go up one that stands. */
function joinLadder(g:Game,u:Unit,dt:number):boolean{
 const L=g.state.ladders,t=u.target;if(!L||!t||t.kind!=='building'||!TOPS.has(t.type)||t.team===u.team||!melee(u)||u.order!=='attack'&&u.order!=='attackmove')return false;
 if(throughHole(g,u))return false;
 if(dist(u,t)>R.grab)return false;const near=L.list.filter(l=>l.team===u.team&&dist(l,u)<R.grab).sort((a,b)=>dist(a,u)-dist(b,u))[0];
 if(!near){if((L.left[u.team]??0)<=0||t.type==='gate')return false;let mates=0;eachNear(g,u.x,u.z,6,o=>{if(o.team===u.team&&melee(o))mates++;});if(mates<R.crew||L.list.some(l=>l.b===t.id))return false;const p=foot(t,inward(g,t),0,true);L.left[u.team]--;L.list.push({id:g.id(),team:u.team,b:t.id,x:p.x,z:p.z,up:R.raiseSeconds,next:0});return false;}
 const b=wallOf(g,near.b);if(!b)return false;const d=dist(u,near);
 if(d>1.9){u.tx=near.x;u.tz=near.z;const step=Math.min(d,g.travelSpeed(u)*dt),x=u.x+(near.x-u.x)/d*step,z=u.z+(near.z-u.z)/d*step;u.workReason='To the ladder';if(d>5)g.steer(u,dt);else if(g.canStep(u,x,z)){u.x=x;u.z=z;u.y=g.travelHeight(x,z);u.stride+=step*3.6;u.facing=Math.atan2(near.x-u.x,near.z-u.z);}return true;}
 if(near.up>0||g.state.time<near.next){u.workReason=near.up>0?'Raising a ladder':'Waiting at the ladder';return true;}
 near.next=g.state.time+R.between;u.wallStand={b:near.b,side:((u.id&1)*2-1) as -1|1,climb:R.climbSeconds,ladder:near.id,foe:true};u.target=null;return true;
}
/** Holes in a wall. Nobody climbs where one can walk in. */
const holes=new WeakMap<Game,{x:number;z:number;team:number;i:P}[]>(),stood=new WeakMap<Game,Map<number,{x:number;z:number;team:number;i:P}>>(),counted=new WeakMap<Game,number>();
function lookForHoles(g:Game){
 if(g.state.time-(counted.get(g)??-9)<.7&&g.state.time>=(counted.get(g)??0))return;counted.set(g,g.state.time);const was=stood.get(g),now=new Map<number,{x:number;z:number;team:number;i:P}>(),list=holes.get(g)??[];
 for(const b of g.state.buildings)if(b.hp>0&&TOPS.has(b.type)&&g.finished(b))now.set(b.id,was?.get(b.id)??{x:b.x,z:b.z,team:b.team,i:inward(g,b)});
 if(was)for(const [id,h] of was)if(!now.has(id)&&!list.some(o=>dist(o,h)<1))list.push(h);stood.set(g,now);
 holes.set(g,list.filter(h=>g.walkable(h.x,h.z)&&![...now.values()].some(b=>dist(b,h)<2)));
}
/** Off to the hole in the wall, if there is one near enough to run to. */
function throughHole(g:Game,u:Unit):boolean{
 const h=holes.get(g)?.filter(h=>h.team!==u.team&&dist(h,u)<60).sort((a,b)=>dist(a,u)-dist(b,u))[0];if(!h)return false;const inside=(u.x-h.x)*h.i.x+(u.z-h.z)*h.i.z>1;if(inside)return false;
 const to={x:h.x+h.i.x*7,z:h.z+h.i.z*7};u.target=null;u.order='attackmove';u.tx=to.x;u.tz=to.z;u.attackDestination=to;u.workReason='Through the breach';return true;
}
export function tickLadders(g:Game,dt:number){
 const L=g.state.ladders;if(!L)return;lookForHoles(g);L.list=L.list.filter(l=>wallOf(g,l.b));for(const l of L.list)if(l.up>0){let hands=0;eachNear(g,l.x,l.z,3.5,o=>{if(o.team===l.team&&melee(o))hands++;});if(hands>=2)l.up=Math.max(0,l.up-dt);}
}
/** A man on a wall and one on the ground cannot touch each other hand to hand. */
export const outOfHand=(a:Unit,b:Unit)=>a.range<8&&onTop(a)!==onTop(b);
/** What of a shot from below gets through to somebody up there. */
export const wallCover=(source:Unit|undefined,t:Unit,bow?:{onWall:boolean})=>onTop(t)&&(bow?!bow.onWall:source&&!onTop(source)&&source.range>=8)?R.cover:1;
export const hacking=(g:Game,source:Unit|undefined,t:Unit|Building)=>g.state.ladders&&t.kind==='building'&&TOPS.has(t.type)&&source&&source.range<8?R.hack:1;
registerStateSanitizer('walls:top',s=>{for(const u of s.units??[])delete u.storm;for(const u of s.units??[]){const w=u.wallStand as unknown;if(w===undefined)continue;const q=w as WallStand,b=s.buildings?.find(b=>b.id===q?.b&&TOPS.has(b.type)&&b.hp>0);if(!b||q.side!==1&&q.side!==-1||q.foe||q.climb!==undefined||q.down!==undefined){delete u.wallStand;if(b){u.x=b.x;u.z=b.z;}}else u.wallStand={b:q.b,side:q.side,...(q.top?{top:true as const}:{})};}
 const L=s.ladders as unknown;if(L!==undefined)delete s.ladders;});
