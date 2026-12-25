/** Fighting on the water. Ships that mean to fight have an order (`Riverboat.war`) and carry it out the way they are built for: a ram runs in, archers
 * and guns keep their distance, longships close and board. Every arrow is loosed by somebody aboard, every blow lands on somebody or on the hull.
 * The same for the player's ships, every other people, raiders and pirates. */
import type {Game} from '../sim';
import type {GameState,Unit} from '../types';
import type {Riverboat} from '../boats';
import {commandRiverboat,landRiverboat,riverboatDestination,riverboatWaterPoint} from '../boats';
import {boatClass} from '../boatClasses';
import {beginBoarding,boardingIssue,designOfBoat} from '../navalFleet';
import {ensureNaval,noteEvent,navalState,vesselOf} from '../navalPorts';
import {designStrength} from '../navalClasses';
import {beginHullLossRecovery} from '../hullLossRecovery';
import {planTemplate} from '../ships/sections';
import {addStock,type GoodKind} from '../tradeNeeds';
import type {HoldLot} from '../tradeByWater';
import {tradeOfHull} from '../shipHold';
import {registerStateSanitizer} from '../extensions';
import {wreck} from '../eras/strikes';
import {dockAt,docksOf} from './harbour';
import {sailInSight} from './sight';
import {batteryOf,flySeaShots,salvo} from './gunnery';

type P={x:number;z:number};
export type WarOrder={v:1;/** hunt: until she is sunk, taken or safe. guard: stay by a ship of ours. hold: lie off a harbour and let nothing pass. home: back to the quay. land: put an army ashore. wait: lie on that beach for them */kind:'hunt'|'guard'|'hold'|'home'|'land'|'wait';target?:number;x?:number;z?:number;/** dry ground to step onto */lx?:number;lz?:number;/** when the army was called back */called?:number;until:number;/** the player's own order: nothing else changes it */own?:true};
export const SEA_WAR={stepSeconds:.5,steerSeconds:1.5,sees:60,/** a merchant turns away from a stronger ship this near */fear:75,bowReach:24,gunReach:70,standOff:17,gunStandOff:48,/** seconds between arrows */loose:2.6,/** share of her pace a ship keeps with an enemy about */fightPace:.45,/** seconds between broadsides, and what one does */broadside:9,ball:46,crewShare:.35,/** deck catapults: how far, how often, what a stone does to a hull and a bolt to a man */engineReach:44,engineStandOff:32,engineSeconds:8,engineHull:11,engineBolt:34,/** a ram that is not yet beside her goes round first */abeam:20,swingSeconds:14,/** spare oars are run out again at sea; at home the broken ones are replaced */oarSeconds:300,
 
 fireAge:1,fireChance:.012,burnPerSecond:.011,/** how well one pair of hands fights the flames */quench:.035,/** a crew so outmatched gives up without a fight */yieldAt:2.4,/** fighters stand longer, but not against so many times their strength; raiders never give themselves up */surrenderAt:4.5,harbourMetres:32,waitSeconds:35,shoreGun:30}as const;
