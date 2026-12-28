import type {Game} from './sim';
import type {Building,Unit} from './types';
import {formationOf,unitCombatRole,type FormationGroup} from './combatDoctrine';
import {HORSE_ROOM,companySlots,FORMATION_PROFILES,rotateSlot,type Slot} from './formations';
import {isLeaving,isRouted} from './battleState';
import {eachNear} from './strike';
import {taskOf} from './fieldCommand';
import {byHand} from './fighterHands';
import {hurried} from './looseBody';
import {stageOf} from './company/breaking';
import {combatLevel} from './warfare';
import {fighter,nerveOf,strength} from './battle';

/** Ranks that hold, for every people. A company has one front that walks, turns, charges and presses as a body; each has a place in it,
 * goes back to it, and whoever stands behind steps into the place of the fallen. Practice and years of fighting decide how strictly.
 * Nothing here is saved: after a load the ranks are read again from where people stand. */
export const HOLD_RULES={tickSeconds:.2,/** a company smaller than this is only some people */least:4,
 /** how well someone keeps rank: raw, drilled, for each step of experience */raw:.3,drill:.4,each:.07,
 /** how far from the own place someone goes for a foe: the practised and the raw; the ends of a line may close round a shorter one */leash:1.1,rawLeash:4,endLeash:3.5,
 /** nerve below which rank is lost, for the raw */unsteady:.5,/** someone who has left the ranks is his own man this long */looseSeconds:7,/** a raw man runs after those who flee, this often a second */chase:.35,
 /** the front has met the foe */contact:2.2,/** a foe this near and the front looks to them */near:15,/** metres a second a front gives or wins */push:.7,give:.35,/** and one that gives ground on purpose */yield:1.3,
 /** radians a second a company turns: raw and drilled; and with the enemy upon it */turn:.45,drilledTurn:1.3,pressedTurn:.3,/** how strongly each is drawn to the own place */draw:1.1,catchUp:1.35,/** falling in before a march takes no longer than this */formSeconds:2.5,/** the player's people start sooner */ownSeconds:1.1,/** how strongly the body follows its guide */follow:.1,/** the guide waits when people are this far out of place */waitMeters:3.2,
 /** ranks behind that still help the front man */support:3,/** ranks that reach nobody for this long let their people go, for so long */stuckSeconds:7,freeSeconds:9} as const;
const R=HOLD_RULES;
type P={x:number;z:number};
/** Open order has no places to keep, and a column on the road winds with it. */
const holds=(gr:FormationGroup)=>gr.kind!=='loose'&&gr.kind!=='column';
type Body={group:FormationGroup;kind:string;at:number;x:number;z:number;facing:number;vx:number;vz:number;slots:Slot[];place:Map<number,number>;fore:number;members:Unit[];phase:'form'|'march'|'fight'|'rest';/** the way they were told to look, and when */final:number;since:number;guide?:number;/** nobody is bound to a place until then */free:number;touched:number;metAt:number;wait:number;off:number;keep:number;press:number;/** lowest and highest side place of each rank */ends:Set<number>};
const bodies=new WeakMap<FormationGroup,Body>(),clocks=new WeakMap<Game,number>(),away=new WeakMap<Unit,number>();
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v)),turnTo=(from:number,to:number,most:number)=>{const d=Math.atan2(Math.sin(to-from),Math.cos(to-from));return from+clamp(d,-most,most);};
const behind=(u:Unit)=>u.range>=8||u.type==='leader'||u.type==='warden';
/** 0..1: how strictly this one keeps rank. */
export const keeps=(u:Unit)=>clamp(R.raw+R.drill*(u.discipline??0)+R.each*combatLevel(u),0,1);
const loose=(g:Game,u:Unit)=>(away.get(u)??-1)>g.state.time&&(away.get(u)??-1)<=g.state.time+R.looseSeconds;
const belongs=(g:Game,u:Unit)=>!u.wallStand&&fighter(u)&&!isRouted(u)&&!isLeaving(u)&&!u.withdraw&&u.hp>u.maxHp*.2&&!byHand(g,u)&&!taskOf(u)&&!u.boat&&['move','attackmove','attack','hold'].includes(u.order);
const spot=(b:Body,i:number):P=>{const o=rotateSlot(b.slots[i],b.facing);return{x:b.x+o.ox,z:b.z+o.oz};};
const bodyOf=(g:Game,u:Unit):Body|undefined=>{const gr=formationOf(g,u),b=gr&&bodies.get(gr);return b&&holds(b.group)&&g.state.time>=b.at&&g.state.time-b.at<1&&g.state.time>=b.free&&!u.rout&&b.place.has(u.id)&&!loose(g,u)?b:undefined;};
/** The place of this one in the ranks just now, for panels, tests and pictures. */
export function placeOf(g:Game,u:Unit):P|undefined{const b=bodyOf(g,u);return b&&spot(b,b.place.get(u.id)!);}
/** How well the company of this one stands, 0..1: the mean distance from the own place. */
export function facingOfRanks(group:FormationGroup){return bodies.get(group)?.facing;}
export function dressing(group:FormationGroup):number|undefined{const b=bodies.get(group);return b&&clamp(1.12-b.off/(FORMATION_PROFILES[group.kind].spacing*1.6),0,1);}

