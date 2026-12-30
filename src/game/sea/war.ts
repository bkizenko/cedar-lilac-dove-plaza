/** Fighting on the water. Ships that mean to fight have an order (`Riverboat.war`) and carry it out the way they are built for: a ram runs in, archers
 * and guns keep their distance, longships close and board. Every arrow is loosed by somebody aboard, every blow lands on somebody or on the hull.
 * The same for the player's ships, every other people, raiders and pirates. */
import {gunOf} from '../arms/firearms';
import {shoot as shootGun} from '../arms/gunfire';
import {arrowsOf} from '../arms/quiver';
import {bulkOf,heavyShot,ramAgainst,shotAgainst} from '../ships/decks';
import {swing} from './helm';
import {FLOOD,strikesOf,springLeak,takeWater} from './flood';
import type {Game} from '../sim';
import type {GameState,Unit} from '../types';
import type {Riverboat} from '../boats';
import {commandRiverboat,driveOf,landRiverboat,riverboatDestination,riverboatWaterPoint} from '../boats';
import {boatClass} from '../boatClasses';
import {beginBoarding,boardingIssue,designOfBoat} from '../navalFleet';
import {ensureNaval,noteEvent,navalState,vesselOf} from '../navalPorts';
import {designStrength,navalMatchup} from '../navalClasses';
import {beginHullLossRecovery} from '../hullLossRecovery';
import {planTemplate} from '../ships/sections';
import {addStock,type GoodKind} from '../tradeNeeds';
import type {HoldLot} from '../tradeByWater';
import {tradeOfHull} from '../shipHold';
import {registerStateSanitizer} from '../extensions';
import {wreck} from '../eras/strikes';
import {dockAt,docksOf} from './harbour';
import {smokeAt} from '../arms/gunfire';
import {markAt} from '../guns/flight';
import {faltering,FLAGSHIP,loading,tickFlagships} from './flagship';
import {atSea,hidden} from '../guns/atSea';
import {isCarrier,tickCarriers} from './carriers';
import {sailInSight,seenFiring,underWater} from './sight';
import {FARTHEST,SHIP_ARMS,type ShipArms} from '../ships/steel';

type P={x:number;z:number};
export type WarOrder={v:1;/** hunt: until she is sunk, taken or safe. guard: stay by a ship of ours. hold: lie off a harbour and let nothing pass. home: back to the quay. land: put an army ashore. wait: lie on that beach for them */kind:'hunt'|'guard'|'hold'|'home'|'land'|'wait';target?:number;x?:number;z?:number;/** dry ground to step onto */lx?:number;lz?:number;/** when the army was called back */called?:number;until:number;/** the player's own order: nothing else changes it */own?:true};
export const SEA_WAR={stepSeconds:.5,steerSeconds:1.5,sees:60,/** a merchant turns away from a stronger ship this near */fear:75,bowReach:24,gunReach:70,standOff:17,gunStandOff:48,/** seconds between arrows */loose:2.6,/** share of her pace a ship keeps with an enemy about */fightPace:.45,/** seconds between broadsides, and what one does */broadside:9,ball:46,crewShare:.35,/** deck catapults: how far, how often, what a stone does to a hull and a bolt to a man */engineReach:44,engineStandOff:32,engineSeconds:8,engineHull:11,engineBolt:34,/** seconds of one run along the enemy before she comes about */runSeconds:11,/** spare oars are run out again at sea; at home the broken ones are replaced */oarSeconds:300,
 
 fireAge:1,fireChance:.012,burnPerSecond:.011,/** how well one pair of hands fights the flames */quench:.035,/** a crew so outmatched gives up without a fight */yieldAt:2.4,/** fighters stand longer, but not against so many times their strength; raiders never give themselves up */surrenderAt:4.5,harbourMetres:32,waitSeconds:35,shoreGun:30}as const;
