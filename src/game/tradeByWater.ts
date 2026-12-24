/** Trade between peoples by water. One rule for every people: when both ends can reach the same water and an idle hull is at hand,
 * the goods go by boat if that brings more home for the time it takes than walking would. The crew carry the goods to the hull load by
 * load, row or sail, carry them up to the hall, bring the payment back down, and unload at home. A lost hull takes its hold with it. */
import type {Game} from './sim';
import type {Building,GameState,Unit} from './types';
import type {Riverboat} from './boats';
import {boardRiverboat,boatCrew,commandRiverboat,landRiverboat,riverboatDestination} from './boats';
import {BOAT_STRIDE,boatClass,boatServiceProject} from './boatClasses';
import {sailRigProject,toggleSail} from './boatSailing';
import {SAILING_RULES} from './sailingRules';
import {windNow,sailPolar,offWindAngle,strengthFactor} from './wind';
import {seaExplorationOwnsBoat} from './seaExplorationReservations';
import {observedCoastalLandings} from './coastalStrategy';
import {observedSeaStorm} from './seaStorms';
import {portBlockaded,vesselOf} from './navalPorts';
import {requestWaterNavigation} from './waterTravel';
import {waterRoute} from './tradeFleet';
import {driftAt} from './riverCurrents';
import {holdLoads,holdOf,loadOf} from './shipHold';
import {recordHoldDelivery} from './boatPractice';
import {supplyDrops,supplyApproach,supplyReached} from './campAnchor';
import {localSettlementHall} from './barter';
import {containerCarryBonus} from './containers';
import {FOOD_KINDS} from './pantry';
import {validFoodLots,type CarriedFoodLots} from './tradeFood';
import {UNITS} from './constants';
import {TRADE_GOODS,abortTrade,addStock,capacity,finishOffer,observePartnerStock,setCarry,tradeReceipt,type GoodKind,type TradeLine,type TradeOffer} from './tradeNeeds';

type P={x:number;z:number};
export type WaterLeg='load'|'out'|'deal'|'back'|'unload';
export type HoldLot={kind:GoodKind;amount:number;foodLots?:CarriedFoodLots};
/** The voyage of one offer. `room` is the hull's hold in loads when the bargain was struck; `seconds` the expected crossing one way. */
export type WaterTrip={v:1;boatId:number;room:number;leg:WaterLeg;since:number;homeSea:P;homeLand:P;farSea:P;farLand:P;seconds:number;hold:HoldLot[]};
export const WATER_TRADE_RULES={mooredMetres:24,landingMetres:8,bankMetres:16,atHullMetres:10,crew:3,/** a walker's straight line is shorter than the way walked */landDetour:1.35,landPace:.85,minimumMakingWay:.4,cacheSeconds:60,/** seconds beyond three times the expected crossing before a voyage gives up */patience:420,shoreSeconds:900} as const;
const R=WATER_TRADE_RULES,dist=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z),at=(p:P):P=>({x:p.x,z:p.z});