/** A company of riders stands wider. */
const room=(l:readonly Unit[])=>l.filter(u=>unitCombatRole(u)==='mounted').length*2>l.length?HORSE_ROOM:1;
function dress(b:Body){
 const fore=b.members.filter(u=>!behind(u)),back=b.members.filter(behind),old=b.slots,was=new Map(b.place),here=new Set(b.members.map(u=>u.id)),gone=[...was].filter(([id])=>!here.has(id)).map(([,i])=>old[i]).filter(Boolean);
 b.slots=companySlots(b.group.kind,fore.length,back.length,b.group.id,room(b.members));b.place=new Map();
 // Where each stood in the ranks until now; newcomers count from where they really stand.
 const stood=(u:Unit):Slot=>{const i=was.get(u.id);if(i!==undefined&&old[i])return old[i];const dx=u.x-b.x,dz=u.z-b.z,s=Math.sin(b.facing),c=Math.cos(b.facing);return{ox:dx*c-dz*s,oz:dx*s+dz*c};};
 // Shooters are dressed as a body of their own behind the foot.
 const fill=(list:Unit[],from:number)=>{
  const rows=new Map<number,number[]>();for(let i=from;i<from+list.length;i++){const k=Math.round(b.slots[i].oz*10),l=rows.get(k);if(l)l.push(i);else rows.set(k,[i]);}
  let left=list.map(u=>({u,s:stood(u)}));
  for(const k of [...rows.keys()].sort((p,q)=>q-p)){
   // The rank keeps its people; a gap in it is filled from the rank behind, by whoever stands nearest behind the fallen.
   const row=rows.get(k)!,near=(s:Slot)=>gone.length?Math.min(...gone.map(o=>Math.abs(o.ox-s.ox))):0;left.sort((p,q)=>Math.round((q.s.oz-p.s.oz)*2)||near(p.s)-near(q.s)||p.u.id-q.u.id);
   const take=left.slice(0,row.length).sort((p,q)=>p.s.ox-q.s.ox||p.u.id-q.u.id);left=left.slice(row.length);row.sort((p,q)=>b.slots[p].ox-b.slots[q].ox);take.forEach((t,i)=>b.place.set(t.u.id,row[i]));
  }
 };
 fill(fore,0);fill(back,fore.length);b.fore=fore.length;
 b.ends=new Set();const rows=new Map<number,number[]>();for(let i=0;i<b.fore;i++){const k=Math.round(b.slots[i].oz*10),l=rows.get(k);if(l)l.push(i);else rows.set(k,[i]);}
 for(const l of rows.values()){l.sort((p,q)=>b.slots[p].ox-b.slots[q].ox);b.ends.add(l[0]);b.ends.add(l[l.length-1]);}
}
/** Several times a second: who is still in the ranks, where the front is, and whether it presses or gives. */
export function tickRanks(g:Game,dt:number){
 const groups=g.state.formations;if(!g.state.combatDoctrine?.formations||!groups?.length)return;
 const acc=(clocks.get(g)??0)+dt;if(acc<R.tickSeconds){clocks.set(g,acc);return;}clocks.set(g,0);
 const byId=new Map<number,Unit>();for(const u of g.state.units)if(fighter(u))byId.set(u.id,u);
 for(const gr of groups){
  if(!holds(gr)){bodies.delete(gr);continue;}
  const members:Unit[]=[];for(const id of gr.memberIds){const u=byId.get(id);if(u&&u.team===gr.team&&belongs(g,u)&&!loose(g,u))members.push(u);}
  if(members.length<R.least){bodies.delete(gr);continue;}
  let b=bodies.get(gr);const now=g.state.time;
  if(!b||now-b.at>1||now<b.at){
   b={group:gr,kind:gr.kind,at:now,x:0,z:0,facing:gr.facing,final:gr.facing,since:now,vx:0,vz:0,slots:[],place:new Map(),fore:0,members,phase:'rest',free:-1,touched:-1e9,metAt:now,wait:1,off:0,keep:0,press:0,ends:new Set()};
   let x=0,z=0;for(const u of members){x+=u.x;z+=u.z;}
   const order=[...members].sort((p,q)=>Number(behind(p))-Number(behind(q))||gr.memberIds.indexOf(p.id)-gr.memberIds.indexOf(q.id));b.slots=companySlots(gr.kind,members.filter(u=>!behind(u)).length,members.filter(behind).length,gr.id,room(members));order.forEach((u,i)=>b!.place.set(u.id,i));b.fore=0;dress(b);
   let ox=0,oz=0;for(const s of b.slots){const o=rotateSlot(s,b.facing);ox+=o.ox;oz+=o.oz;}b.x=(x-ox)/members.length;b.z=(z-oz)/members.length;bodies.set(gr,b);
  }else{
   const same=b.members.length===members.length&&b.members.every((u,i)=>u===members[i]);b.members=members;if(!same||b.kind!==gr.kind){b.kind=gr.kind;dress(b);}
  }
  if(gr.front!==undefined)b.final=gr.front;b.at=now;let off=0,keep=0,n=0;for(const u of members){const p=spot(b,b.place.get(u.id)!);keep+=keeps(u);if(b.phase==='fight'&&behind(u)&&b.fore)continue;n++;off+=Math.min(9,Math.hypot(u.x-p.x,u.z-p.z));}
  b.off=off/Math.max(1,n);b.keep=keep/members.length;b.wait=clamp(1.25-b.off/R.waitMeters,.5,1);
  lead(g,b,acc);
 }
}
/** Where the front goes next. */
function lead(g:Game,b:Body,dt:number){
 const fx=Math.sin(b.facing),fz=Math.cos(b.facing),front=b.members.filter(u=>b.place.get(u.id)!<b.fore),wide=Math.max(3,...b.slots.slice(0,b.fore).map(s=>Math.abs(s.ox)));
 // The nearest foe before the front, how many there are, and what stands against what.
 let ahead=Infinity,them=0,sx=0,sz=0,seen=0,touch=0;
 eachNear(g,b.x,b.z,Math.min(38,wide+R.near),(o)=>{
  if(o.team===b.group.team||!fighter(o)||isLeaving(o)||!g.isFoe(b.group.team,o.team))return;
  const dx=o.x-b.x,dz=o.z-b.z,on=dx*fx+dz*fz,side=dx*fz-dz*fx;seen++;if(Math.abs(side)<wide+3&&on>-4){sx+=dx;sz+=dz;}
  if(Math.abs(side)<wide+2&&on>-3){ahead=Math.min(ahead,on);if(on<6)them+=strength(o)*(.5+.5*nerveOf(o));}
 });
 for(const u of front)if(u.target?.kind==='unit'&&Math.hypot(u.target.x-u.x,u.target.z-u.z)<=u.range+u.target.r+1)touch++;
 const going=b.members.filter(u=>u.order==='move'||u.order==='attackmove'),leaving=going.filter(u=>u.order==='move').length>b.members.length/2;
 if(g.state.time<b.free){refound(b);return;}
 const met=!leaving&&seen>0&&(touch>0||ahead<R.contact+2.5||b.members.some(u=>u.order==='attack')&&ahead<R.near);
 if(met){
  if(b.phase!=='fight'){b.phase='fight';b.guide=undefined;b.press=0;b.metAt=g.state.time;}
  // The whole front turns to where they are, slowly once it is in it.
  const on=b.members.filter(u=>u.order==='attack'||u.order==='attackmove').length*2>=b.members.length,drill=on||seen*4>=b.members.length?clamp(b.keep,0,1):-1,want=sx||sz?Math.atan2(sx,sz):b.facing;if(drill>=0&&Math.abs(Math.atan2(Math.sin(want-b.facing),Math.cos(want-b.facing)))>(touch?.6:.12))b.facing=turnTo(b.facing,want,dt*(touch?R.pressedTurn*drill:R.turn+(R.drilledTurn-R.turn)*drill));
  let v=0;
  if(touch)b.touched=g.state.time;
  // Nobody to come to grips with from these ranks: a wall, a river, a foe who has gone. Then everyone sees for himself for a while.
  if(!touch&&g.state.time-Math.max(b.touched,b.metAt)>R.stuckSeconds){b.free=g.state.time+R.freeSeconds;b.phase='rest';b.vx=b.vz=0;return;}
  // Told to stand, they stand: only a company on the attack goes for the foe.
  if(ahead===Infinity||ahead>R.contact+.3&&!on)v=0;else if(ahead>R.contact+.3){const pace=Math.min(...front.map(u=>g.travelSpeed(u)),9);v=Math.min(pace*b.wait,(ahead-R.contact)/dt);}
  else if(front.length){let us=0;for(const u of front){const s=b.slots[b.place.get(u.id)!];us+=strength(u)*(.5+.5*nerveOf(u))*(s.oz>-R.support*2.2?1:.35);}
   const lean=clamp((us-them)/Math.max(.5,us+them)*2,-1,1);b.press+=(lean-b.press)*Math.min(1,dt);v=b.press>0?b.press*R.push*(ahead<1.2||!on?0:1):b.press*R.give;}
  // Giving ground: step by step, with the face to the enemy.
  if(ahead<9&&stageOf(b.members[0])==='yielding')v=-R.yield*(.6+.4*b.keep);
  b.vx=fx*v;b.vz=fz*v;const x=b.x+b.vx*dt,z=b.z+b.vz*dt;if(g.walkable(x,z)){b.x=x;b.z=z;}else b.vx=b.vz=0;return;
 }
 if(going.length*2>=b.members.length){
  let gx=0,gz=0,x=0,z=0;for(const u of going){gx+=u.tx/going.length;gz+=u.tz/going.length;x+=u.x/going.length;z+=u.z/going.length;}const far=Math.hypot(gx-x,gz-z);
  // First they fall in, looking the way they will go; a few steps away they go straight to their new places.
  if(b.phase==='rest'&&g.state.time-b.since<.5&&far>30&&b.off>3&&seen===0&&!hurried(g,b.members[0])){b.phase='form';b.facing=b.final;refound(b);b.x+=(gx-x)/far*3;b.z+=(gz-z)/far*3;}
  if(b.phase==='form'){if(b.off>1.3&&g.state.time-b.since<(b.members[0].team===0?R.ownSeconds:R.formSeconds)){b.vx=b.vz=0;return;}b.phase='rest';}
  if(far<=12&&b.phase!=='march'){b.facing=b.final;let ox=0,oz=0;for(const u of going){const o=rotateSlot(b.slots[b.place.get(u.id)!],b.facing);ox+=(u.tx-o.ox)/going.length;oz+=(u.tz-o.oz)/going.length;}b.x=ox;b.z=oz;b.vx=b.vz=0;b.guide=undefined;return;}
  // Through a gap, a wood or a street nobody keeps ranks: each by the ordinary way, and they fall in again beyond.
  let shut=0;const hx=Math.sin(b.facing)*4,hz=Math.cos(b.facing)*4;for(const u of b.members){const p=spot(b,b.place.get(u.id)!);if(!g.walkable(p.x,p.z)||!g.walkable(p.x+hx,p.z+hz)||!g.walkable(p.x+hx*2.2,p.z+hz*2.2))shut++;}
  if(shut>b.members.length*.12){b.free=g.state.time+1.5;b.phase='rest';b.vx=b.vz=0;return;}
  // One of the front rank finds the way by the ordinary rules; the rest keep their places by them.
  b.phase='march';let guide=b.members.find(u=>u.id===b.guide&&(u.order==='move'||u.order==='attackmove'));
  // Whoever stands best in the own place leads; a guide who is out of it goes back to it like anyone else.
  const out=(u:Unit)=>{const p=spot(b,b.place.get(u.id)!);return Math.hypot(p.x-u.x,p.z-u.z);};
  let fresh=false;if(!guide||out(guide)>1.6){fresh=true;let low=Infinity;for(const u of going){const q=out(u)+b.place.get(u.id)!*.05;if(q<low){low=q;guide=u;}}b.guide=guide!.id;}
  const u=guide!,v=Math.hypot(u.vx,u.vz),d=Math.hypot(u.tx-u.x,u.tz-u.z);
  const way=Math.atan2(u.vx,u.vz),aside=Math.abs(Math.atan2(Math.sin(way-b.final),Math.cos(way-b.final)));
  // Moving a little aside they keep their front; only round a corner does the company wheel.
  if(d>7&&v>.4)b.facing=turnTo(b.facing,aside<.9?b.final:way,dt*(R.turn+(R.drilledTurn-R.turn)*b.keep));
  else if(d<=7)b.facing=turnTo(b.facing,b.final,dt*R.drilledTurn);
  const o=rotateSlot(b.slots[b.place.get(u.id)!],b.facing),keep=b.guide;
  // The body is where its people are, drawn a little toward the guide: one man out of his place must not hold back all the rest.
  refound(b);b.guide=keep;b.x+=(u.x-o.ox-b.x)*R.follow;b.z+=(u.z-o.oz-b.z)*R.follow;
  // A new guide has walked at the pace of the ranks until now; what counts is the pace he can go.
  const pace=fresh&&v>.2?g.travelSpeed(u)*b.wait/v:1;b.vx=v>.2?u.vx*pace:0;b.vz=v>.2?u.vz*pace:0;return;
 }
 b.phase='rest';b.guide=undefined;b.vx=b.vz=0;
 // At rest they turn to the way they were told to look.
 b.facing=turnTo(b.facing,b.final,dt*R.drilledTurn);for(const u of b.members)if(u.order==='hold'&&!u.target)u.facing=turnTo(u.facing,b.facing,dt*3);
}
/** The front is where its people are. */
function refound(b:Body){let x=0,z=0,ox=0,oz=0;for(const u of b.members){const o=rotateSlot(b.slots[b.place.get(u.id)!],b.facing);x+=u.x;z+=u.z;ox+=o.ox;oz+=o.oz;}const n=b.members.length;b.x=(x-ox)/n;b.z=(z-oz)/n;b.vx=b.vz=0;b.guide=undefined;}
/** One step toward the own place: with the body, and across to where one belongs. False when the ground does not let them. */
function toPlace(g:Game,u:Unit,b:Body,dt:number,face=true):boolean{
 const p=spot(b,b.place.get(u.id)!),since=b.phase==='march'?g.state.time-b.at:0,dx=p.x+b.vx*since-u.x,dz=p.z+b.vz*since-u.z,d=Math.hypot(dx,dz);let vx=b.vx+dx*R.draw,vz=b.vz+dz*R.draw,v=Math.hypot(vx,vz);
 if(d<.25&&Math.hypot(b.vx,b.vz)<.1){u.vx=u.vz=0;if(face)u.facing=turnTo(u.facing,b.facing,dt*3);return true;}
 const most=g.travelSpeed(u)*(b.phase==='fight'?1:R.catchUp);if(v>most){vx*=most/v;vz*=most/v;v=most;}
 const x=u.x+vx*dt,z=u.z+vz*dt;if(!g.walkable(x,z)&&g.walkable(u.x,u.z)||!g.canStep(u,x,z))return false;
 u.vx=vx;u.vz=vz;u.x=x;u.z=z;u.y=g.travelHeight(x,z);u.stride+=v*dt*3.6;
 // In place they look where the company looks; far out of it they look where they walk.
 u.facing=turnTo(u.facing,d>2.5&&b.phase!=='fight'?Math.atan2(vx,vz):b.facing,dt*6);return true;
}
/** On the way: true when this step was taken in the ranks, undefined when they must find their own way. */
export function marchInRanks(g:Game,u:Unit,dt:number):boolean|undefined{
 if(u.order!=='move'&&u.order!=='attackmove')return undefined;const b=bodyOf(g,u);if(!b||b.phase==='rest'||b.guide===u.id||u.haulage)return undefined;
 // The last steps are to the place they were given, and nobody is dragged over ground that is not open.
 if(b.phase==='march'){const guide=b.members.find(m=>m.id===b.guide);if(!guide||Math.hypot(guide.tx-guide.x,guide.tz-guide.z)<2.5)return undefined;}
 const p=spot(b,b.place.get(u.id)!);if(Math.hypot(p.x-u.x,p.z-u.z)>16)return undefined;
 return toPlace(g,u,b,dt)?false:undefined;
}
/** The guide goes no faster than the ranks can follow. */
export function guidePace(g:Game,u:Unit):number{const b=bodyOf(g,u);return b&&b.phase==='march'&&b.guide===u.id&&!hurried(g,u)?b.wait:b?.guide===u.id?Math.max(.6,b.wait):1;}
/** Is this foe too far from the own place to go for? The practised stay; the raw are drawn out, and lose their ranks by it. */
function outOfPlace(b:Body,u:Unit,t:P,reach:number){const i=b.place.get(u.id)!,p=spot(b,i),k=keeps(u);return Math.hypot(t.x-p.x,t.z-p.z)-reach>R.rawLeash+(R.leash-R.rawLeash)*k+(b.ends.has(i)?R.endLeash:0);}
/** In the fight: true when the ranks decided this moment. Whoever has a foe in reach strikes by the ordinary rules. */
export function fightInRanks(g:Game,u:Unit,t:Unit|Building,d:number,dt:number):boolean{
 if(t.kind!=='unit'||unitCombatRole(u)==='artillery'||unitCombatRole(u)==='mounted')return false; // riders keep ranks until they strike, then each rides
 const b=bodyOf(g,u);if(!b||b.phase!=='fight')return false;const k=keeps(u);
 if(nerveOf(u)<R.unsteady*(1-k)||isRouted(t)&&d>u.range+1&&Math.random()<R.chase*(1-k)**2*dt){away.set(u,g.state.time+R.looseSeconds);return false;}
 const reach=u.range+t.r+.35;if(d<=reach)return false;
 if(!outOfPlace(b,u,t,reach))return false;
 // Somebody in reach of the place is worth more than the one farther off.
 const other=g.acquireTarget(u,u.range+1.2);if(other&&other!==t&&other.kind==='unit'){u.target=other;return false;}
 return toPlace(g,u,b,dt);
}
/** Standing: back to the own place when pushed out of it, and out of it only for those who come close. */
export function standInRanks(g:Game,u:Unit,dt:number):boolean{
 if(u.standingGuard||u.escortId!==undefined)return false;const b=bodyOf(g,u);if(!b)return false;const p=spot(b,b.place.get(u.id)!),d=Math.hypot(p.x-u.x,p.z-u.z);
 if(b.phase!=='fight'&&d<.7||d>16)return false;const foe=g.acquireTarget(u,u.range+1);if(foe&&d<R.rawLeash)return false;
 return toPlace(g,u,b,dt)&&d>.4;
}
/** How many stand close behind this one and lean in. */
export function backing(g:Game,u:Unit):number{
 const b=bodyOf(g,u);if(!b||b.off>3)return 0;const s=b.slots[b.place.get(u.id)!];let n=0;const gap=FORMATION_PROFILES[b.group.kind].spacing;
 for(const m of b.members){const i=b.place.get(m.id)!;if(i>=b.fore||m===u)continue;const o=b.slots[i],back=s.oz-o.oz;if(back>.1&&back<=R.support*gap*1.05&&Math.abs(o.ox-s.ox)<gap*.6+back*.1)n++;}
 return Math.min(R.support,n);
}
/** Whether the front of this one's company drives the enemy (up to 1) or is driven (down to -1). */
export function pressOf(g:Game,u:Unit):number{const b=bodyOf(g,u);return b&&b.phase==='fight'&&g.state.time-b.touched<2?b.press:0;}
/** Spears in their ranks, looking at the enemy and not running. */
export function braced(g:Game,u:Unit):boolean{const b=bodyOf(g,u);return !!b&&unitCombatRole(u)==='spear'&&b.group.kind!=='wedge'&&b.off<1.8&&Math.hypot(u.vx,u.vz)<3;}
/** Neighbours at both sides: nobody comes at them but from the front. */
export function covered(g:Game,u:Unit):boolean{
 const b=bodyOf(g,u);if(!b||b.off>2.2)return false;const rx=Math.cos(b.facing),rz=-Math.sin(b.facing),gap=FORMATION_PROFILES[b.group.kind].spacing*1.5;let left=false,right=false;
 eachNear(g,u.x,u.z,gap,o=>{if(o===u||o.team!==u.team||isLeaving(o)||!fighter(o))return;const s=(o.x-u.x)*rx+(o.z-u.z)*rz;if(s>.6)right=true;else if(s<-.6)left=true;});return left&&right;
}
/** Is this one at the head of a wedge that is going forward? */
export function atTip(g:Game,u:Unit):boolean{const b=bodyOf(g,u);return !!b&&b.group.kind==='wedge'&&b.off<2.6&&b.press>-.2&&b.slots[b.place.get(u.id)!].oz>-5;}