const R=SEA_WAR,dist=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z);
const fighter=(u:Unit)=>u.type!=='worker'||!!u.militia;
/** People aboard each ship, gathered once a step. */
export function crews(g:Game){const m=new Map<number,Unit[]>();for(const u of g.state.units)if(u.hp>0&&u.boat?.phase==='aboard'&&!u.prisoner){const l=m.get(u.boat.id);if(l)l.push(u);else m.set(u.boat.id,[u]);}return m;}
/** What a ship is worth in a fight: the people aboard, what the hull is built for, how whole it is. */
export function shipMight(g:Game,b:Riverboat,crew:readonly Unit[]){const d=designOfBoat(g,b.id),n=crew.reduce((s,u)=>s+(fighter(u)?1:.3)*Math.max(.3,u.hp/u.maxHp),0);return n*(1+.5*d.ram+.35*d.missiles+.25*d.boarding)/Math.max(.4,d.armour)*(.4+.6*Math.min(1,b.hp/boatClass(b).maxHp))*(1+Math.max(0,bulkOf(b)-1)**2*.35);}
export const isWarship=(g:Game,b:Riverboat)=>!!planTemplate(b.planId??'')?.war||designOfBoat(g,b.id).role!=='hauler'&&!!vesselOf(g,b.id);
export const foes=(g:Game,a:number,b:number)=>a!==b&&(g.isFoe(a,b)||g.isFoe(b,a));
/** A stronger enemy ship close by, for merchants who must decide whether to go on. */
export function seaThreat(g:Game,b:Riverboat):Riverboat|undefined{
 if(!(g.state.boats??[]).some(o=>o.hp>0&&o.captain!==undefined&&foes(g,o.team,b.team)&&dist(o,b)<=R.fear))return undefined;
 const c=crews(g),mine=shipMight(g,b,c.get(b.id)??[])+(g.state.boats??[]).filter(o=>o!==b&&o.team===b.team&&o.hp>0&&dist(o,b)<40).reduce((n,o)=>n+shipMight(g,o,c.get(o.id)??[]),0);
 return (g.state.boats??[]).find(o=>o.hp>0&&foes(g,o.team,b.team)&&dist(o,b)<=R.fear&&(c.get(o.id)??[]).filter(fighter).length>=2&&shipMight(g,o,c.get(o.id)??[])>mine*1.25);
}
type Mem={state:object;at:number;beat:number;steer:Map<number,number>;guns:Map<number,number>;wait:Map<number,number>;swing:Map<number,{target:number;until:number;/** which way she runs past */turn?:number}>;/** ships with an enemy about them, and until when */close:Map<number,number>};
const mems=new WeakMap<Game,Mem>();
const mem=(g:Game)=>{let m=mems.get(g);if(!m||m.state!==g.state||g.state.time<m.at-1)mems.set(g,m={state:g.state,at:g.state.time-R.stepSeconds,beat:g.state.time,steer:new Map(),guns:new Map(),wait:new Map(),swing:new Map(),close:new Map()});return m;};
/** In a fight a ship is turned, backed and held, not driven: about half the pace of a voyage. The same for hunter and hunted. */
export const fightPace=(g:Game,b:{id:number})=>(mems.get(g)?.close.get(b.id)??-1)>g.state.time?(ramPhase(g,b)==='run'?RAM.pace:R.fightPace):1;
/** Ships the player steers in person: nobody else turns them, and their guns wait for the word. */
export const takenInHand=new WeakSet<Riverboat>();
const word=new WeakMap<Riverboat,number>();
/** Fire! Whatever is loaded and bears goes off. False while they are still loading. */
export function giveFire(g:Game,b:Riverboat):boolean{if((mem(g).guns.get(b.id)??0)>g.state.time)return false;word.set(b,g.state.time+1.2);return true;}
/** More hands at the guns: what is left of the loading goes faster. */
export function hurryGuns(g:Game,b:Riverboat){const m=mem(g).guns,at=m.get(b.id)??0;if(at>g.state.time)m.set(b.id,g.state.time+(at-g.state.time)*.6);}
export function tickSeaWar(g:Game){
 const boats=g.state.boats;if(!boats?.length)return;const m=mem(g),now=g.state.time;runners(g);backWater(g,Math.min(.2,now-m.beat));m.beat=now;if(now-m.at<R.stepSeconds)return;const dt=Math.min(2,now-m.at);m.at=now;
 for(const b of boats){if(b.burning)burn(g,b,dt);if(b.leak)takeWater(g,b,dt);if(b.oars!==undefined){b.oars+=dt/R.oarSeconds*(b.captain===undefined?4:1);if(b.oars>=1)delete b.oars;}}
 unloadPrizes(g);
 const crew=crews(g);tickFlagships(g,crew);if(crew.size<1)return;
 const afloat=boats.filter(b=>b.hp>0&&crew.has(b.id)),teams=new Set(afloat.map(b=>b.team));if(teams.size<2&&!afloat.some(b=>b.war))return;
 keepApart(g,afloat,dt);tickCarriers(g,afloat,dt,(b,o)=>foes(g,b.team,o.team)&&!underWater(g,o,dist(o,b),b)&&(b.team!==0||sailInSight(g,o)||dist(o,b)<120));
 for(const b of afloat){const men=crew.get(b.id)!;
  let near:Riverboat|undefined,nd:number=FARTHEST;for(const o of boats)if(o.hp>0&&o.team!==b.team&&crew.has(o.id)&&foes(g,b.team,o.team)){const d=dist(o,b)+((o.leak??0)>=FLOOD.past?25:0);if(underWater(g,o,d,b))continue;if(d<nd&&(b.team!==0||sailInSight(g,o))){nd=d;near=o;}}
  if(near&&nd<R.gunReach)m.close.set(b.id,now+3);if(!takenInHand.has(b))order(g,b,men,near,nd,crew,m);shoot(g,b,men,near,nd,crew,m,dt);}
}
/** Room for the oars of a rowed ship on each side. */
const reach=(b:Riverboat)=>driveOf(b.planId)?.oars?2.3:.6;
/** How near two hulls come, and which way they lie from each other: measured between the middle lines, not the middles. */
export function gapOf(a:Riverboat,b:Riverboat){const la=boatClass(a).length*.38,lb=boatClass(b).length*.38,sa=Math.sin(a.facing),ca=Math.cos(a.facing),sb=Math.sin(b.facing),cb=Math.cos(b.facing);let best=1e9,x=0,z=0;for(const p of [-1,-.5,0,.5,1])for(const [q,r] of [[a,b],[b,a]] as const){const l=q===a?la:lb,m=q===a?lb:la,s=q===a?sa:sb,c=q===a?ca:cb,s2=q===a?sb:sa,c2=q===a?cb:ca,px=q.x+s*l*p,pz=q.z+c*l*p,t=Math.max(-m,Math.min(m,(px-r.x)*s2+(pz-r.z)*c2)),dx=r.x+s2*t-px,dz=r.z+c2*t-pz,d=Math.hypot(dx,dz);if(d<best){best=d;x=q===a?dx:-dx;z=q===a?dz:-dz;}}return{d:best,x,z};}
/** Two hulls do not lie in the same water, and rowed ships leave room for their oars, unless one is boarded or run into on purpose. */
function keepApart(g:Game,l:readonly Riverboat[],dt:number){
 const busy=navalState(g)?.boardings,at=(p?:Pass['phase'])=>p==='run'||p==='back'||p==='on';for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length;j++){const a=l[i],b=l[j];if(Math.hypot(a.x-b.x,a.z-b.z)>(boatClass(a).length+boatClass(b).length)*.5+6)continue;
  if(a.team!==b.team&&(at(ramPhase(g,a))&&passes.get(g)!.get(a.id)!.target===b.id||at(ramPhase(g,b))&&passes.get(g)!.get(b.id)!.target===a.id)||busy?.some(x=>(x.attackerBoat===a.id||x.targetBoat===a.id)&&(x.attackerBoat===b.id||x.targetBoat===b.id)))continue;
  const closing=a.team!==b.team&&!armsOf(a)&&!armsOf(b)&&(a.war?.target===b.id||b.war?.target===a.id),room=(boatClass(a).beam+boatClass(b).beam)/2+(closing?.3:reach(a)+reach(b));let {d,x:dx,z:dz}=gapOf(a,b);if(d>=room)continue;if(d<.1){dx=Math.cos(a.facing);dz=-Math.sin(a.facing);d=1;}const k=Math.min(2.4*dt,(room-d)/2),wa=boatClass(a).length*boatClass(a).beam,wb=boatClass(b).length*boatClass(b).beam;
  for(const [o,s] of [[a,-2*wb/(wa+wb)],[b,2*wa/(wa+wb)]] as const){if(busy?.some(q=>q.attackerBoat===o.id||q.targetBoat===o.id))continue;/* held by the grapnels */const x=o.x+dx/d*k*s,z=o.z+dz/d*k*s;if(g.height(x,z)>g.waterAt(x,z)-1)continue;const cap=g.state.units.find(u=>u.id===o.captain);o.x=x;o.z=z;if(cap){cap.x=x;cap.z=z;}}}
}
function order(g:Game,b:Riverboat,men:Unit[],near:Riverboat|undefined,nd:number,crew:Map<number,Unit[]>,m:Mem){
 const w=b.war,cap=men.find(u=>u.id===b.captain),busy=navalState(g)?.boardings.some(x=>x.attackerBoat===b.id||x.targetBoat===b.id);
 if(busy){if(cap){cap.order='hold';g.invalidateRoute(cap);}return;}if(!cap)return;
 if(w&&w.until<g.state.time&&w.kind!=='home'&&w.kind!=='wait'){if(w.own&&b.team===0){delete b.war;cap.order='hold';}else b.war={v:1,kind:'home',until:g.state.time+900};}
 if(w&&!waited(g,b,m))return;
 const now=g.state.time;if((m.steer.get(b.id)??-1e9)>now&&!(near&&nd<18))return;
 const o=b.war;let prey:Riverboat|undefined;
 if(o?.kind==='hunt'&&o.own){const t=g.state.boats!.find(x=>x.id===o.target);if(!t||t.hp<=0||t.team===b.team||(t.leak??0)>=FLOOD.past){const next=(g.state.boats??[]).filter(x=>x.hp>0&&crew.has(x.id)&&foes(g,b.team,x.team)&&dist(x,b)<160&&!((x.leak??0)>=FLOOD.past)).sort((p,q)=>dist(p,b)-dist(q,b))[0];if(next)o.target=next.id;else if(b.team===0){delete b.war;cap.order='hold';return;}}}
 if(o?.kind==='hunt'){prey=g.state.boats!.find(x=>x.id===o.target&&x.hp>0);if(!prey||!foes(g,b.team,prey.team)||safe(g,prey)&&!o.own)return goHome(g,b);}
 // A warship, or any ship with an order to guard, turns on an enemy who comes near. Merchants, explorers and passengers never do.
 // The player's own sailing order comes first: a ship told to get away gets away.
 else if(near&&nd<R.sees&&!(b.team===0&&(!o&&cap.order==='move'||o?.kind==='home'))&&g.state.conflict!=='quiet'&&(o?.kind==='guard'||o?.kind==='hold'||o?.kind!=='land'&&isWarship(g,b)&&!tradeOfHull(g,b.id)&&!men.some(u=>u.frontierArrival&&u.frontierArrival.phase!=='raid'||u.expedition||u.societyMissionId))&&men.filter(fighter).length>=2)prey=near;
 // A run once begun is carried through.
 {const p=prey&&passOf(g).get(b.id),t=p&&p.target!==prey!.id?g.state.boats!.find(x=>x.id===p.target&&x.hp>0&&x.team!==b.team&&crew.has(x.id)&&!((x.leak??0)>=FLOOD.past)&&dist(x,b)<45):undefined;if(t&&foes(g,b.team,t.team))prey=t;}
 // Far outmatched and not bound to stand: away, home if they have one.
 if(prey&&!o?.own&&b.team!==3){const them=shipMight(g,prey,crew.get(prey.id)??[]),us=shipMight(g,b,men)+(g.state.boats??[]).filter(x=>x!==b&&x.team===b.team&&x.hp>0&&crew.has(x.id)&&dist(x,b)<60).reduce((n,x)=>n+shipMight(g,x,crew.get(x.id)!),0);
  if(them>us*2){m.steer.set(b.id,now+R.steerSeconds*2);if(docksOf(g,b.team).length)goHome(g,b);else{const d=Math.max(1,dist(b,prey));to(g,b,cap,b.x+(b.x-prey.x)/d*60,b.z+(b.z-prey.z)/d*60);}return;}}
 if(prey&&!o&&b.team===0)b.war={v:1,kind:'hold',x:b.x,z:b.z,until:now+120,own:true};
 if(prey){m.steer.set(b.id,now+R.steerSeconds);engage(g,b,men,prey,crew.get(prey.id)??[]);return;}
 if(!o)return;m.steer.set(b.id,now+R.steerSeconds*2);
 if(o.kind==='guard'){const s=g.state.boats!.find(x=>x.id===o.target&&x.hp>0&&x.team===b.team);if(!s)return goHome(g,b);if(dist(s,b)>16)to(g,b,cap,s.x+8,s.z+6);else if(cap.order==='move')cap.order='hold';}
 else if(o.kind==='hold'&&o.x!==undefined&&o.z!==undefined){if(dist(b,{x:o.x,z:o.z})>14)to(g,b,cap,o.x,o.z);}
 else if(o.kind==='land'&&o.x!==undefined&&o.z!==undefined){const p=riverboatDestination(g,b,o.x,o.z);if(!p)return goHome(g,b);if(dist(b,p)>5)to(g,b,cap,p.x,p.z);else if(o.lx!==undefined&&landRiverboat(g,b.id,{x:o.lx,z:o.lz!})||landRiverboat(g,b.id)){if(o.own&&o.lx===undefined)delete b.war;else b.war={...o,kind:'wait',until:g.state.time+1500};}}
 else if(o.kind==='home')goHome(g,b);
}
/** The ship waits a little for those still coming down to the water, then goes without them. */
function waited(g:Game,b:Riverboat,m:Mem):boolean{
 const late=g.state.units.filter(u=>u.boat?.id===b.id&&u.boat.phase==='boarding'&&u.hp>0);if(!late.length){m.wait.delete(b.id);return true;}
 const since=m.wait.get(b.id)??g.state.time;m.wait.set(b.id,since);if(g.state.time-since<R.waitSeconds)return false;
 for(const u of late){u.boat=undefined;u.haulage=undefined;u.order='idle';u.stuckT=0;g.invalidateRoute(u);}m.wait.delete(b.id);return true;
}
/** Already beside a quay or beach of its own people, where a crew can step ashore. */
const safe=(g:Game,b:Riverboat)=>!!dockAt(g,b,b.team,R.harbourMetres);
function to(g:Game,b:Riverboat,cap:Unit,x:number,z:number){const p=riverboatDestination(g,b,x,z);if(!p)return;if(cap.order==='move'&&Math.hypot(cap.tx-p.x,cap.tz-p.z)<4)return;commandRiverboat(g,b.id,p.x,p.z,true);}
export function goHome(g:Game,b:Riverboat){
 const cap=g.state.units.find(u=>u.id===b.captain),dock=docksOf(g,b.team).sort((p,q)=>dist(p,b)-dist(q,b))[0];if(!cap){delete b.war;return;}
 if(!dock){delete b.war;return;}b.war={v:1,kind:'home',until:g.state.time+900};const at=riverboatWaterPoint(g,dock.x,dock.z);if(!at){delete b.war;return;}
 if(dist(b,at)<5){delete b.war;if(b.team!==0||g.state.autoWorkEnabled)landRiverboat(g,b.id,undefined);else{cap.order='hold';}return;}to(g,b,cap,at.x,at.z);
}
/** One pass of a ship with a beak. She pulls out to lie off the enemy's side, rows in hard for the ribs or the quarter, backs water to draw the beak out, and comes round again; if she misses she runs on through the line, turns and strikes from behind. Two ships take a side each. */
type Pass={target:number;phase:'out'|'run'|'back'|'on';side:number;since:number;rams:number;near:number};
export const RAM={/** how far off she draws to get way on */off:24,/** seconds before she goes in from wherever she is */patience:26,/** seconds of a run before it is given up */run:17,backSeconds:5,backPace:1.7,onSeconds:10,/** share of her pace while she rows in */pace:1} as const;
const passes=new WeakMap<Game,Map<number,Pass>>();
const passOf=(g:Game)=>{let m=passes.get(g);if(!m)passes.set(g,m=new Map());return m;};
export const ramPhase=(g:Game,b:{id:number})=>passes.get(g)?.get(b.id)?.phase;
function ramRun(g:Game,b:Riverboat,men:Unit[],t:Riverboat,them:Unit[]):boolean{
 const all=passOf(g),now=g.state.time,cap=men.find(u=>u.id===b.captain)!,range=dist(b,t),rams=strikesOf(b),px=Math.cos(t.facing),pz=-Math.sin(t.facing),fx=Math.sin(t.facing),fz=Math.cos(t.facing),beside=(b.x-t.x)*px+(b.z-t.z)*pz;
 let s=all.get(b.id);
 if(!s||s.target!==t.id||now<s.since){const own=beside<0?-1:1,taken=(g.state.boats??[]).some(o=>o!==b&&o.team===b.team&&o.hp>0&&all.get(o.id)?.target===t.id&&all.get(o.id)!.side===own);all.set(b.id,s={target:t.id,phase:'out',side:taken&&Math.abs(beside)<15?-own:own,since:now,rams,near:1e9});}
 // Holed, or her oars gone: more fighters than she has go over the side. Otherwise leave her to the sea.
 if((t.leak||(t.oars??1)<.6)&&range<14&&men.filter(fighter).length>them.filter(fighter).length*1.15&&!((t.leak??0)>=FLOOD.past))return false;
 const go=(phase:Pass['phase'])=>{s!.phase=phase;s!.since=now;s!.near=1e9;s!.rams=rams;};
 if(s.phase==='run'){if(rams>s.rams)go('back');else if(now-s.since>RAM.run||range>s.near+7)go('on');else s.near=Math.min(s.near,range);}
 else if(s.phase==='back'&&now-s.since>RAM.backSeconds)go('out');
 else if(s.phase==='on'&&(now-s.since>RAM.onSeconds||range>RAM.off)){s.side=beside<0?-1:1;go('out');}
 if(s.phase==='back'){cap.order='hold';g.invalidateRoute(cap);return true;}
 if(s.phase==='on'){to(g,b,cap,b.x+Math.sin(b.facing)*18,b.z+Math.cos(b.facing)*18);return true;}
 if(s.phase==='out'){const off=beside*s.side,along=Math.abs((b.x-t.x)*fx+(b.z-t.z)*fz);
  if(off>14&&off>along*1.1||now-s.since>RAM.patience&&range>10)go('run');
  else{/** round her stern, never across her bow */const round=off<4?-14:-3;to(g,b,cap,t.x+px*s.side*RAM.off+fx*round,t.z+pz*s.side*RAM.off+fz*round);return true;}}
 const c=g.state.units.find(u=>u.id===t.captain),lead=Math.min(6,range/3.2),x=t.x+(c?.vx??0)*lead-fx*boatClass(t).length*.12,z=t.z+(c?.vz??0)*lead-fz*boatClass(t).length*.12,far=Math.max(1,Math.hypot(x-b.x,z-b.z));
 to(g,b,cap,x+(x-b.x)/far*9,z+(z-b.z)/far*9);return true;
}
/** The beak must come out again before the water does the rest. */
function backWater(g:Game,dt:number){const all=passes.get(g);if(!all?.size||!(dt>0))return;for(const [id,s] of all){const b=g.state.boats?.find(o=>o.id===id&&o.hp>0),cap=b&&g.state.units.find(u=>u.id===b.captain);if(b&&s.phase==='run'&&strikesOf(b)>s.rams){s.phase='back';s.since=g.state.time;s.near=1e9;s.rams=strikesOf(b);const c=g.state.units.find(u=>u.id===b.captain);if(c){c.order='hold';g.invalidateRoute(c);}}if(s.phase!=='back'||g.state.time-s.since>RAM.backSeconds)continue;if(!b||!cap){all.delete(id);continue;}
 const x=b.x-Math.sin(b.facing)*RAM.backPace*dt,z=b.z-Math.cos(b.facing)*RAM.backPace*dt;if(g.height(x,z)>g.waterAt(x,z)-1)continue;b.x=x;b.z=z;cap.x=x;cap.z=z;}}