/** Metres a second a loaded hull makes on still water with this many rowers. */
export function hullPace(b:Riverboat,rowers:number){return UNITS.worker.speed*BOAT_STRIDE*(b.hullClass?boatClass(b).speed:1)*Math.pow(Math.max(1,rowers),.12)*.85;}
/** Seconds to follow a course from a to b (or back), with the river under it and the wind on any sail. Infinity where the stream is too strong. */
export function courseSeconds(g:Game,points:readonly P[],b:Riverboat,rowers:number,back=false){
 const line=back?[...points].reverse():points,pace=hullPace(b,rowers),wind=b.sailRig&&b.sailRig.condition>0?windNow(g.state):undefined;let t=0;
 for(let i=1;i<line.length;i++){const a=line[i-1],c=line[i],len=dist(a,c);if(len<.01)continue;
  const ux=(c.x-a.x)/len,uz=(c.z-a.z)/len,sail=wind?SAILING_RULES.forceScale*strengthFactor(wind.strength)*sailPolar(offWindAngle(Math.atan2(ux,uz),wind)):0,n=Math.max(1,Math.ceil(len/24));
  for(let k=0;k<n;k++){const f=(k+.5)/n,d=driftAt(g,a.x+(c.x-a.x)*f,a.z+(c.z-a.z)*f),v=pace*(1+sail)+d.x*ux+d.z*uz;if(v<R.minimumMakingWay)return Infinity;t+=len/n/v;}}
 return t;
}
/** Hulls of this people lying idle at their own dock. */
export function idleHulls(g:Game,team:number):Riverboat[]{
 const docks=g.state.buildings.filter(d=>d.team===team&&d.type==='dock'&&d.hp>0&&g.finished(d));if(!docks.length)return[];
 return(g.state.boats??[]).filter(b=>b.team===team&&b.hp>0&&!b.exploration&&!boatServiceProject(g,b.id)&&!sailRigProject(g,b.id)&&!seaExplorationOwnsBoat(g,b.id)&&!vesselOf(g,b.id)
  &&!g.state.coastalVoyages?.some(v=>v.boatId===b.id&&v.phase!=='complete'&&v.phase!=='lost')&&!g.state.playerSeaVoyages?.some(v=>v.boat===b.id)&&!boatCrew(g,b.id).length&&docks.some(d=>dist(d,b)<=R.mooredMetres)).sort((a,b)=>holdLoads(b)-holdLoads(a)||a.id-b.id);
}
/** Dry standing ground beside moored water, on the same side as `to`. */
export function bankNear(g:Game,near:P,to:P):P|null{
 for(let r=0;r<=R.bankMetres;r+=2)for(let i=0;i<24;i++){const a=i*Math.PI/12,x=near.x+Math.cos(a)*r,z=near.z+Math.sin(a)*r;
  if(!g.walkable(x,z)||g.height(x,z)<=g.waterAt(x,z)+.3||!g.workBoard.connected(g,x,z,to.x,to.z))continue;
  if([[-1,0],[1,0],[0,-1],[0,1]].every(([dx,dz])=>g.walkable(x+dx,z+dz)))return{x,z};}
 return null;
}
/** Landings by a hall that this people has itself seen. */
export type HallSite=Pick<Building,'team'|'x'|'z'>;
export function knownLandings(g:Game,team:number,hall:HallSite){return observedCoastalLandings(g,team,hall,team===0?(x,z)=>g.exploredAt(x,z):undefined);}
export type Course={homeSea:P;homeLand:P;farSea:P;farLand:P;points:P[]};
const courses=new WeakMap<Game,{state:GameState;rows:Map<string,{until:number;course:Course|null}>}>();
/** A course from water at `from` to the bank nearest that hall, or null when the two share no water we know of. */
export function courseTo(g:Game,team:number,from:P,hall:HallSite):Course|null{
 if(requestWaterNavigation(g,true).status!=='ready')return null;
 let c=courses.get(g);if(!c||c.state!==g.state)courses.set(g,c={state:g.state,rows:new Map()});
 const key=`${team}:${hall.team}:${Math.round(hall.x)},${Math.round(hall.z)}:${Math.round(from.x)},${Math.round(from.z)}:${g.navigationRevision()}`,old=c.rows.get(key);if(old&&old.until>g.state.time)return old.course;
 if(c.rows.size>64)c.rows.clear();
 const drop=supplyDrops(g,team)[0]??g.campOf(team),homeLand=bankNear(g,from,g.state.units.find(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!u.boat&&dist(u,drop)<60)??drop);let course:Course|null=null;
 if(homeLand&&dist(homeLand,from)<=R.bankMetres)for(const land of knownLandings(g,team,hall).slice(0,12)){const sea=riverboatDestination(g,from,land.x,land.z);if(!sea||dist(sea,land)>R.landingMetres)continue;
  const w=waterRoute(g,from,sea);if(!w)continue;course={homeSea:at(from),homeLand,farSea:sea,farLand:at(land),points:w.points};break;}
 c.rows.set(key,{until:g.state.time+R.cacheSeconds,course});return course;
}
const landSeconds=(g:Game,team:number,hall:P)=>dist(g.campOf(team),hall)*R.landDetour/(UNITS.worker.speed*R.landPace);
/** Expected seconds for the whole round trip of a cargo by water: the crossing both ways and the carrying at each end. */
export function voyageSeconds(g:Game,team:number,b:Riverboat,c:Course,hall:P,loads:number,crew=2){
 const out=courseSeconds(g,c.points,b,crew),back=courseSeconds(g,c.points,b,crew,true),trips=Math.max(1,Math.ceil(loads/crew)),walk=UNITS.worker.speed*R.landPace;
 return{out,back,total:out+back+(2*trips*(dist(c.farLand,hall)+dist(c.homeLand,supplyDrops(g,team)[0]??g.campOf(team))))*1.2/walk};
}
export const joinedByLand=(g:Game,team:number,hall:P)=>{const h=g.campOf(team);return g.workBoard.connected(g,h.x,h.z,hall.x,hall.z);};
/** By land or by water? Returns null when neither is possible, {} for a walk, or the voyage. */
export function chooseWay(g:Game,team:number,hall:Building,kind:GoodKind,want:number,/** the cargo is more than people can carry */mustShip=false):{water?:WaterTrip}|null{
 const land=!mustShip&&joinedByLand(g,team,hall),lot=TRADE_GOODS[kind].maxLot;
 // A short walk with a small load needs no boat, and most trades are that.
 if(land&&want<=lot&&dist(g.campOf(team),hall)<60)return{};
 if(portBlockaded(g,team)||portBlockaded(g,hall.team))return land?{}:null;
 let best:{trip:WaterTrip;per:number}|undefined;
 for(const b of idleHulls(g,team)){const c=courseTo(g,team,b,hall);if(!c)continue;
  const room=holdLoads(b),amount=Math.max(1,Math.min(want,holdOf(room,kind))),v=voyageSeconds(g,team,b,c,hall,amount/loadOf(kind));if(!Number.isFinite(v.total))continue;
  const per=v.total/amount;if(!best||per<best.per)best={per,trip:{v:1,boatId:b.id,room,leg:'load',since:g.state.time,homeSea:c.homeSea,homeLand:c.homeLand,farSea:c.farSea,farLand:c.farLand,seconds:Math.round(Math.max(v.out,v.back)),hold:[]}};}
 if(!best)return land?{}:null;
 return land&&landSeconds(g,team,hall)*2/Math.max(1,Math.min(want,lot))<=best.per?{}:{water:best.trip};
}
/** At departure: the same bargain on whichever idle hull can still take it. */
export function readyTrip(g:Game,o:TradeOffer,hall:Building|undefined):WaterTrip|undefined{
 if(!o.water||!hall)return undefined;const fits=(b:Riverboat)=>o.give.amount<=holdOf(holdLoads(b),o.give.kind)&&o.get.amount<=holdOf(holdLoads(b),o.get.kind);
 const hulls=idleHulls(g,o.from),b=hulls.find(b=>b.id===o.water!.boatId&&fits(b))??hulls.find(fits);if(!b)return undefined;
 const c=courseTo(g,o.from,b,hall);if(!c)return undefined;const out=courseSeconds(g,c.points,b,2),back=courseSeconds(g,c.points,b,2,true);if(!Number.isFinite(out+back))return undefined;
 return{v:1,boatId:b.id,room:holdLoads(b),leg:'load',since:g.state.time,homeSea:c.homeSea,homeLand:c.homeLand,farSea:c.farSea,farLand:c.farLand,seconds:Math.round(Math.max(out,back)),hold:[]};
}
/** Hands for the voyage: enough to shift the cargo in a couple of turns, never more than there are seats or people to spare. */
export const crewFor=(g:Game,o:TradeOffer,trip:WaterTrip,spare:number)=>{const b=g.state.boats?.find(b=>b.id===trip.boatId),loads=Math.max(o.give.amount/loadOf(o.give.kind),o.get.amount/loadOf(o.get.kind));return Math.max(1,Math.min(R.crew,b?.capacity??1,spare,Math.ceil(loads/2)));};

