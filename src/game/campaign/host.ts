/** A host goes as one body under one mind. It gathers outside its own town, marches by stages with the head waiting for the tail, halts in sight of the mark, looks at what stands
 *  against it, and storms together. Whoever leads it weighs the whole host against all that stands there; no handful of men sends the rest home.
 *  One rule for every people. Called once a second for a live campaign (rivalInvasion.ts); the orders themselves are the ordinary ones. */
import {causeOf} from './cause';
import {LADDER_WOOD,stormWall,timberNear} from '../wallTop';
import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {fighter,isLeaving,oddsInSight,strength,withdrawFighters,orderAssault} from '../battle';
import {assignFormation,disbandFormation,formationOf} from '../combatDoctrine';
import {findPath} from '../navigation';
import {walkSlopeGrid} from '../walkSlope';
import {isDependent} from '../settlement';
import {commandsInField,governsItself} from '../warLead';
import {rulerOf} from '../rulersRuntime';
import {WALL_TYPES} from '../approach';
import type {TownGoal} from '../townGoal';
import type {InvasionCampaign} from '../rivalInvasion';
import {crewEngines,crewIds,studyTown} from '../siege/means';
import {TACTICS,PLAN_WORDS,choosePlan,sightOf,wingOf,wingPlace,type SiegePlan} from './tactics';

export const HOST={/** the first meeting place, out of its own town */outside:34,/** metres of one stage of the march */stage:46,/** how close is together */together:20,/** share that must be up before the head goes on */up:.75,
 gatherSeconds:80,waitSeconds:30,/** halts this far from an open town's hall, or from the wall */halt:52,fromWall:24,haltSeconds:25,
 /** sees a fight coming at */sight:42,/** the whole host against all in sight: below this it breaks off (a bold ruler later, a careful one sooner) */breakOff:.38,breakSeconds:8,/** and it does not even begin */begin:.5,
 /** a defender goes out to meet a host when this much stronger */sally:1.3,sallyMetres:150,seenMetres:230,sallyLeast:5,/** those who stray are called back this often */call:4} as const;