function engage(g:Game,b:Riverboat,men:Unit[],t:Riverboat,them:Unit[]){
 const d=designOfBoat(g,b.id),cap=men.find(u=>u.id===b.captain)!,range=dist(b,t),guns=hasGuns(b),dx=(t.x-b.x)/Math.max(1,range),dz=(t.z-b.z)/Math.max(1,range);
 if(d.ram>=1&&them.length&&ramAgainst(b,t)>.3&&ramRun(g,b,men,t,them))return;
 const td=designOfBoat(g,t.id),board=men.filter(fighter).length*Math.max(.3,designStrength(d,'boarding',men.length)),repel=them.reduce((n,u)=>n+(fighter(u)?1:.35),0)*Math.max(.3,designStrength(td,'boarding',them.length)+.2);
 const shooters=men.filter(u=>u.range>4&&(gunOf(g,u)||arrowsOf(u)>0)).length;
 const engines=!guns&&hasEngines(b)&&board<repel*1.5;
 if((guns||engines)&&t.hp>boatClass(t).maxHp*.3||shooters>=3&&board<repel*1.2){const want=guns?armsOf(b)!.off:engines?R.engineStandOff:R.standOff;if(range>want+6)to(g,b,cap,t.x-dx*want,t.z-dz*want);else if(range<(isCarrier(b)?want*.8:guns?want*.4:want-8))to(g,b,cap,b.x-dx*14,b.z-dz*14);else{ // in reach: she does not lie still to be shot at, but runs on with her side to the enemy, and after each run comes about; the longer it lasts, the nearer
    const m=mem(g).swing,s=m.get(b.id);let way=s&&s.target===t.id?s:undefined;if(!way||way.until<=g.state.time){way={target:t.id,until:g.state.time+R.runSeconds+b.id%5,turn:way?-(way.turn??1):(b.id&1?1:-1)};m.set(b.id,way);}
    const k=way.turn??1,pull=(range-want*.8)*.5;to(g,b,cap,b.x-dz*k*22+dx*pull,b.z+dx*k*22+dz*pull);if(cap.order!=='move'&&!armsOf(b)?.turret){b.facing=swing(b,b.facing,Math.atan2(dx,dz)+Math.PI/2*k,R.stepSeconds);cap.facing=b.facing;}}return;}
 const why=boardingIssue(g,b.id,t.id,b.team);if(!why){ensureNaval(g);beginBoarding(g,b.id,t.id,b.team);return;}
 to(g,b,cap,t.x,t.z);
}
hidden.under=underWater;
atSea.hit=(g,team,x,z,r,harm,by)=>{for(const b of g.state.boats??[]){if(b.hp<=0||b.team===team||!foes(g,team,b.team))continue;const d=dist(b,{x,z}),reach=r*.55+boatClass(b).length*.3;if(d>reach||underWater(g,b,d+4))continue;
 hitHull(g,team,b,harm*.55*designOfBoat(g,b.id).armour*(1-.6*d/reach),g.state.units.filter(u=>u.boat?.id===b.id&&u.hp>0),by);}};