// ---- Moving goods. Every step takes an exact amount from one place and puts it in another.
function takeFrom(s:{amount:number;foodLots?:CarriedFoodLots},n:number):{amount:number;foodLots?:CarriedFoodLots}{
 const amount=Math.min(s.amount,n);let foodLots:CarriedFoodLots|undefined;
 if(s.foodLots){if(amount>=s.amount-1e-9)foodLots=s.foodLots;else{foodLots={};let need=amount;const rest={...s.foodLots};for(const k of FOOD_KINDS){const q=Math.min(rest[k]||0,need);if(q>0){foodLots[k]=q;rest[k]!-=q;if(rest[k]!<=1e-9)delete rest[k];need-=q;}if(need<=1e-9)break;}s.foodLots=rest;}}
 s.amount-=amount;if(s.amount<=1e-9){s.amount=0;delete s.foodLots;}
 return{amount,...(foodLots?{foodLots}:{})};
}
function stow(w:WaterTrip,l:HoldLot){const h=w.hold.find(h=>h.kind===l.kind);if(!h){w.hold.push({kind:l.kind,amount:l.amount,...(l.foodLots?{foodLots:{...l.foodLots}}:{})});return;}
 h.amount+=l.amount;if(l.foodLots){h.foodLots??={};for(const k of FOOD_KINDS)if(l.foodLots[k])h.foodLots[k]=(h.foodLots[k]||0)+l.foodLots[k]!;}}
