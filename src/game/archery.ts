import {onTop} from './wallTop';
import {auraOver} from './commanders';
import type {Game} from './sim';
import type {Building,Projectile,Unit} from './types';
import {hash32} from './skills';
import {armsLevel} from './armsSkill';
import {unitCombatRole} from './combatDoctrine';
import {eachNear} from './strike';
import {isRunning} from './running';
import {aimNow} from './arms/aim';
import {boatClass} from './boatClasses';
import {deckRise} from './ships/decks';
import {arrowStopped,bodyTall,loftPace,loftSpread,smallness,steadied} from './arms/cover';

/** An arrow goes where it was sent, near or not so near. Close by nearly everyone hits; at the far end of the range few do, whoever they are.
 * Sources and what is only a choice: docs/SHOOTING.md. What spoils an aim just now is in arms/aim.ts. */
export const ARCHERY_RULES={
 /** share that hits with the foe right before you: a beginner, and what a master adds */close:.86,closeSkill:.1,
 /** metres at which half of those still hit: a beginner, and what a master adds */half:9.5,halfSkill:7.5,
 /** how much farther each weapon shoots straight */steady:{archer:1,ranger:1.15,arquebusier:.8,rifleman:2,fieldGun:2.4} as Record<string,number>,towerSteady:1.25,towerHand:.35,
 /** a foe at a run, or a rider at speed, is harder to hit */walking:.85,running:.6,riding:.4,/** share of the shots that can meet a friend in the way; the others ducked or it went by */friend:.5,friendAfter:3,/** and how hard such a one strikes */friendHurt:.7,
 /** how wide a miss falls, for each metre flown */spread:.09,/** a stray arrow strikes a foe standing this near where it falls */strayMeters:.75,
} as const;
const R=ARCHERY_RULES;
const steadyOf=(from:Unit|Building)=>from.kind==='building'?R.towerSteady:R.steady[from.type]??1;
/** 0..1 that an arrow sent at someone who stands still goes home. */
export function hitStill(from:Unit|Building,to:Unit|Building,distance:number,aim=1):number{
 if(to.kind==='building')return 1;
 const skill=from.kind==='building'?R.towerHand:armsLevel(from,'bow'),half=(R.half+R.halfSkill*skill)*steadyOf(from)*steadied(from)*aim;
 return Math.min(1,(R.close+R.closeSkill*skill)*(.5+.5*Math.min(1,aim))/(1+(Math.max(0,distance)/half)**2))*smallness(to,distance);
}
/** 0..1 that this shot goes home, moving or not. */
export function hitChance(from:Unit|Building,to:Unit|Building,distance:number,aim=1):number{
 if(to.kind==='building')return 1;
 const pace=Math.hypot(to.vx,to.vz),moving=isRunning(to)?unitCombatRole(to)==='mounted'?R.riding:R.running:pace>.5?R.walking:1;
 return hitStill(from,to,distance,aim)*moving;
}
let shots=0;
const roll=(g:Game,from:Unit|Building,n:number)=>hash32(g.state.seed|0,from.id*31+n,Math.round(g.state.time*50))/4294967296;
/** Undefined when the aim is true, else how far beside it the shot goes. */
export function strayPoint(g:Game,from:Unit|Building,to:Unit|Building):{x:number;z:number}|undefined{
 const d=Math.hypot(to.x-from.x,to.z-from.z),n=shots=(shots+1)%997;
 if(roll(g,from,n)<Math.min(.97,hitChance(from,to,d,aimNow(g,from,true))*(1+(from.kind==='unit'?auraOver(g,from)?.volley??0:0))))return undefined;
 const off=(to.kind==='unit'?to.r:.3)+.5,a=roll(g,from,n+1000)*Math.PI*2,r=off+R.spread*d*(.4+roll(g,from,n+2000));
 return {x:to.x+Math.cos(a)*r,z:to.z+Math.sin(a)*r};
}