function hitHull(g:Game,team:number,t:Riverboat,harm:number,men:readonly Unit[],by:number){
 t.hp=Math.max(0,t.hp-harm);if(harm>18)springLeak(t,harm/boatClass(t).maxHp/90);markAt(g,t.x+(roll(g,by)-.5)*4,g.world.waterY+2,t.z+(roll(g,by+3)-.5)*4,harm>60?6:3.4,'shell');const worst=Math.min(.45,.1+harm/320)*Math.min(1,.12+7*harm/boatClass(t).maxHp);/* in a great ship one hit reaches one compartment */heavyShot.on=true;try{for(const u of men)if(roll(g,u.id+7)<worst)g.applyCombatDamage(team,u,24+harm*.35,by);}finally{heavyShot.on=false;}
}
/** A torpedo runs for some seconds just under the water and leaves a white track, so a quick ship may be out of its way. */
type Fish={x:number;z:number;dx:number;dz:number;at:number;last:number;far:number;to:number;team:number;harm:number;by:number};
export const TORPEDO={pace:13,/** it strikes a hull this near */near:4.2,/** a track mark each so many metres */track:1.6} as const;
const fish=new WeakMap<Game,Fish[]>();
export const torpedoes=(g:Game):readonly Fish[]=>fish.get(g)??[];
function torpedo(g:Game,b:Riverboat,t:Riverboat,harm:number){
 const cap=g.state.units.find(u=>u.id===t.captain),d=dist(b,t),lead=d/TORPEDO.pace*.8,x=t.x+(cap?.vx??0)*lead,z=t.z+(cap?.vz??0)*lead,a=Math.atan2(x-b.x,z-b.z),now=g.state.time;let l=fish.get(g);if(!l)fish.set(g,l=[]);
 l.push({x:b.x+Math.sin(a)*4,z:b.z+Math.cos(a)*4,dx:Math.sin(a),dz:Math.cos(a),at:now,last:0,far:Math.hypot(x-b.x,z-b.z)+14,to:t.id,team:b.team,harm,by:b.captain??b.id});
}
function runners(g:Game){
 const l=fish.get(g);if(!l?.length)return;const now=g.state.time;
 fish.set(g,l.filter(f=>{if(now<f.at)return false;const run=Math.min(f.far,(now-f.at)*TORPEDO.pace);let s=f.last;
  while(s<run){s=Math.min(run,s+TORPEDO.track);const x=f.x+f.dx*s,z=f.z+f.dz*s;if(g.height(x,z)>g.world.waterY-.3)return false;markAt(g,x,g.world.waterY+.05,z,.7,'splash');
   const t=g.state.boats?.find(o=>o.hp>0&&o.team!==f.team&&dist(o,{x,z})<TORPEDO.near);
   if(t){hitHull(g,f.team,t,f.harm,g.state.units.filter(u=>u.boat?.id===t.id&&u.hp>0),f.by);markAt(g,x,g.world.waterY,z,5,'splash');if(sailInSight(g,t))g.onSfx('collapse',t);return false;}}
  f.last=s;return run<f.far;}));
}
/** Fire and smoke along her side, or before her turrets. */
function muzzles(g:Game,b:Riverboat,at?:P){const turret=armsOf(b)?.turret,long=boatClass(b).length*.32,yaw=at?Math.atan2(at.x-b.x,at.z-b.z):b.facing+(turret?0:Math.PI/2),n=turret?3:5;
 for(let i=0;i<n;i++){const k=(i-(n-1)/2)/((n-1)/2)*long;smokeAt(g,b.x+Math.sin(b.facing)*k+Math.sin(yaw)*3,b.y+2,b.z+Math.cos(b.facing)*k+Math.cos(yaw)*3,yaw,2.4,5,true);}}