const armful=(g:Game,u:Unit,k:GoodKind)=>Math.max(1,Math.floor(capacity(u,k)*containerCarryBonus(g,u.team,k)));
function shoulder(g:Game,o:TradeOffer,u:Unit,l:HoldLot){o.lines.push({unitId:u.id,...l} as TradeLine);setCarry(u,o.lines);}
function setDown(o:TradeOffer,u:Unit,l:TradeLine){o.lines=o.lines.filter(x=>x!==l);setCarry(u,o.lines);}
const unitOf=(g:Game,id:number)=>g.state.units.find(u=>u.id===id);
const hullOf=(g:Game,w:WaterTrip)=>g.state.boats?.find(b=>b.id===w.boatId&&b.hp>0);
const turn=(g:Game,o:TradeOffer,leg:WaterLeg)=>{o.water!.leg=leg;o.water!.since=g.state.time;};

/** One of the crew, ashore. */
export function waterTradeAI(g:Game,o:TradeOffer,u:Unit,dt:number):boolean{
 const w=o.water!,b=hullOf(g,w);if(!b||u.boat||u.hullRecovery)return true;
 const land=w.leg==='deal'?w.farLand:w.homeLand,walk=(p:P,text:string)=>{u.order='hold';u.workReason=text;u.tx=p.x;u.tz=p.z;g.steer(u,dt);},wait=(text:string)=>{u.order='hold';u.workReason=text;};
 const atHull=dist(u,land)<=2.5||dist(u,b)<=R.atHullMetres,line=o.lines.find(l=>l.unitId===u.id);
 const board=()=>{if(!atHull&&dist(u,b)>20)walk(land,'Going down to the boat');else if(!boardRiverboat(g,b.id,[u],o.from,true))walk(land,'Going down to the boat');};
 const stores=()=>{for(const d of supplyDrops(g,o.from)){const p=supplyApproach(g,u,d);if(!p)continue;if(supplyReached(g,u,d,p))return true;walk(p,line?'Carrying goods up to the stores':'Going to the stores for the cargo');return false;}wait('No way to the stores');return false;};
 const lift=(kinds?:GoodKind)=>{const h=w.hold.find(h=>h.amount>0&&(!kinds||h.kind===kinds));if(!h)return false;if(!atHull)walk(land,'Fetching goods from the boat');else{const n=takeFrom(h,armful(g,u,h.kind));w.hold=w.hold.filter(h=>h.amount>0);shoulder(g,o,u,{kind:h.kind,...n});}return true;};
 if(w.leg==='load'){
  if(line){if(!atHull)walk(land,'Loading the boat');else{setDown(o,u,line);stow(w,line);}return true;}
  if(o.give.amount>0){if(stores()){const n=takeFrom(o.give,armful(g,u,o.give.kind)),l={kind:o.give.kind,...n};tradeReceipt(g,o,'loaded',o.from,l.kind,l.amount,u.id);shoulder(g,o,u,l);}return true;}
  board();return true;
 }
 if(w.leg==='unload'){
  if(line){if(stores()){const home=line.kind===o.get.kind;addStock(g,o.from,line.kind,line.amount,undefined,undefined,line.foodLots);tradeReceipt(g,o,home?'delivered':'refunded',o.from,line.kind,line.amount,u.id,home?o.fairGet:undefined);
    if(home){o.getDelivered=(o.getDelivered||0)+line.amount;recordHoldDelivery(g,b,line.amount);}setDown(o,u,line);}return true;}
  if(!lift())wait('Home from trading');return true;
 }
 if(w.leg!=='deal')return true;
 const leaving=o.phase==='aborting',hall=localSettlementHall(g,u,o.to);
 if(line&&(leaving||line.kind===o.get.kind)){if(!atHull)walk(land,'Carrying goods down to the boat');else{setDown(o,u,line);stow(w,line);}return true;}
 if(line){if(!hall){walk(o.hall,'Carrying goods up to their hall');return true;}
  addStock(g,o.to,line.kind,line.amount,undefined,undefined,line.foodLots);tradeReceipt(g,o,'paid',o.to,line.kind,line.amount,u.id);o.giveDelivered=(o.giveDelivered||0)+line.amount;recordHoldDelivery(g,b,line.amount);setDown(o,u,line);
  if(o.giveDelivered===undefined||o.giveDelivered<(o.quoted?.giveAmount??0)-1e-6){payUp(g,o,u);return true;}
  observePartnerStock(g,o.from,o.to,u);o.paid=true;o.phase='returning';o.reason='Carrying the payment down to the boat';payUp(g,o,u);return true;}
 if(!leaving&&lift(o.give.kind))return true;
 if(!leaving&&due(o)>0){if(hall)payUp(g,o,u);else walk(o.hall,'Going up for the rest of the payment');return true;}
 if(!leaving&&!o.paid){wait('Waiting for the others at the landing');return true;}
 board();return true;
}
/** What the partner owes for the goods it has so far received: goods and payment change hands side by side, so neither has to trust the other with all of it. */
function due(o:TradeOffer){const all=o.quoted?.getAmount??0,sent=o.quoted?.giveAmount||1,taken=all-o.get.amount;return Math.min(o.get.amount,(o.paid?all:Math.floor(all*(o.giveDelivered||0)/sent))-taken);}
function payUp(g:Game,o:TradeOffer,u:Unit){const n=Math.min(due(o),armful(g,u,o.get.kind));if(n<=0)return;const l={kind:o.get.kind,...takeFrom(o.get,n)};tradeReceipt(g,o,'loaded',o.to,l.kind,l.amount,u.id,o.fairGet);shoulder(g,o,u,l);}