// -- a real shot: aimed once, then only the earth pulls at it ---------------------------------------------------------
/** level: metres a second over the ground when the way is clear, near and far; over: when friends stand before us; wall: when a wall does. */
export const FLIGHT={gravity:9.8,near:27,far:23,over:15,wall:10.5,/** how badly a beginner judges a moving foe, a master hardly at all */lead:.55,/** half the width of a body to an arrow, beyond its size */body:.02,tall:1.9,rider:2.6,wallTall:3.1,houseTall:4.2} as const;
type Way={blocks:Building[];/** where it was loosed, and whether it can meet a friend */ox?:number;oz?:number;risk?:boolean;/** friends nearer than this are out of the way */after?:number};
const ways=new WeakMap<Projectile,Way>();
const inFoot=(b:Building,x:number,z:number,out=0)=>Math.abs(x-b.x)<=b.w*.45+out&&Math.abs(z-b.z)<=b.d*.45+out;
/** Where to aim, how high to send it, and how wrong the hand is. */
export function launch(g:Game,from:Unit|Building,to:Unit|Building,y:number):Pick<Projectile,'tx'|'ty'|'tz'|'vx'|'vy'|'vz'|'life'>&Way{
 const F=FLIGHT,n=shots=(shots+1)%997,skill=from.kind==='unit'?Math.min(1,armsLevel(from,'bow')+(auraOver(g,from)?.volley??0)):R.towerHand,dx=to.x-from.x,dz=to.z-from.z,d0=Math.hypot(dx,dz)||.01;
 // Friends in the way are shot over, and so is a wall that hides the foe.
 const up=from.kind==='building'||onTop(from); // only those who stand on a wall shoot past its own stones
 let over=false,wall=false;const ux=dx/d0,uz=dz/d0,blocks:Building[]=[];
 if(from.kind==='unit'&&d0>4)eachNear(g,(from.x+to.x)/2,(from.z+to.z)/2,d0/2,o=>{if(over||o===from||o===to||o.team!==from.team)return;const s=(o.x-from.x)*ux+(o.z-from.z)*uz;if(s>1&&s<d0-1.5&&Math.abs((o.x-from.x)*uz-(o.z-from.z)*ux)<.8)over=true;});
 for(const b of g.state.buildings){
  if(b.hp<=0||b===to||b===from||!g.solidBuilding(b)||b.team===from.team&&WALLS.has(b.type)&&up||inFoot(b,from.x,from.z,.4))continue;
  const s=(b.x-from.x)*ux+(b.z-from.z)*uz,half=Math.max(b.w,b.d)*.65;if(s<-half||s>d0+14||Math.abs((b.x-from.x)*uz-(b.z-from.z)*ux)>half+3)continue;blocks.push(b);
  if(WALLS.has(b.type)&&s>1&&s<d0-.8&&Math.abs((b.x-from.x)*uz-(b.z-from.z)*ux)<half)wall=true;
 }
 const loft=from.kind==='unit'&&!!from.lofting&&d0>=12;
 const level=d0>13?F.far:F.near,pace=loft?loftPace(d0):wall&&y-to.y<3?F.wall:over?F.over:level;
 // A moving foe is shot at where he will be; how well that is judged is the shooter's art, and he may turn.
 let ax=to.x,az=to.z,T=d0/pace;const mark=to.kind==='unit'?to:undefined,hull=mark?.boat?.phase==='aboard'?g.state.boats?.find(b=>b.id===mark.boat!.id):undefined,cap=hull&&hull.captain!==mark!.id?g.state.units.find(u=>u.id===hull.captain):undefined,/* those aboard go as their ship goes */vx=(cap??mark)?.vx??0,vz=(cap??mark)?.vz??0;
 if(mark&&Math.hypot(vx,vz)>.4){const judge=1+(roll(g,from,n+3000)-.5)*2*F.lead*(1.2-skill);for(let k=0;k<3;k++){ax=to.x+vx*T*judge;az=to.z+vz*T*judge;T=Math.max(.12,Math.hypot(ax-from.x,az-from.z)/pace);}}
 let ay=to.kind==='building'?g.height(to.x,to.z)+1.2:to.y+bodyTall(to)*.6;
 const d=Math.hypot(ax-from.x,az-from.z)||.01,wx=(ax-from.x)/d,wz=(az-from.z)/d,size=to.kind==='unit'?to.r*.8+F.body:.5;
 if(loft){const r=loftSpread(skill,d,aimNow(g,from))*Math.sqrt(roll(g,from,n+1000)),a=roll(g,from,n+2000)*Math.PI*2;ax+=Math.cos(a)*r;az+=Math.sin(a)*r;ay=g.height(ax,az)+.05;} // high, at the heap of them
 else if(roll(g,from,n)<hitStill(from,to,d,aimNow(g,from))*(wall?.6:1)){const side=(roll(g,from,n+1000)-.5)*size*.9;ax-=wz*side;az+=wx*side;}
 else{const how=roll(g,from,n+1000),far=R.spread*d*(.4+roll(g,from,n+2000));
  if(how<.62){const side=(how<.31?-1:1)*(size+.25+far);ax-=wz*side;az+=wx*side;} // beside him
  else if(how<.86){const short=1.2+far*1.5;ax-=wx*short;az-=wz*short;ay=g.height(ax,az)+.05;} // before his feet
  else ay+=1.2+far*.6;} // over his head
 T=Math.max(.1,Math.hypot(ax-from.x,az-from.z)/pace);
 return{tx:ax,ty:ay,tz:az,vx:(ax-from.x)/T,vz:(az-from.z)/T,vy:(ay-y)/T+.5*F.gravity*T,life:T+3,blocks,ox:from.x,oz:from.z,risk:from.kind==='unit'&&roll(g,from,n+4000)<R.friend};
}
/** A shot aimed by the player's own eye: only the walls that stand near its way are looked up. */
export function freeFlight(g:Game,from:Unit|Building,a:{tx:number;ty:number;tz:number;vx:number;vy:number;vz:number;life:number}):Pick<Projectile,'tx'|'ty'|'tz'|'vx'|'vy'|'vz'|'life'>&Way{
 const up=from.kind==='building'||onTop(from);
 const d=Math.hypot(a.vx,a.vz)||1,ux=a.vx/d,uz=a.vz/d,far=d*a.life,blocks:Building[]=[];
 for(const b of g.state.buildings){if(b.hp<=0||b===from||!g.solidBuilding(b)||b.team===from.team&&WALLS.has(b.type)&&up||inFoot(b,from.x,from.z,.4))continue;const s=(b.x-from.x)*ux+(b.z-from.z)*uz,half=Math.max(b.w,b.d)*.65;if(s<-half||s>far+half||Math.abs((b.x-from.x)*uz-(b.z-from.z)*ux)>half+3)continue;blocks.push(b);}
 return{tx:a.tx,ty:a.ty,tz:a.tz,vx:a.vx,vy:a.vy,vz:a.vz,life:a.life,blocks,ox:from.x,oz:from.z,risk:true,after:.9}; // whoever aims by eye answers for it: friends in the line are hit
}
export function setWay(p:Projectile,w:Way){
 ways.set(p,w);
 const friendly=w.risk&&w.ox!==undefined&&w.oz!==undefined?{x:w.ox,z:w.oz,after:w.after}:undefined;
 if(w.blocks.length||friendly)p.arrowWay={blockerIds:w.blocks.map(b=>b.id),friendly};
}
function wayOf(g:Game,p:Projectile):Way|undefined{
 const existing=ways.get(p);
 if(existing||!p.arrowWay)return existing;
 const {blockerIds,friendly}=p.arrowWay,ids=new Set(blockerIds);
 const restored:Way={blocks:g.state.buildings.filter(b=>ids.has(b.id)),ox:friendly?.x,oz:friendly?.z,
  risk:!!friendly,after:friendly?.after};
 ways.set(p,restored);
 return restored;
}
const WALLS:ReadonlySet<string>=new Set(['palisade','stonewall','gate']);
const mayStrike=(g:Game,p:Projectile,u:Unit)=>u.team!==p.team&&!u.prisoner&&!u.shelterId&&u.hp>0&&g.isFoe(p.team,u.team)&&(u===p.target||u.militia||u.type!=='worker'||u.order==='attack');
/** Who is aboard, gathered once a tick. */
const decks=new WeakMap<Game,{at:number;m:Map<number,Unit[]>}>();
function deckOf(g:Game,id:number):readonly Unit[]{let d=decks.get(g);if(!d||d.at!==g.state.time){decks.set(g,d={at:g.state.time,m:new Map()});for(const u of g.state.units)if(u.hp>0&&u.boat?.phase==='aboard'&&!u.prisoner){const l=d.m.get(u.boat.id);if(l)l.push(u);else d.m.set(u.boat.id,[u]);}}return d.m.get(id)??[];}
/** An arrow that comes over the rail of an enemy ship in this stretch of its way. */
function overDeck(g:Game,p:Projectile,x0:number,y0:number,z0:number,x1:number,y1:number,z1:number):{hit?:Unit}|null{
 for(const b of g.state.boats!){if(b.hp<=0||b.team===p.team||!g.isFoe(p.team,b.team)||Math.abs(b.x-x1)>24||Math.abs(b.z-z1)>24)continue;const c=boatClass(b),sn=Math.sin(b.facing),cs=Math.cos(b.facing),n=Math.max(1,Math.ceil(Math.hypot(x1-x0,z1-z0)/.7));
  for(let i=1;i<=n;i++){const k=i/n,dx=x0+(x1-x0)*k-b.x,dz=z0+(z1-z0)*k-b.z,y=y0+(y1-y0)*k-b.y;if(Math.abs(dx*sn+dz*cs)>c.length*.42||Math.abs(dx*cs-dz*sn)>c.beam*.5||y<.2||y>deckRise(b,dx*sn+dz*cs)+2.2)continue;
   const men=deckOf(g,b.id),mark=p.target?.kind==='unit'&&p.target.boat?.id===b.id&&p.target.hp>0?p.target:undefined;if(!men.length)return{};
   const luck=((Math.imul(p.attackerId??1,1597334677)^Math.imul(Math.floor(g.state.time*20)+11,69069))>>>0)%1000/1000,near=Math.hypot(dx,dz)<1.1;
   if(mark&&near)return{hit:mark};return luck<Math.min(.55,men.length*.035)?{hit:men[Math.floor(luck*7919)%men.length]}:{};}
 }return null;
}
/** Moves it on. Returns what it met, or that it lies in the ground. Straight in its plane, bent only downward. */
export function flyOn(g:Game,p:Projectile,dt:number):{done:boolean;hit?:Unit|Building}{
 const F=FLIGHT,way=wayOf(g,p);p.life-=dt;
 // aimed by eye it meets whoever stands there: friend, neighbour, unarmed or taken
 const strikes=(u:Unit)=>mayStrike(g,p,u)||!!way?.risk&&u.id!==p.attackerId&&u.hp>0&&!u.shelterId&&(u.x-way.ox!)**2+(u.z-way.oz!)**2>(way.after??R.friendAfter)**2;
 if(p.vx===undefined||p.vy===undefined||p.vz===undefined){const T=Math.max(.1,Math.hypot(p.tx-p.x,p.tz-p.z)/F.far);p.vx=(p.tx-p.x)/T;p.vz=(p.tz-p.z)/T;p.vy=(p.ty-p.y)/T+.5*F.gravity*T;} // loosed before arrows flew like this
 for(let left=dt;left>1e-6;){
  const h=Math.min(.08,left);left-=h;const x0=p.x,y0=p.y,z0=p.z,x1=x0+p.vx*h,z1=z0+p.vz*h,y1=y0+p.vy*h-.5*F.gravity*h*h,len=Math.hypot(x1-x0,z1-z0)||1e-6;let at=2,stopped=false,hit:Unit|Building|undefined;
  if(p.dmg>0){
   eachNear(g,(x0+x1)/2,(z0+z1)/2,len/2+1.6,u=>{
    if(!strikes(u))return;const s=Math.max(0,Math.min(1,((u.x-x0)*(x1-x0)+(u.z-z0)*(z1-z0))/(len*len)));if(s>=at)return;
    const reach=u.r*.8+F.body;if(Math.hypot(x0+(x1-x0)*s-u.x,z0+(z1-z0)*s-u.z)>reach)return;const y=y0+(y1-y0)*s,rider=unitCombatRole(u)==='mounted';if(y<u.y-.1||y>u.y+(rider?F.rider:bodyTall(u)))return;if(way?.ox!==undefined&&arrowStopped(g,u,way.ox,way.oz!,p.vx!,p.vy!,p.vz!)){stopped=true;at=s;hit=undefined;return;}stopped=false;at=s;hit=u;});
   const mark=p.target?.kind==='building'&&p.target.hp>0?p.target:undefined,near=way?.blocks??[];
   for(const b of mark?[mark,...near]:near){if(b.hp<=0||b.team===p.team&&b.type==='gate')continue;for(let s=0;s<=1;s+=.25){if(s>=at)break;const x=x0+(x1-x0)*s,z=z0+(z1-z0)*s,y=y0+(y1-y0)*s;if(inFoot(b,x,z,b===mark?.35:0)&&y<b.y+(WALLS.has(b.type)?F.wallTall:F.houseTall)){at=s;hit=b;stopped=false;break;}}}
  }
  // people aboard stand crowded on a deck: what comes down over the rail strikes the one it was meant for, or whoever is beside him, or the planks
  if(p.dmg>0&&at>1&&g.state.boats?.length){const o=overDeck(g,p,x0,y0,z0,x1,y1,z1);if(o){if(o.hit)return{done:true,hit:o.hit};return{done:true};}}
  const s=Math.min(1,at);p.x=x0+(x1-x0)*s;p.y=y0+(y1-y0)*s;p.z=z0+(z1-z0)*s;p.vy-=F.gravity*h;
  if(stopped)return{done:true};
  if(hit)return hit.kind==='building'&&hit.team===p.team?{done:true}:{done:true,hit};if(p.y<=g.height(p.x,p.z)+.02||p.life<=0)return{done:true};
 }
 return{done:false};
}