const armed=new Map<string,ShipArms|null>();
/** What she shoots, by the plan she was built to. */
export function armsOf(b:Riverboat):ShipArms|null{const id=b.planId??'';let a=armed.get(id);if(a===undefined){const s=planTemplate(id)?.sections.find(x=>Object.hasOwn(SHIP_ARMS,x));armed.set(id,a=s?SHIP_ARMS[s]:null);}return a;}
const has=(b:Riverboat,part:string)=>!!planTemplate(b.planId??'')?.sections.includes(part),hasGuns=(b:Riverboat)=>!!armsOf(b),hasEngines=(b:Riverboat)=>has(b,'fighting.engines');
/** Guns stand along the sides: she must lie with her side to the mark. Lying still she is turned; under way she fires only at what is abeam. */
function broadsideOn(g:Game,b:Riverboat,p:P,men:Unit[]):boolean{const a=Math.atan2(p.x-b.x,p.z-b.z);if(Math.abs(Math.sin(a-b.facing))>.55)return true;const cap=men.find(u=>u.id===b.captain);if(!cap||cap.order==='move'||takenInHand.has(b))return false;b.facing=swing(b,b.facing,Math.sin(a-b.facing)>=0?a-Math.PI/2:a+Math.PI/2,R.stepSeconds);cap.facing=b.facing;return Math.abs(Math.sin(a-b.facing))>.55;}
function shoot(g:Game,b:Riverboat,men:Unit[],near:Riverboat|undefined,nd:number,crew:Map<number,Unit[]>,m:Mem,dt:number){
 const now=g.state.time,pace=loading(g,b);
 if(near&&nd<=R.bowReach+4&&!navalState(g)?.boardings.some(x=>x.attackerBoat===b.id&&x.targetBoat===near.id)){
  const marks=crew.get(near.id)!.filter(u=>fighter(u)||b.team===0&&takenInHand.has(b)),/* nobody shoots at rowers without arms */helm=men.length>1?b.captain:undefined;
  for(const u of men){if(u.id===helm||u.range<=4||!fighter(u))continue;u.cd-=dt;if(u.cd>0)continue;const reach=Math.max(12,Math.min(R.bowReach,u.range*1.1));if(dist(u,near)>reach+3)continue;
   if(!marks.length)break;const mark=marks[(u.id+Math.floor(now/R.loose))%marks.length];if(!mark||mark.hp<=0)continue;if(gunOf(g,u)){shootGun(g,u,mark);continue;}u.cd=R.loose*pace*(.85+((u.id*37)%10)/33);g.fireArrow(u,mark);
   if((g.tribe(b.team)?.age??0)>=R.fireAge&&!near.burning&&bulkOf(near)<4&&roll(g,u.id)<R.fireChance*(g.state.weather==='rain'||g.state.weather==='storm'?.15:1)){near.burning=1;noteEvent(g,{kind:'ram',team:b.team,other:near.team,text:'Fire arrows set a ship alight'});if(near.team===0)g.banner('One of our ships is on fire',5);}}
 }
 if(hasEngines(b)&&near&&nd<=R.engineReach&&(m.guns.get(b.id)??0)<=now){engineShot(g,b,men,near,crew.get(near.id)!);m.guns.set(b.id,now+R.engineSeconds*pace);return;}
 const A=armsOf(b);if(!A||(m.guns.get(b.id)??0)>now)return;if(takenInHand.has(b)&&(word.get(b)??-1)<now)return;
 const it=g.tribe(b.team).items,powder=b.team===3||(it?.[A.ammo]??0)>=1;if(!powder)return;
 let shot=false;if(near&&nd<=A.reach&&(A.turret||broadsideOn(g,b,near,men))){const d=designOfBoat(g,b.id),t=designOfBoat(g,near.id),k=navalMatchup(d,t,'missile').multiplier;const harm=shotAgainst(b,near)*A.ball*d.missiles*k*(A.low?Math.max(.85,t.armour):t.armour)*(1-.4*nd/A.reach);if(A.low)torpedo(g,b,near,harm);else{hitHull(g,b.team,near,harm,crew.get(near.id)!,b.captain??men[0].id);for(let i=0;i<2;i++)markAt(g,near.x+(roll(g,b.id+i)-.5)*16,g.world.waterY,near.z+(roll(g,b.id+i+9)-.5)*16,2.6,'splash');}shot=true;}
 else if(A.shore){const s=g.state.buildings.filter(s=>s.hp>0&&s.team!==b.team&&foes(g,b.team,s.team)&&(b.war?.kind==='hold'||b.war?.own||s.type==='watchtower'||s.type==='keep')&&dist(s,b)<=A.reach*.8).sort((p,q)=>dist(p,b)-dist(q,b))[0];if(s&&(A.turret||broadsideOn(g,b,s,men))){wreck(g,s,A.shore*designOfBoat(g,b.id).missiles,'ships’ guns brought it down');shot=true;}}
 if(shot){m.guns.set(b.id,now+A.every*pace);seenFiring(b,now);if(!A.low)muzzles(g,b,near&&nd<=A.reach?near:undefined);if(b.team!==3&&it)it[A.ammo]=(it[A.ammo]??0)-1;
  if(sailInSight(g,b)){
   if(!A.low&&A.ammo!=='battery')g.onSfx('cannon',{x:b.x,z:b.z});
   else g.onSfx('collapse',b);
  }
 }
}
/** Catapults on the deck: bolts for the men, stones for the hull (Diodorus 20.49). A few hands work each. */
function engineShot(g:Game,b:Riverboat,men:Unit[],t:Riverboat,them:Unit[]){
 const d=designOfBoat(g,b.id),td=designOfBoat(g,t.id),by=b.captain??men[0].id;t.hp=Math.max(0,t.hp-shotAgainst(b,t)*R.engineHull*d.missiles*td.armour);
 const mark=them[Math.floor(roll(g,b.id+3)*them.length)];if(mark&&roll(g,b.id+11)<.6)g.applyCombatDamage(b.team,mark,R.engineBolt,by);if(sailInSight(g,b))g.onSfx('collapse',b);
}
const roll=(g:Game,k:number)=>{let h=(Math.imul(Math.floor(g.state.time*2)+k*131,0x9e3779b1)^g.state.seed)>>>0;h=Math.imul(h^(h>>>15),0x2c1b3c6d)>>>0;return((h^(h>>>13))>>>0)/4294967296;};
/** Timber, pitch and sail burn; hands with buckets can save her. */
function burn(g:Game,b:Riverboat,dt:number){
 if(b.hp<=0){delete b.burning;return;}const men=g.state.units.filter(u=>u.boat?.id===b.id&&u.hp>0).length,wet=g.state.weather==='rain'||g.state.weather==='storm'?2.5:1;
 b.burning=(b.burning??1)+dt*(.05-R.quench*Math.sqrt(men)*wet*.6);if(b.burning<=0){delete b.burning;return;}b.burning=Math.min(2.5,b.burning);
 b.hp=Math.max(0,b.hp-boatClass(b).maxHp*R.burnPerSecond*b.burning*dt);if(b.hp<=0){delete b.burning;noteEvent(g,{kind:'sunk',team:b.team,text:'Burned to the waterline'});}
}
/** A boarded crew far too weak to fight lays down its oars. Returns true when it is settled without blood. */
export function yields(g:Game,a:Riverboat,t:Riverboat,att:readonly Unit[],def:readonly Unit[],/** how long they have been at it: nobody who can fight gives up before the first blows */seconds=0):boolean{
 if(!def.length||def.some(u=>u.type==='leader'))return false;const more=shipMight(g,a,att)/Math.max(.01,shipMight(g,t,def));
 return !def.some(fighter)&&!isWarship(g,t)?more>=R.yieldAt:seconds>8&&t.team!==3&&more>=R.surrenderAt*(faltering(g,t.team)?FLAGSHIP.heart:1);}