/** The voyage itself: casting off, making the crossing, tying up. */
export function tickWaterTrade(g:Game,o:TradeOffer){
 const w=o.water!,b=hullOf(g,w),crew=o.carriers.map(id=>unitOf(g,id)!);
 if(!b){w.hold=lose(g,o);o.reason='The boat was lost with what was in it';finishOffer(g,o,'failed','boat-lost');return;}
 const age=g.state.time-w.since,aboard=crew.length>0&&crew.every(u=>u.boat?.id===b.id&&u.boat.phase==='aboard'),ashore=crew.every(u=>!u.boat);
 const sail=(p:P)=>{if(b.sailRig&&!b.sailRig.raised&&b.sailRig.condition>0)toggleSail(g,b.id,true,o.from);return commandRiverboat(g,b.id,p.x,p.z,true);};
 const reach=(p:P,land:P,next:WaterLeg)=>{const cap=unitOf(g,b.captain??-1);if(dist(b,p)<3){if(landRiverboat(g,b.id,land)||landRiverboat(g,b.id))turn(g,o,next);}else if(cap&&cap.order!=='move')sail(p);};
 if(w.leg==='load'){if(age>R.shoreSeconds){abortTrade(g,o,'loading-timeout');return;}
  if(o.give.amount<=0&&!o.lines.length&&aboard&&sail(w.farSea)){turn(g,o,'out');o.phase='outbound';o.startedAt=g.state.time;o.reason='Crossing the water with the goods';}
  return;}
 if(w.leg==='out'){
  const why=o.phase==='aborting'?'':g.isFoe(o.from,o.to)?'became-foe':observedSeaStorm(g,b)?'storm':age>w.seconds*3+R.patience?'journey-timeout':'';
  if(why)abortTrade(g,o,why);
  if(o.phase==='aborting'){if(sail(w.homeSea))turn(g,o,'back');return;}
  reach(w.farSea,w.farLand,'deal');return;}
 if(w.leg==='deal'){
  if(o.phase==='outbound'&&(g.isFoe(o.from,o.to)||age>R.shoreSeconds))abortTrade(g,o,g.isFoe(o.from,o.to)?'became-foe':'journey-timeout');
  else if(o.phase==='returning'&&age>R.shoreSeconds*2)abortTrade(g,o,'journey-timeout');
  if(aboard&&!o.lines.length&&sail(w.homeSea))turn(g,o,'back');return;}
 if(w.leg==='back'){reach(w.homeSea,w.homeLand,'unload');if(age>w.seconds*6+R.patience*3)finishOffer(g,o,'failed','journey-timeout');return;}
 if(ashore&&!o.lines.length&&!w.hold.length){finishOffer(g,o,o.paid?'complete':'failed',o.paid?'Delivered':o.reason);return;}
 if(age>R.shoreSeconds*2)finishOffer(g,o,o.paid?'complete':'failed',o.paid?'Delivered':o.reason);
}
function lose(g:Game,o:TradeOffer):HoldLot[]{for(const l of o.water!.hold){o.lostAmount+=l.amount;tradeReceipt(g,o,'lost',o.from,l.kind,l.amount);}return[];}
/** Called once as an offer ends: whatever is still in the hull or on somebody's back is settled where it lies. */
export function closeWaterTrade(g:Game,o:TradeOffer){
 const w=o.water!,b=hullOf(g,w),home=w.leg==='load'||w.leg==='unload';
 if(home)for(const l of w.hold){addStock(g,o.from,l.kind,l.amount,undefined,undefined,l.foodLots);tradeReceipt(g,o,'refunded',o.from,l.kind,l.amount);}else lose(g,o);w.hold=[];
 for(const l of [...o.lines]){const u=unitOf(g,l.unitId);if(home){addStock(g,o.from,l.kind,l.amount,undefined,undefined,l.foodLots);if(u)setDown(o,u,l);}tradeReceipt(g,o,'refunded',o.from,l.kind,l.amount,l.unitId);}
 o.lines=[]; // away from home the goods stay on the back of whoever has them
 if(b&&boatCrew(g,b.id).some(u=>o.carriers.includes(u.id)))landRiverboat(g,b.id);
}
export function validWaterTrip(w:unknown,s:GameState):boolean{
 if(w===undefined)return true;if(!w||typeof w!=='object')return false;const t=w as WaterTrip,half=(s.worldOptions?.size||1040)/2,fin=(n:unknown,max=1e9)=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=max,point=(p:P)=>!!p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.abs(p.x)<=half&&Math.abs(p.z)<=half;
 return t.v===1&&Number.isSafeInteger(t.boatId)&&t.boatId>0&&t.boatId<s.nextId&&fin(t.room,400)&&['load','out','deal','back','unload'].includes(t.leg)&&fin(t.since,s.time+1)&&fin(t.seconds,1e5)&&[t.homeSea,t.homeLand,t.farSea,t.farLand].every(point)&&Array.isArray(t.hold)&&t.hold.length<=2
  &&t.hold.every(l=>!!l&&Object.hasOwn(TRADE_GOODS,l.kind)&&fin(l.amount,1e5)&&(l.foodLots===undefined||l.kind==='food'&&validFoodLots(l.foodLots,l.amount)));
}