const R=SEA_WAR,dist=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z);
const fighter=(u:Unit)=>u.type!=='worker'||!!u.militia;
/** People aboard each ship, gathered once a step. */
export function crews(g:Game){const m=new Map<number,Unit[]>();for(const u of g.state.units)if(u.hp>0&&u.boat?.phase==='aboard'&&!u.prisoner){const l=m.get(u.boat.id);if(l)l.push(u);else m.set(u.boat.id,[u]);}return m;}
/** What a ship is worth in a fight: the people aboard, what the hull is built for, how whole it is. */
export function shipMight(g:Game,b:Riverboat,crew:readonly Unit[]){const d=designOfBoat(g,b.id),n=crew.reduce((s,u)=>s+(fighter(u)?1:.3)*Math.max(.3,u.hp/u.maxHp),0);return n*(1+.5*d.ram+.35*d.missiles+.25*d.boarding)/Math.max(.4,d.armour)*(.4+.6*Math.min(1,b.hp/boatClass(b).maxHp));}
export const isWarship=(g:Game,b:Riverboat)=>!!planTemplate(b.planId??'')?.war||designOfBoat(g,b.id).role!=='hauler'&&!!vesselOf(g,b.id);
export const foes=(g:Game,a:number,b:number)=>a!==b&&(g.isFoe(a,b)||g.isFoe(b,a));
/** A stronger enemy ship close by, for merchants who must decide whether to go on. */
export function seaThreat(g:Game,b:Riverboat):Riverboat|undefined{
 if(!(g.state.boats??[]).some(o=>o.hp>0&&o.captain!==undefined&&foes(g,o.team,b.team)&&dist(o,b)<=R.fear))return undefined;
 const c=crews(g),mine=shipMight(g,b,c.get(b.id)??[])+(g.state.boats??[]).filter(o=>o!==b&&o.team===b.team&&o.hp>0&&dist(o,b)<40).reduce((n,o)=>n+shipMight(g,o,c.get(o.id)??[]),0);
 return (g.state.boats??[]).find(o=>o.hp>0&&foes(g,o.team,b.team)&&dist(o,b)<=R.fear&&(c.get(o.id)??[]).filter(fighter).length>=2&&shipMight(g,o,c.get(o.id)??[])>mine*1.25);
}
type Mem={state:object;at:number;steer:Map<number,number>;guns:Map<number,number>;wait:Map<number,number>;swing:Map<number,{target:number;until:number}>;/** ships with an enemy about them, and until when */close:Map<number,number>;/** hulls that were above water a moment ago */afloat:Set<number>};
const mems=new WeakMap<Game,Mem>();
const mem=(g:Game)=>{let m=mems.get(g);if(!m||m.state!==g.state||g.state.time<m.at-1)mems.set(g,m={state:g.state,at:g.state.time-R.stepSeconds,steer:new Map(),guns:new Map(),wait:new Map(),swing:new Map(),close:new Map(),afloat:new Set()});return m;};
/** In a fight a ship is turned, backed and held, not driven: about half the pace of a voyage. The same for hunter and hunted. */
export const fightPace=(g:Game,b:{id:number})=>(mems.get(g)?.close.get(b.id)??-1)>g.state.time?R.fightPace:1;
export function tickSeaWar(g:Game){
 const boats=g.state.boats;if(!boats?.length)return;flySeaShots(g);const m=mem(g),now=g.state.time;if(now-m.at<R.stepSeconds)return;const dt=Math.min(2,now-m.at);m.at=now;
 for(const b of boats){if(b.hp<=0){if(m.afloat.delete(b.id)){b.sunkAt=now;delete b.war;if(sailInSight(g,b))g.onSfx('collapse',b);}}else m.afloat.add(b.id);if(b.burning)burn(g,b,dt);if(b.oars!==undefined){b.oars+=dt/R.oarSeconds*(b.captain===undefined?4:1);if(b.oars>=1)delete b.oars;}}
 unloadPrizes(g);
 const crew=crews(g);if(crew.size<1)return;
 const afloat=boats.filter(b=>b.hp>0&&crew.has(b.id)),teams=new Set(afloat.map(b=>b.team));if(teams.size<2&&!afloat.some(b=>b.war))return;
 for(const b of afloat){const men=crew.get(b.id)!;
  let near:Riverboat|undefined,nd:number=Math.max(R.gunReach,batteryOf(b)?.reach??0);for(const o of boats)if(o.hp>0&&o.team!==b.team&&crew.has(o.id)&&foes(g,b.team,o.team)){const d=dist(o,b);if(d<nd&&(b.team!==0||sailInSight(g,o))){nd=d;near=o;}}
  if(near)m.close.set(b.id,now+3);order(g,b,men,near,nd,crew,m);shoot(g,b,men,near,nd,crew,m,dt);}
}
function order(g:Game,b:Riverboat,men:Unit[],near:Riverboat|undefined,nd:number,crew:Map<number,Unit[]>,m:Mem){
 const w=b.war,cap=men.find(u=>u.id===b.captain),busy=navalState(g)?.boardings.some(x=>x.attackerBoat===b.id||x.targetBoat===b.id);
 if(busy){if(cap){cap.order='hold';g.invalidateRoute(cap);}return;}if(!cap)return;
 if(w&&w.until<g.state.time&&w.kind!=='home'&&w.kind!=='wait'){if(w.own&&b.team===0){delete b.war;cap.order='hold';}else b.war={v:1,kind:'home',until:g.state.time+900};}
 if(w&&!waited(g,b,m))return;
 const now=g.state.time;if((m.steer.get(b.id)??-1e9)>now&&!(near&&nd<18))return;
 const o=b.war;let prey:Riverboat|undefined;
 if(o?.kind==='hunt'&&o.own){const t=g.state.boats!.find(x=>x.id===o.target);if(!t||t.hp<=0||t.team===b.team){const next=(g.state.boats??[]).filter(x=>x.hp>0&&crew.has(x.id)&&foes(g,b.team,x.team)&&dist(x,b)<160).sort((p,q)=>dist(p,b)-dist(q,b))[0];if(next)o.target=next.id;else if(b.team===0){delete b.war;cap.order='hold';return;}}}
 if(o?.kind==='hunt'){prey=g.state.boats!.find(x=>x.id===o.target&&x.hp>0);if(!prey||!foes(g,b.team,prey.team)||safe(g,prey)&&!o.own)return goHome(g,b);}
 // A warship, or any ship with an order to guard, turns on an enemy who comes near. Merchants, explorers and passengers never do.
 // The player's own sailing order comes first: a ship told to get away gets away.
 else if(near&&nd<R.sees&&!(b.team===0&&(!o&&cap.order==='move'||o?.kind==='home'))&&g.state.conflict!=='quiet'&&(o?.kind==='guard'||o?.kind==='hold'||o?.kind!=='land'&&isWarship(g,b)&&!tradeOfHull(g,b.id)&&!men.some(u=>u.frontierArrival&&u.frontierArrival.phase!=='raid'||u.expedition||u.societyMissionId))&&men.filter(fighter).length>=2)prey=near;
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
const has=(b:Riverboat,part:string)=>!!planTemplate(b.planId??'')?.sections.includes(part);
/** What this ship can be told to do. */
export const waysOf=(g:Game,b:Riverboat):('ram'|'board'|'fire')[]=>{const d=designOfBoat(g,b.id);return[...(d.ram>=1?['ram' as const]:[]),...(batteryOf(b)?.kind==='shell'?[]:['board' as const]),'fire' as const];};
function engage(g:Game,b:Riverboat,men:Unit[],t:Riverboat,them:Unit[]){
 const d=designOfBoat(g,b.id),cap=men.find(u=>u.id===b.captain)!,range=dist(b,t),w=batteryOf(b),dx=(t.x-b.x)/Math.max(1,range),dz=(t.z-b.z)/Math.max(1,range),way=b.way;
 if(d.ram>=1&&them.length&&range>4&&(way===undefined||way==='ram')){
  // The beak is for her side. From ahead or astern the helmsman first goes round to lie beside her, then turns in and runs through.
  const side=Math.abs(Math.sin(Math.atan2(dx,dz)-t.facing)),m=mem(g).swing,s=m.get(b.id),now=g.state.time;
  if(side<.6&&range>12&&range<70&&!(s&&s.target===t.id&&s.until<=now)){if(!s||s.target!==t.id)m.set(b.id,{target:t.id,until:now+R.swingSeconds});const px=Math.cos(t.facing),pz=-Math.sin(t.facing),k=(b.x-t.x)*px+(b.z-t.z)*pz<0?-1:1;to(g,b,cap,t.x+px*k*R.abeam,t.z+pz*k*R.abeam);return;}
  if(s&&s.until<=now-R.swingSeconds)m.delete(b.id);to(g,b,cap,t.x+dx*9,t.z+dz*9);return;}
 const td=designOfBoat(g,t.id),board=men.filter(fighter).length*Math.max(.3,designStrength(d,'boarding',men.length)),repel=them.reduce((n,u)=>n+(fighter(u)?1:.35),0)*Math.max(.3,designStrength(td,'boarding',them.length)+.2);
 const shooters=men.filter(u=>u.range>4).length,off=way==='fire'||way===undefined&&(w?t.hp>boatClass(t).maxHp*.3||w.kind==='shell':!has(b,'fighting.plank')&&shooters>=men.length*.3&&board<repel*1.2);
 if(off&&(w||shooters)){const want=w?w.stand:R.standOff,ram=batteryOf(b)?.side;if(range>want+6)to(g,b,cap,t.x-dx*want,t.z-dz*want);else if(range<want-14)to(g,b,cap,b.x-dx*14,b.z-dz*14);
  // guns along the side: she sails on across the enemy's front instead of lying still
  else if(ram){const across=Math.cos(b.facing)*dz+Math.sin(b.facing)*dx,turn=Math.sin(b.facing-Math.atan2(dx,dz))>=0?1:-1;if(cap.order!=='move'||Math.abs(across)>.75)to(g,b,cap,b.x+dz*turn*30+dx*(range-want)*.4,b.z-dx*turn*30+dz*(range-want)*.4);}
  else{cap.order='hold';b.facing=Math.atan2(dx,dz)+Math.PI/2;cap.facing=b.facing;}return;}
 const why=boardingIssue(g,b.id,t.id,b.team);if(!why){ensureNaval(g);beginBoarding(g,b.id,t.id,b.team);return;}
 to(g,b,cap,t.x,t.z);
}
/** Guns stand along the sides: she must lie with her side to the mark. Lying still she is turned; under way she fires only at what is abeam. */
function broadsideOn(g:Game,b:Riverboat,p:P,men:Unit[]):boolean{const a=Math.atan2(p.x-b.x,p.z-b.z);if(Math.abs(Math.sin(a-b.facing))>.55)return true;const cap=men.find(u=>u.id===b.captain);if(!cap||cap.order==='move')return false;b.facing=a+Math.PI/2;cap.facing=b.facing;return true;}
function shoot(g:Game,b:Riverboat,men:Unit[],near:Riverboat|undefined,nd:number,crew:Map<number,Unit[]>,m:Mem,dt:number){
 const now=g.state.time;
 if(near&&nd<=R.bowReach+4&&!navalState(g)?.boardings.some(x=>x.attackerBoat===b.id&&x.targetBoat===near.id)){
  const marks=crew.get(near.id)!,helm=men.length>1?b.captain:undefined;
  for(const u of men){if(u.id===helm||u.range<=4||!fighter(u))continue;u.cd-=dt;if(u.cd>0)continue;const reach=Math.max(12,Math.min(R.bowReach,u.range*1.1));if(dist(u,near)>reach+3)continue;
   const mark=marks[(u.id+Math.floor(now/R.loose))%marks.length];if(!mark||mark.hp<=0)continue;u.cd=R.loose*(.85+((u.id*37)%10)/33);g.fireArrow(u,mark);
   if((g.tribe(b.team)?.age??0)>=R.fireAge&&!near.burning&&roll(g,u.id)<R.fireChance*(g.state.weather==='rain'||g.state.weather==='storm'?.15:1)){near.burning=1;noteEvent(g,{kind:'ram',team:b.team,other:near.team,text:'Fire arrows set a ship alight'});if(near.team===0)g.banner('One of our ships is on fire',5);}}
 }
 const w=batteryOf(b);if(!w||(m.guns.get(b.id)??0)>now)return;
 const it=g.tribe(b.team).items;if(w.powder>0&&b.team!==3&&(it?.gunpowder??0)<w.powder)return;const alongside=(x:Riverboat)=>navalState(g)?.boardings.some(q=>q.attackerBoat===b.id&&q.targetBoat===x.id||q.attackerBoat===x.id&&q.targetBoat===b.id);
 let shot=false;const mark=near&&nd<=w.reach&&!alongside(near)?near:undefined;
 if(mark&&(!w.side||broadsideOn(g,b,mark,men))){salvo(g,b,men,mark);shot=true;}
 else if(!mark&&w.powder>0){const s=g.state.buildings.filter(s=>s.hp>0&&s.team!==b.team&&foes(g,b.team,s.team)&&(b.war?.kind==='hold'||b.war?.own||s.type==='watchtower'||s.type==='keep')&&dist(s,b)<=w.reach*.8).sort((p,q)=>dist(p,b)-dist(q,b))[0];if(s&&(!w.side||broadsideOn(g,b,s,men))){wreck(g,s,R.shoreGun*designOfBoat(g,b.id).missiles,'ships’ guns brought it down');shot=true;if(sailInSight(g,b))g.onSfx('collapse',b);}}
 if(shot){m.guns.set(b.id,now+w.seconds*(.9+((b.id*37)%10)/50));if(b.team!==3&&it&&w.powder)it.gunpowder=(it.gunpowder??0)-w.powder;}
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
 return !def.some(fighter)&&!isWarship(g,t)?more>=R.yieldAt:seconds>8&&t.team!==3&&more>=R.surrenderAt;}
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
 if(b.way!==undefined&&!['ram','board','fire'].includes(b.way))delete b.way;if(b.sunkAt!==undefined&&!num(b.sunkAt))delete b.sunkAt;
 if(b.oars!==undefined&&(!num(b.oars)||b.oars<0||b.oars>=1))delete b.oars;
 if(b.burning!==undefined&&(!num(b.burning)||b.burning<=0||b.burning>10))delete b.burning;
 if(b.prize!==undefined&&(!Array.isArray(b.prize)||b.prize.length>16||b.prize.some(l=>!l||typeof l.kind!=='string'||!num(l.amount)||l.amount<0||l.amount>1e6)))delete b.prize;}});