/** What lies in her hold goes over the side into the victor's ship; the trade it belonged to is lost. */
export function plunder(g:Game,a:Riverboat,t:Riverboat):HoldLot[]{
 const o=tradeOfHull(g,t.id),w=o?.water;if(!o||!w)return[];const lots=w.hold.splice(0);for(const l of lots){o.lostAmount+=l.amount;const h=(a.prize??=[]).find(x=>x.kind===l.kind);if(h){h.amount+=l.amount;if(l.foodLots){h.foodLots??={};for(const [k,n] of Object.entries(l.foodLots))(h.foodLots as Record<string,number>)[k]=((h.foodLots as Record<string,number>)[k]??0)+(n??0);}}else a.prize.push({...l});}
 return lots;
}
/** The crew of a taken ship is put in the water by the shore, not killed. */
export function setAdrift(g:Game,b:Riverboat,crew:readonly Unit[]){for(const u of crew){u.boat=undefined;beginHullLossRecovery(g,u,b.id);}delete b.captain;}
function unloadPrizes(g:Game){for(const b of g.state.boats!){if(!b.prize?.length||b.hp<=0||b.team===3)continue;if(!dockAt(g,b,b.team))continue;for(const l of b.prize)addStock(g,b.team,l.kind as GoodKind,l.amount,undefined,undefined,l.foodLots);if(b.team===0)g.banner(`Taken at sea and brought home: ${b.prize.map(l=>`${Math.round(l.amount)} ${l.kind}`).join(', ')}`,6);delete b.prize;}}