type P={x:number;z:number};
export type HostStage='gather'|'march'|'halt'|'storm';
const dist=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z),mid=(l:number[])=>l.sort((a,b)=>a-b)[l.length>>1]??0;
/** Where the host stands: the middle man, so that a straggler does not pull it about. */
export const heartOfHost=(l:readonly Unit[]):P=>({x:mid(l.map(u=>u.x)),z:mid(l.map(u=>u.z))});
export const ofHost=(g:Game,c:InvasionCampaign)=>{const ids=new Set(c.armyIds);return g.state.units.filter(u=>ids.has(u.id)&&u.hp>0&&u.team===c.team&&!u.prisoner);};
type Way={key:string;pts:P[]};
const ways=new WeakMap<Game,Map<number,Way>>();
/** The way there in stages, over the ground people really walk. Worked out once, again after a reload or when it is lost. */
const wayOf=(g:Game,c:InvasionCampaign,from:P,to:P)=>stagesOf(g,c.id,from,to);
export function stagesOf(g:Game,who:number,from:P,to:P):P[]{
 let m=ways.get(g);if(!m)ways.set(g,m=new Map());const key=`${Math.round(to.x/12)}|${Math.round(to.z/12)}`,old=m.get(who);if(old?.key===key)return old.pts;
 const W=g.walkW,half=g.world.size/2,cell=g.world.size/W,cl=(n:number)=>Math.max(0,Math.min(W-1,n)),at=(p:P)=>{const x=cl(Math.floor((p.x+half)/cell)),z=cl(Math.floor((p.z+half)/cell));if(g.walk[z*W+x])return z*W+x;
  for(let r=1;r<=8;r++)for(let dz=-r;dz<=r;dz++)for(let dx=-r;dx<=r;dx++){const i=cl(z+dz)*W+cl(x+dx);if(g.walk[i])return i;}return -1;};
 const a=at(from),b=at(to),path=a<0||b<0?null:findPath(g.walk,W,a,b,140000,walkSlopeGrid(g,W)),pts:P[]=[];
 if(path){let run=0,was=from;for(const i of path){const p={x:-half+((i%W)+.5)*cell,z:-half+(Math.floor(i/W)+.5)*cell};run+=dist(was,p);was=p;if(run>=HOST.stage){pts.push(p);run=0;}}}
 pts.push({x:to.x,z:to.z});for(const id of m.keys())if(!g.state.rivalInvasion?.campaigns.some(x=>x.id===id&&(x.phase==='marching'||x.phase==='siege'))&&!g.state.reliefs?.some(r=>r.id===id))m.delete(id);m.set(who,{key,pts});return pts;
}
const busyFighting=(u:Unit)=>u.order==='attack'&&!!u.target&&u.target.hp>0;
/** Really at blows: a foe behind a shut wall, or the wall itself, does not hold a man who is wanted elsewhere. */
const atBlows=(g:Game,u:Unit)=>busyFighting(u)&&u.target!.kind==='unit'&&(dist(u,u.target!)<4||g.workBoard.connected(g,u.x,u.z,u.target!.x,u.target!.z)&&dist(u,u.target!)<HOST.sight);
/** Places in ranks, looking at `face`: those who strike in front, those who shoot behind them. The order never depends on where a man stands, so nobody swaps places while the host waits. */
export function ranks(men:readonly Unit[],at:P,face:P,abreast:number):Map<number,P>{
 const l=dist(face,at)||1,fx=(face.x-at.x)/l,fz=(face.z-at.z)/l,row=[...men].sort((a,b)=>Number(a.range>=8)-Number(b.range>=8)||a.id-b.id),cols=Math.max(1,Math.min(Math.max(abreast,Math.ceil(row.length/12)),row.length)),mid=(Math.ceil(row.length/cols)-1)/2,out=new Map<number,P>();
 row.forEach((u,i)=>{const r=Math.floor(i/cols),here=Math.min(cols,row.length-r*cols),side=(i%cols-(here-1)/2)*RANK.gap,back=(r-mid)*RANK.deep;out.set(u.id,{x:at.x-fz*side-fx*back,z:at.z+fx*side-fz*back});});return out;
}
export const RANK={gap:1.7,deep:2,/** on the road */road:5,/** before the enemy: two ranks, three for a great host */line:22} as const;
export const battleLine=(n:number)=>n<=8?n:Math.min(RANK.line,Math.ceil(n/(n>30?3:2)));
/** Everyone to a place of their own round one spot, in ranks if they are to look somewhere. Those trading blows finish first. */
export function sendAll(g:Game,men:readonly Unit[],to:P,order:'move'|'attackmove',why:string,face?:P,abreast:number=RANK.road){
 const list=men.filter(u=>!atBlows(g,u)&&u.carry<=0);if(!list.length)return;const drawn=face&&dist(face,to)>1?ranks(men,to,face,abreast):undefined,slots=drawn?list.map(u=>{const p=drawn.get(u.id)!;return{ox:p.x-to.x,oz:p.z-to.z};}):g.slotOffsets([...list],to.x,to.z);
 list.forEach((u,i)=>{const p=g.nearestWalk(u,to.x+(slots[i]?.ox??0),to.z+(slots[i]?.oz??0))??to;if(dist(u,p)<2.5&&(u.order==='hold'||u.order==='idle'))return;
  if((u.order===order)&&Math.hypot(u.tx-p.x,u.tz-p.z)<3)return;
  u.target=null;u.node=null;u.job=null;u.pillage=-1;u.jobLock=true;u.stationOnArrival=true;u.order=order;u.tx=p.x;u.tz=p.z;u.attackDestination=order==='attackmove'?{x:p.x,z:p.z}:null;u.workReason=why;g.invalidateRoute(u);});
}
/** Who stands against them near this place, armed or striking. */
export const against=(g:Game,team:number,at:P,r:number)=>g.state.units.filter(o=>o.team!==team&&(fighter(o)||o.type==='worker'&&o.order==='attack'&&!o.prisoner&&o.hp>0)&&!isLeaving(o)&&g.isFoe(team,o.team)&&dist(o,at)<=r);
const bold=(g:Game,team:number)=>(rulerOf(g,team)?.ruler?.traits.boldness??50)/100;
/** All go in at once. The trained keep ranks, bows behind; the levy goes with them. */
function storm(g:Game,c:InvasionCampaign,men:readonly Unit[],hall:Building,goal:TownGoal){
 const regulars=men.filter(u=>u.type!=='worker'||(u.combatXP||0)>=10),far=regulars.filter(u=>u.range>5).length,slots=regulars.length>=4?assignFormation(g,[...regulars],hall.x,hall.z,false,far*3>=regulars.length?'line':'shieldWall'):undefined;
 for(const u of men){const s=slots?.[regulars.indexOf(u)],p=s?{x:hall.x+s.ox,z:hall.z+s.oz}:hall;goIn(g,u,hall,goal,p);}
 c.stormAt=g.state.time;overTheWall(g,men,hall);
}
/** The way in is shut: those on foot take ladders to the stretch nearest to them, as the player's soldiers do; the bows cover them. Whoever has no timber, or too few people, breaks in as before. */
function overTheWall(g:Game,men:readonly Unit[],hall:Building):boolean{
 const t=g.tribe(men[0]?.team??-1);if(!t||t.age<1||!men.length||t.wood<LADDER_WOOD&&!timberNear(g,men[0]).length)return false;const foot=men.filter(u=>u.range<8&&u.type!=='cavalry'&&u.type!=='tank'&&!u.boat&&!u.prisoner&&u.hp>0);if(foot.length<8)return false;
 const at=heartOfHost([...foot]),door=g.interactionSpot(foot[0],hall);if(door&&g.workBoard.connected(g,at.x,at.z,door.x,door.z))return false;
 const wall=wallsRound(g,hall).filter(b=>b.type==='palisade'||b.type==='stonewall').sort((a,b)=>dist(a,at)-dist(b,at))[0];if(!wall||dist(wall,at)>70)return false;
 const goals=new Map(men.map(u=>[u.id,u.townGoal]));const n=stormWall(g,men.filter(u=>!busyFighting(u)),wall);for(const u of men)if(goals.get(u.id))u.townGoal=goals.get(u.id);return n>0;
}
function goIn(g:Game,u:Unit,hall:Building,goal:TownGoal,p:P){
 u.townGoal=goal;u.pillage=hall.team;u.returnAfterCombat=true;u.jobLock=true;u.stationOnArrival=undefined;u.node=null;if(busyFighting(u))return;
 u.target=null;u.order='attackmove';u.tx=p.x;u.tz=p.z;u.attackDestination={x:p.x,z:p.z};u.workReason='Storming the town';g.invalidateRoute(u);
}
export const wallsRound=(g:Game,hall:Building,r=90)=>g.state.buildings.filter(b=>b.team===hall.team&&b.hp>0&&!b.plannedCost&&WALL_TYPES.has(b.type)&&dist(b,hall)<=r);
/** Where the host halts: on its own side of the town, out of bowshot of the wall, or a short run from an open hall. */
export function haltPlace(g:Game,hall:Building,from:P):P{
 const a=Math.atan2(from.x-hall.x,from.z-hall.z),out=(w:P)=>(w.x-hall.x)*Math.sin(a)+(w.z-hall.z)*Math.cos(a),walls=wallsRound(g,hall),r=Math.max(HOST.halt,walls.length?Math.max(...walls.map(out))+HOST.fromWall:0);
 for(const turn of [0,.35,-.35,.7,-.7,1.1,-1.1])for(const k of [r,r+8,r-8]){const x=hall.x+Math.sin(a+turn)*k,z=hall.z+Math.cos(a+turn)*k;if(g.walkable(x,z)&&g.workBoard.connected(g,from.x,from.z,x,z))return{x,z};}
 return{x:hall.x+Math.sin(a)*r,z:hall.z+Math.cos(a)*r};
}
/** Can people walk to this town at all? Shut gates and walls are no sea: it is enough to reach the ground before them. */
export function townInReach(g:Game,from:P,hall:Building,door:P|null|undefined):boolean{
 if(door&&g.workBoard.connected(g,from.x,from.z,door.x,door.z))return true;const h=haltPlace(g,hall,from);return g.walkable(h.x,h.z)&&g.workBoard.connected(g,from.x,from.z,h.x,h.z);
}
/** A host that goes by ship is led by its captains until it has landed: 'sea' while any of its ships is still under way with people aboard, then the beach; null for a host on foot. */
function crossing(g:Game,c:InvasionCampaign,men:readonly Unit[]):'sea'|P|null{
 const ids=new Set(men.map(u=>u.cameBy).filter((n):n is number=>n!==undefined));if(!ids.size)return null;
 if((g.state.boats??[]).some(b=>ids.has(b.id)&&b.hp>0&&b.war?.kind==='land'&&men.some(u=>u.boat?.id===b.id)))return 'sea';
 const ashore=men.filter(u=>!u.boat&&u.cameBy!==undefined);return ashore.length?heartOfHost(ashore):'sea';
}
export type HostNews='marching'|'arrived'|'broken'|'tooStrong';
export type HostHelp={/** at the halt: true while the host should wait before the walls for its means */waits?:(men:Unit[],camp:P)=>boolean;goal:TownGoal};
/** The ring: everybody at a post of their own round the town, close enough to stop whoever comes out. */
function ring(g:Game,men:readonly Unit[],hall:Building,r:number){
 men.forEach((u,i)=>{if(atBlows(g,u))return;const a=i/men.length*Math.PI*2,x=hall.x+Math.sin(a)*r,z=hall.z+Math.cos(a)*r;if(dist(u,{x,z})<9){if(u.order!=='hold')u.order='hold';return;}const p=g.nearestWalk(u,x,z);if(!p||u.order==='move'&&Math.hypot(u.tx-p.x,u.tz-p.z)<4)return;
  u.target=null;u.node=null;u.pillage=-1;u.jobLock=true;u.stationOnArrival=true;u.order='move';u.tx=p.x;u.tz=p.z;u.attackDestination=null;u.workReason='Shutting the town in';g.invalidateRoute(u);});
}
const wings=new WeakMap<Game,Map<number,{at:number;ids:Set<number>;side:number}>>();
/** Carry out the general's plan before the town. True while the host should not storm yet. */
function carryPlan(g:Game,c:InvasionCampaign,hall:Building,free:readonly Unit[],there:readonly Unit[],goal:TownGoal,r:number):boolean{
 const now=g.state.time,since=now-(c.planAt??now),camp=c.camp!;
 switch(c.plan){
  case 'night':return !g.isNight()&&since<TACTICS.dark+20;
  case 'ring':{ring(g,free,hall,r);const out=there.filter(o=>dist(o,hall)>r-14);if(out.length>=4){const at=heartOfHost(out);sendAll(g,free.filter(u=>dist(u,at)<60),at,'attackmove','Throwing them back');}return since<TACTICS.ringSeconds;}
  case 'lure':{
   const a=Math.atan2(camp.x-hall.x,camp.z-hall.z),back={x:camp.x+Math.sin(a)*TACTICS.lureBack,z:camp.z+Math.cos(a)*TACTICS.lureBack},after=there.filter(o=>dist(o,hall)>r*.8&&dist(o,heartOfHost(free))<55);
   if(after.length>=Math.max(3,there.length*.3)){const at=heartOfHost(after);sendAll(g,free,at,'attackmove','Turning on those who came out');return true;}
   sendAll(g,free,back,'move','Drawing back');return since<TACTICS.lureSeconds;}
  case 'feint':{
   if(!c.feint){const n=Math.max(4,Math.floor(free.length*TACTICS.share));c.feint=[...free].sort((a,b)=>Number(b.range>=8)-Number(a.range>=8)||a.id-b.id).slice(0,n).map(u=>u.id);}
   const ids=new Set(c.feint),a=Math.atan2(camp.x-hall.x,camp.z-hall.z)+2.3,far=g.nearestWalk(free[0],hall.x+Math.sin(a)*(r-10),hall.z+Math.cos(a)*(r-10)),party=free.filter(u=>ids.has(u.id));
   // round the town in an arc, out of bowshot, not along the foot of the wall
   const at=party.length?heartOfHost(party):camp,turn=Math.atan2(Math.sin(a-Math.atan2(at.x-hall.x,at.z-hall.z)),Math.cos(a-Math.atan2(at.x-hall.x,at.z-hall.z))),b=a-turn+Math.sign(turn)*.7,step=Math.abs(turn)<=.7?far:{x:hall.x+Math.sin(b)*(r+12),z:hall.z+Math.cos(b)*(r+12)};
   sendAll(g,party,g.walkable(step.x,step.z)?step:far,'move','Going round to the far side');
   const arrived=free.filter(u=>ids.has(u.id)&&dist(u,far)<16).length>=ids.size*.75;if(!arrived)return since<150;c.feintAt??=now;return now-c.feintAt<TACTICS.feintLead;}
  default:return false;
 }
}
/** One second of a host on its way or before a town. */
export function leadHost(g:Game,c:InvasionCampaign,hall:Building,help:HostHelp):HostNews{
 const now=g.state.time,all=ofHost(g,c),men=all.filter(u=>!isLeaving(u)&&u.hp>u.maxHp*.2),home=c.shore??g.campOf(c.team);if(!men.length)return 'broken';
 if(!c.stage||c.stage==='gather'){const at=crossing(g,c,all);if(at==='sea')return 'marching';if(at&&!c.shore){ // ashore: the beach is now their meeting place, and they go on from there as one
   for(const u of all){u.host=c.id;u.massRaidTarget=undefined;const f=formationOf(g,u);if(f)disbandFormation(g,f.id);}c.shore=at;c.camp={x:at.x,z:at.z};c.stage='gather';c.stageAt=now;c.leg=0;}}
 const atEngines=crewIds(g,c.team),free=men.filter(u=>!atEngines.has(u.id));
 if(!c.stage){ // the order to march was just given: first they come together
  c.stage='gather';c.stageAt=now;for(const u of all){u.host=c.id;u.massRaidTarget=undefined;const f=formationOf(g,u);if(f)disbandFormation(g,f.id);}
  const far=heartOfHost(men);if(dist(far,home)>HOST.outside*2.5){c.stage='march';c.camp=far;c.leg=0;return 'marching';} // an older village, its host already on the road
  const pts=wayOf(g,c,home,haltPlace(g,hall,home)),first=pts.find(p=>dist(p,home)>=HOST.outside)??pts[0];c.camp={x:first.x,z:first.z};
 }
 // round a town the middle man of a ring is the town itself: before the walls the host is where its camp is
 const heart=c.stage==='halt'&&c.camp?c.camp:heartOfHost(men),foes=against(g,c.team,heart,HOST.sight),mine=c.stage==='halt'?men:men.filter(u=>dist(u,heart)<=HOST.sight+12),odds=foes.length?oddsInSight(g,g.state.alliedHosts?.length?[...mine,...g.state.units.filter(u=>u.host!==undefined&&u.team!==c.team&&causeOf(g.state,u.host)===c.id&&u.hp>0&&!isLeaving(u)&&dist(u,heart)<=HOST.sight+12)]:mine,heart.x,heart.z,HOST.sight).odds:9;
 // the leader looks at the whole field, not at the corner of it one man stands in
 const line=HOST.breakOff*(1.4-.8*bold(g,c.team));
 if(foes.length>=2&&odds<line){c.badSince??=now;if(now-c.badSince>=HOST.breakSeconds){withdrawFighters(g,men,'judged');return 'broken';}}else c.badSince=undefined;
 const up=(p:P)=>free.length?free.filter(u=>dist(u,p)<=HOST.together).length/free.length:1,since=now-(c.stageAt??now),next=(s:HostStage)=>{c.stage=s;c.stageAt=now;};
 const enemyNear=foes.filter(o=>dist(o,heart)<30&&g.workBoard.connected(g,heart.x,heart.z,o.x,o.z)); // men behind a shut wall are not met in the field
 if(c.stage!=='storm'&&enemyNear.length&&enemyNear.reduce((n,o)=>n+strength(o),0)>.12*mine.reduce((n,u)=>n+strength(u),0)){ // met on the way: the host turns on them together
  // the line meets them in front; if the general has men for it, a wing goes round
  const at=heartOfHost(enemyNear),able=mine.filter(u=>!atEngines.has(u.id));let m=wings.get(g);if(!m)wings.set(g,m=new Map());let w=m.get(c.id);if(!w||now-w.at>40)m.set(c.id,w={at:now,ids:new Set(wingOf(g,c.team,able,enemyNear).map(u=>u.id)),side:c.id%2?1:-1});
  const round=wingPlace(heart,at,w.side),wing=able.filter(u=>w.ids.has(u.id)),there=now-w.at<14&&g.walkable(round.x,round.z)&&!wing.some(u=>dist(u,round)<9);sendAll(g,able.filter(u=>!w.ids.has(u.id)||!there),at,'attackmove','Meeting the enemy in the field');if(there&&wing.length)sendAll(g,wing,round,'move','Going round their side');return 'marching';
 }
 if(c.stage==='gather'){
  sendAll(g,free,c.camp!,'move','Gathering for the war',hall);
  if(up(c.camp!)>=.9||since>HOST.gatherSeconds&&up(c.camp!)>=.4||since>HOST.gatherSeconds*2){next('march');c.leg=0;crewEngines(g,c,hall,men,c.camp!);}return 'marching';
 }
 if(c.stage==='march'){
  const pts=wayOf(g,c,c.camp??heart,haltPlace(g,hall,home));let leg=Math.min(c.leg??0,pts.length-1);
  // after a reload the way is new: take it up where the host stands
  if(dist(heart,pts[leg])>HOST.stage*2.5){leg=pts.reduce((b,p,i)=>dist(p,heart)<dist(pts[b],heart)?i:b,0);}
  const p=pts[leg],here=up(p);
  if(here>=HOST.up||since>HOST.waitSeconds&&here>=.4||since>HOST.waitSeconds*3){if(leg>=pts.length-1){next('halt');c.camp={x:p.x,z:p.z};c.leg=leg;return 'arrived';}leg++;c.stageAt=now;}
  c.leg=leg;sendAll(g,free,pts[leg],'attackmove','On the march',pts[leg+1]??hall,leg>=pts.length-1?battleLine(free.length):RANK.road);return 'marching';
 }
 if(c.stage==='halt'){
  if(!c.plan||c.plan==='storm'||c.plan==='night')sendAll(g,free,c.camp!,'move','Before the town',hall,battleLine(free.length));
  if(!c.plan&&up(c.camp!)<.8&&since<HOST.haltSeconds)return 'arrived';
  // now the town itself is in sight: is it still what the scout said?
  const there=against(g,c.team,hall,60),us=men.reduce((n,u)=>n+strength(u),0),them=there.reduce((n,u)=>n+strength(u),0);
  if(!c.stormAt&&them>0&&us/them<HOST.begin*(1.3-.6*bold(g,c.team))){withdrawFighters(g,men,'judged');return 'tooStrong';}
  if(!c.plan&&free.length){const look=studyTown(g,c.team,hall,men,c.camp!),pick=choosePlan(g,c,men,sightOf(g,hall,men,there,Math.min(700,look.byHand),wallsRound(g,hall).length>=6));c.plan=pick.plan;c.planAt=now;
   if(c.target===0||c.team===0||g.visibleAt(heart.x,heart.z))g.banner(`${c.team===0?'Our host':`${g.tribe(c.team)?.name??'The'}'s host`} ${PLAN_WORDS[c.plan]}.`,8);}
  const hold=free.length>0&&carryPlan(g,c,hall,free,there,help.goal,Math.max(HOST.halt,dist(c.camp!,hall)));
  // a ring does not idle: engines are made meanwhile, and once the wall is open they go in
  if(hold&&c.plan!=='ring')return 'arrived';const wait=!!help.waits?.(men,c.camp!);if(wait)return 'arrived';
  if(hold){const door=g.interactionSpot(free[0],hall);if(!door||!g.workBoard.connected(g,c.camp!.x,c.camp!.z,door.x,door.z))return 'arrived';}
  next('storm');storm(g,c,free.length?free:men,hall,help.goal);return 'arrived';
 }
 // storm: whoever stands about goes back in
 if(Math.floor(now)%HOST.call===0)for(const u of free)if(!busyFighting(u)&&!u.wallStand&&!u.storm&&!u.conflictIntent&&u.carry<=0&&u.order!=='attack'&&u.order!=='attackmove'&&u.order!=='return'&&dist(u,hall)>12)goIn(g,u,hall,help.goal,hall);
 return 'arrived';
}
/** What the threatened people do when a host comes near: the stronger goes out to meet it, the weaker stays behind its walls. The player's own fighters wait for the player. */
export function meetHost(g:Game,c:InvasionCampaign,hall:Building){
 if(!(c.target===0?governsItself(g.state,0):commandsInField(g.state,c.target))||c.stage!=='march'&&c.stage!=='halt')return false;const men=ofHost(g,c).filter(u=>!isLeaving(u));if(men.length<3)return false;
 const heart=heartOfHost(men),d=dist(heart,hall);if(d>HOST.seenMetres)return false;if(c.sallied!==undefined&&g.state.time-c.sallied<20)return false;
 const ours=g.state.units.filter(u=>u.team===c.target&&fighter(u)&&!isLeaving(u)&&!isDependent(g,u)&&!u.boat&&u.hp>u.maxHp*.5&&u.host===undefined&&!u.standingGuard&&u.escortId===undefined&&!u.societyMissionId&&dist(u,hall)<=90);
 const us=ours.reduce((n,u)=>n+strength(u),0),them=men.reduce((n,u)=>n+strength(u),0);
 if(ours.length<HOST.sallyLeast||us<them*HOST.sally||d>HOST.sallyMetres)return false;
 c.sallied=g.state.time;orderAssault(g,ours,heart);if(g.visibleAt(heart.x,heart.z)||c.target===0)g.banner(`${g.tribe(c.target)?.name??'The town'} goes out to meet the host in the field.`,6);return true;
}
/** Told off from the host: free for their own lives again. */
export function leaveHost(u:Unit){delete u.host;u.jobLock=false;u.stationOnArrival=undefined;}