/** Orders that no longer make sense are dropped; the ship itself is never lost over one. */
registerStateSanitizer('sea:orders',(s:GameState)=>{if(!Array.isArray(s.boats))return;const num=(n:unknown)=>typeof n==='number'&&Number.isFinite(n);for(const b of s.boats){if(!b||typeof b!=='object')continue;const w=b.war;
 if(w!==undefined&&(!w||typeof w!=='object'||w.v!==1||!['hunt','guard','hold','home','land','wait'].includes(w.kind)||!num(w.until)||w.target!==undefined&&!Number.isSafeInteger(w.target)||w.x!==undefined&&!num(w.x)||w.z!==undefined&&!num(w.z)))delete b.war;
 if(b.oars!==undefined&&(!num(b.oars)||b.oars<0||b.oars>=1))delete b.oars;
 if(b.leak!==undefined&&(!num(b.leak)||b.leak<=0||b.leak>1))delete b.leak;
 if(b.burning!==undefined&&(!num(b.burning)||b.burning<=0||b.burning>10))delete b.burning;
 if(b.prize!==undefined&&(!Array.isArray(b.prize)||b.prize.length>16||b.prize.some(l=>!l||typeof l.kind!=='string'||!num(l.amount)||l.amount<0||l.amount>1e6)))delete b.prize;}});
