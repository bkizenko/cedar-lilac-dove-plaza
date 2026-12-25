/** Trade between peoples by water. One rule for every people: when both ends can reach the same water and an idle hull is at hand,
 * the goods go by boat if that brings more home for the time it takes than walking would. The crew carry the goods to the hull load by
 * load, row or sail, carry them up to the hall, bring the payment back down, and unload at home. A lost hull takes its hold with it. */
import type {Game} from './sim';
import type {Building,GameState,Unit} from './types';
import type {Riverboat} from './boats';
import {windDrive,boardRiverboat,boatCrew,commandRiverboat,landRiverboat,riverboatDestination} from './boats';
import {BOAT_STRIDE,boatClass,boatServiceProject} from './boatClasses';
import {sailRigProject,toggleSail} from './boatSailing';
import {SAILING_RULES} from './sailingRules';
import {windNow,sailPolar,offWindAngle,strengthFactor} from './wind';
import {seaExplorationOwnsBoat} from './seaExplorationReservations';
import {observedCoastalLandings} from './coastalStrategy';
import {knownStructures} from './structureKnowledge';
import {observedSeaStorm} from './seaStorms';
import {portBlockaded,vesselOf} from './navalPorts';
import {requestWaterNavigation} from './waterTravel';
import {waterRoute} from './tradeFleet';
import {driftAt} from './riverCurrents';
import {VOYAGES_MOST,holdLoads,holdOf,loadOf} from './shipHold';
import {recordHoldDelivery} from './boatPractice';
import {planTemplate} from './ships/sections';
import {seaThreat} from './sea/war';
import {dockAt,harbourOf,quayHandling} from './sea/harbour';
import {hasWork} from './navalPorts';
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
export type WaterTrip={v:1;boatId:number;room:number;leg:WaterLeg;since:number;homeSea:P;homeLand:P;farSea:P;farLand:P;seconds:number;hold:HoldLot[];/** crossings already made for this bargain: a cargo of any size goes in as many as it takes */voyage?:number;/** ships of one bargain sail together */convoy?:number;/** times weather sent her home */turned?:number};
export const WATER_TRADE_RULES={mooredMetres:24,landingMetres:8,bankMetres:16,atHullMetres:10,crew:3,crewMost:14,/** seconds a loaded ship waits for the others of its convoy */convoyWait:150,/** a walker's straight line is shorter than the way walked */landDetour:1.35,landPace:.85,minimumMakingWay:.4,cacheSeconds:60,/** seconds beyond three times the expected crossing before a voyage gives up */patience:420,shoreSeconds:900} as const;
const R=WATER_TRADE_RULES,dist=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z),at=(p:P):P=>({x:p.x,z:p.z});

/** Metres a second a loaded hull makes on still water with this many rowers. */
export function hullPace(b:Riverboat,rowers:number){return UNITS.worker.speed*BOAT_STRIDE*(b.hullClass?boatClass(b).speed:1)*Math.pow(Math.max(1,rowers),.12)*.85;}
/** Seconds to follow a course from a to b (or back), with the river under it and the wind on any sail. Infinity where the stream is too strong. */
export function courseSeconds(g:Game,points:readonly P[],b:Riverboat,rowers:number,back=false){
 const line=back?[...points].reverse():points,pace=hullPace(b,rowers),wind=b.sailRig&&b.sailRig.condition>0?windNow(g.state):undefined;let t=0;
 for(let i=1;i<line.length;i++){const a=line[i-1],c=line[i],len=dist(a,c);if(len<.01)continue;
  const ux=(c.x-a.x)/len,uz=(c.z-a.z)/len,drive=windDrive(g,{...b,x:a.x,z:a.z},Math.atan2(ux,uz)),sail=wind?SAILING_RULES.forceScale*strengthFactor(wind.strength)*sailPolar(offWindAngle(Math.atan2(ux,uz),wind)):0,n=Math.max(1,Math.ceil(len/24));
  for(let k=0;k<n;k++){const f=(k+.5)/n,d=driftAt(g,a.x+(c.x-a.x)*f,a.z+(c.z-a.z)*f),v=pace*drive*(1+sail)+d.x*ux+d.z*uz;if(v<R.minimumMakingWay)return Infinity;t+=len/n/v;}}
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
/** Landings by a hall that this people has itself seen. Who knows where the hall stands but never saw its beach looks for one when the ship is there: any master follows a shore. */
export type HallSite=Pick<Building,'team'|'x'|'z'>;
export function knownLandings(g:Game,team:number,hall:HallSite){
 const seen=observedCoastalLandings(g,team,hall,team===0?(x,z)=>g.exploredAt(x,z):undefined);if(seen.length)return seen;
 const heard=team===0?g.exploredAt(hall.x,hall.z):knownStructures(g,team,hall.team).some(f=>f.site.type==='townhall'&&Math.hypot(f.site.x-hall.x,f.site.z-hall.z)<4);
 return heard?observedCoastalLandings(g,team,hall,()=>true):seen;
}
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
const draftOfHull=(b:Riverboat)=>boatClass(b).draftM??.3;
/** Where the partner takes the goods: at the water if its harbour has a warehouse there, else up at the hall. */
function dealPoint(g:Game,team:number,farSea:P,hall:P):P{const d=dockAt(g,farSea,team);return d&&hasWork(g,d.id,'warehouse')?d:hall;}
/** Expected seconds for the whole round trip of a cargo by water: the crossing both ways and the carrying at each end. A good quay moves more for every walk, so a big cargo through a big harbour takes little more time than a small one. */
export function voyageSeconds(g:Game,team:number,b:Riverboat,c:Course,hall:HallSite,loads:number,crew=Math.max(2,Math.min(handsFor(b),Math.ceil(loads/6)))){
 const out=courseSeconds(g,c.points,b,crew),back=courseSeconds(g,c.points,b,crew,true),d=draftOfHull(b),turns=(m:number)=>Math.max(1,Math.ceil(loads/crew/m)),walk=UNITS.worker.speed*R.landPace;
 const drops=supplyDrops(g,team),near=drops.length?Math.min(...drops.map(s=>dist(c.homeLand,s))):dist(c.homeLand,g.campOf(team));
 return{out,back,total:out+back+2*(turns(quayHandling(g,c.farSea,d,hall.team))*(4+dist(c.farLand,dealPoint(g,hall.team,c.farSea,hall)))+turns(quayHandling(g,c.homeSea,d,team))*(4+near))*1.2/walk};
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
 if(!o.water||!hall)return undefined;const fits=(b:Riverboat)=>o.give.amount<=holdOf(holdLoads(b),o.give.kind)*VOYAGES_MOST&&o.get.amount<=holdOf(holdLoads(b),o.get.kind)*VOYAGES_MOST;
 const hulls=idleHulls(g,o.from),b=hulls.find(b=>b.id===o.water!.boatId&&fits(b))??hulls.find(fits);if(!b)return undefined;
 const c=courseTo(g,o.from,b,hall);if(!c)return undefined;const out=courseSeconds(g,c.points,b,2),back=courseSeconds(g,c.points,b,2,true);if(!Number.isFinite(out+back))return undefined;
 return{v:1,boatId:b.id,room:holdLoads(b),leg:'load',since:g.state.time,homeSea:c.homeSea,homeLand:c.homeLand,farSea:c.farSea,farLand:c.farLand,seconds:Math.round(Math.max(out,back)),hold:[]};
}
/** More than one hold of goods and more than one ship free: the bargain is shared out, a part to each ship, and they sail together.
 * Called before anything leaves the stores. Returns the parts beyond the first, to be reserved and crewed like any bargain. */
export function shareAmongShips(g:Game,o:TradeOffer,hall:Building|undefined):TradeOffer[]{
 const w=o.water;if(!w||!hall||w.convoy!==undefined||o.phase!=='proposed')return[];
 const need=(l:number)=>Math.max(o.give.amount/holdOf(l,o.give.kind),o.get.amount/holdOf(l,o.get.kind));if(need(w.room)<=1.05)return[];
 const ships=idleHulls(g,o.from).filter(b=>b.id!==w.boatId&&holdLoads(b)>=w.room*.25).slice(0,7),parts:{room:number;trip?:WaterTrip}[]=[{room:w.room}];let room=w.room;
 for(const b of ships){if(need(room)<=1)break;const c=courseTo(g,o.from,b,hall);if(!c)continue;const out=courseSeconds(g,c.points,b,2),back=courseSeconds(g,c.points,b,2,true);if(!Number.isFinite(out+back))continue;
  parts.push({room:holdLoads(b),trip:{v:1,boatId:b.id,room:holdLoads(b),leg:'load',since:g.state.time,homeSea:c.homeSea,homeLand:c.homeLand,farSea:c.farSea,farLand:c.farLand,seconds:Math.round(Math.max(out,back)),hold:[]}});room+=holdLoads(b);}
 if(parts.length<2)return[];
 const all={give:o.give.amount,get:o.get.amount,fair:o.fairGet,volume:o.volume,need:o.needAmount},out:TradeOffer[]=[],convoy=o.id;let give=all.give,get=all.get;
 for(const p of parts.slice(1)){const f=p.room/room,a=Math.floor(all.give*f),b=Math.floor(all.get*f);if(a<TRADE_GOODS[o.give.kind].lot||b<TRADE_GOODS[o.get.kind].lot)continue;give-=a;get-=b;
  out.push({...o,id:g.id(),give:{kind:o.give.kind,amount:a,...(o.give.dish?{dish:o.give.dish}:{})},get:{kind:o.get.kind,amount:b,...(o.get.dish?{dish:o.get.dish}:{})},quoted:{giveAmount:a,getAmount:b},fairGet:all.fair*f,volume:all.volume*f,needAmount:Math.max(1,Math.round(all.need*f)),carriers:[],escorts:[],ready:[],lines:[],hall:{...o.hall},water:{...p.trip!,convoy}});}
 if(!out.length)return[];
 o.give.amount=give;o.get.amount=get;o.quoted={giveAmount:give,getAmount:get};const f=give/all.give;o.fairGet*=f;o.volume*=f;w.convoy=convoy;return out;
}
/** A part no ship could take after all goes back into the first. */
export function takeBack(o:TradeOffer,part:TradeOffer){o.give.amount+=part.give.amount;o.get.amount+=part.get.amount;o.quoted={giveAmount:o.give.amount,getAmount:o.get.amount};o.fairGet+=part.fairGet;o.volume+=part.volume;}
/** Hands a hull can use: her own crew, and more to shift cargo while there are seats. */
export const handsFor=(b:Riverboat)=>Math.min(R.crewMost,b.capacity,Math.max(R.crew,Math.round(holdLoads(b)/8)));
/** Hands for the voyage: enough to shift the cargo in a couple of turns, never more than there are seats or people to spare. */
export const crewFor=(g:Game,o:TradeOffer,trip:WaterTrip,spare:number)=>{const b=g.state.boats?.find(b=>b.id===trip.boatId),loads=Math.min(trip.room,Math.max(o.give.amount/loadOf(o.give.kind),o.get.amount/loadOf(o.get.kind)));return Math.max(1,Math.min(b?handsFor(b):1,spare,Math.ceil(loads/2)));};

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
const hullOf=(g:Game,w:WaterTrip,team:number)=>g.state.boats?.find(b=>b.id===w.boatId&&b.hp>0&&b.team===team);
const turn=(g:Game,o:TradeOffer,leg:WaterLeg)=>{o.water!.leg=leg;o.water!.since=g.state.time;};

const used=(w:WaterTrip)=>w.hold.reduce((n,l)=>n+l.amount/loadOf(l.kind),0);
const coming=(o:TradeOffer)=>o.lines.reduce((n,l)=>n+l.amount/loadOf(l.kind),0);
/** How much more of this good still goes in the hold, counting what is on its way down. */
const space=(o:TradeOffer,k:GoodKind)=>{const w=o.water!;return Math.max(0,Math.floor((Math.max(w.room,TRADE_GOODS[k].maxLot/loadOf(k))-used(w)-coming(o))*loadOf(k)+1e-6));};
/** One of the crew, ashore. What a person carries on each walk is an ordinary load; at a good quay more goes across with it, by handcart, plank and crane. */
export function waterTradeAI(g:Game,o:TradeOffer,u:Unit,dt:number):boolean{
 const w=o.water!,b=hullOf(g,w,o.from);if(!b||u.boat||u.hullRecovery)return true;
 const land=w.leg==='deal'?w.farLand:w.homeLand,walk=(p:P,text:string)=>{u.order='hold';u.workReason=text;u.tx=p.x;u.tz=p.z;g.steer(u,dt);},wait=(text:string)=>{u.order='hold';u.workReason=text;};
 const atHull=dist(u,land)<=2.5||dist(u,b)<=R.atHullMetres,line=o.lines.find(l=>l.unitId===u.id);
 const m=quayHandling(g,b,draftOfHull(b),w.leg==='deal'?o.to:o.from),lot=(k:GoodKind)=>Math.max(1,Math.floor(armful(g,u,k)*Math.min(1,m))),beside=(k:GoodKind)=>m>1?Math.floor(armful(g,u,k)*(m-1)):0;
 const board=()=>{if(!atHull&&dist(u,b)>20)walk(land,'Going down to the boat');else if(!boardRiverboat(g,b.id,[u],o.from,true))walk(land,'Going down to the boat');};
 const stores=()=>{for(const d of supplyDrops(g,o.from).sort((a,c)=>dist(a,land)-dist(c,land))){const p=supplyApproach(g,u,d);if(!p)continue;if(supplyReached(g,u,d,p))return true;walk(p,line?'Carrying goods up to the stores':'Going to the stores for the cargo');return false;}wait('No way to the stores');return false;};
 const lift=(kinds?:GoodKind)=>{const h=w.hold.find(h=>h.amount>0&&(!kinds||h.kind===kinds));if(!h)return false;if(!atHull)walk(land,'Fetching goods from the boat');else{const n=takeFrom(h,lot(h.kind));w.hold=w.hold.filter(h=>h.amount>0);shoulder(g,o,u,{kind:h.kind,...n});}return true;};
 if(w.leg==='load'){
  const k=o.give.kind;
  if(line){if(!atHull)walk(land,'Loading the boat');else{setDown(o,u,line);stow(w,line);const more=Math.min(beside(k),space(o,k),o.give.amount);if(more>0){const n=takeFrom(o.give,more);tradeReceipt(g,o,'loaded',o.from,k,n.amount,u.id);stow(w,{kind:k,...n});}}return true;}
  if(o.give.amount>0&&space(o,k)>=1&&!w.hold.some(h=>h.kind!==k)){if(stores()){const n=takeFrom(o.give,Math.min(lot(k),space(o,k))),l={kind:k,...n};tradeReceipt(g,o,'loaded',o.from,l.kind,l.amount,u.id);shoulder(g,o,u,l);}return true;}
  board();return true;
 }
 if(w.leg==='unload'){
  const home=(l:HoldLot)=>{const own=l.kind===o.get.kind;addStock(g,o.from,l.kind,l.amount,undefined,undefined,l.foodLots);tradeReceipt(g,o,own?'delivered':'refunded',o.from,l.kind,l.amount,u.id,own?o.fairGet:undefined);if(own){o.getDelivered=(o.getDelivered||0)+l.amount;recordHoldDelivery(g,b,l.amount);}};
  if(line){if(stores()){home(line);const h=w.hold.find(h=>h.kind===line.kind),more=h?beside(h.kind):0;if(h&&more>0){home({kind:h.kind,...takeFrom(h,more)});w.hold=w.hold.filter(h=>h.amount>0);}setDown(o,u,line);}return true;}
  if(!lift())wait('Home from trading');return true;
 }
 if(w.leg!=='deal')return true;
 const leaving=o.phase==='aborting',point=dealPoint(g,o.to,b,o.hall),hall=point===o.hall?!!localSettlementHall(g,u,o.to):dist(u,point)<=9;
 const pay=(l:HoldLot)=>{addStock(g,o.to,l.kind,l.amount,undefined,undefined,l.foodLots);tradeReceipt(g,o,'paid',o.to,l.kind,l.amount,u.id);o.giveDelivered=(o.giveDelivered||0)+l.amount;recordHoldDelivery(g,b,l.amount);};
 if(line&&(leaving||line.kind===o.get.kind)){if(!atHull)walk(land,'Carrying goods down to the boat');else{setDown(o,u,line);stow(w,line);
   const more=leaving?0:Math.min(beside(line.kind),due(o),space(o,line.kind));if(more>=1){const n=takeFrom(o.get,more);tradeReceipt(g,o,'loaded',o.to,line.kind,n.amount,u.id,o.fairGet);stow(w,{kind:line.kind,...n});}}return true;}
 if(line){if(!hall){walk(point,point===o.hall?'Carrying goods up to their hall':'Carrying goods onto their quay');return true;}
  pay(line);const h=w.hold.find(h=>h.kind===line.kind),more=h?beside(h.kind):0;if(h&&more>0){pay({kind:h.kind,...takeFrom(h,more)});w.hold=w.hold.filter(h=>h.amount>0);}setDown(o,u,line);
  if(o.giveDelivered===undefined||o.giveDelivered<(o.quoted?.giveAmount??0)-1e-6){payUp(g,o,u,lot);return true;}
  observePartnerStock(g,o.from,o.to,u);o.paid=true;o.phase='returning';o.reason='Carrying the payment down to the boat';payUp(g,o,u,lot);return true;}
 if(!leaving&&lift(o.give.kind))return true;
 if(!leaving&&due(o)>0&&space(o,o.get.kind)>=1){if(hall)payUp(g,o,u,lot);else walk(point,'Going up for the rest of the payment');return true;}
 if(!leaving&&!o.paid&&o.give.amount<=0){wait('Waiting for the others at the landing');return true;}
 board();return true;
}
/** What the partner owes for the goods it has so far received: goods and payment change hands side by side, so neither has to trust the other with all of it. */
function due(o:TradeOffer){const all=o.quoted?.getAmount??0,sent=o.quoted?.giveAmount||1,taken=all-o.get.amount;return Math.min(o.get.amount,(o.paid?all:Math.floor(all*(o.giveDelivered||0)/sent+1e-6))-taken);}
function payUp(g:Game,o:TradeOffer,u:Unit,lot:(k:GoodKind)=>number){const n=Math.min(due(o),lot(o.get.kind),space(o,o.get.kind));if(n<1)return;const l={kind:o.get.kind,...takeFrom(o.get,n)};tradeReceipt(g,o,'loaded',o.to,l.kind,l.amount,u.id,o.fairGet);shoulder(g,o,u,l);}

const coalFor=(b:Riverboat)=>planTemplate(b.planId??'')?.fuel??0;
/** A steamer sails only with coal in her bunkers. */
function fuelled(g:Game,o:TradeOffer,b:Riverboat){const n=coalFor(b);if(!n||(g.tribe(o.from).items?.coal??0)>=n)return true;o.reason=`Waiting for ${n} coal`;return false;}
function burn(g:Game,team:number,b:Riverboat){const n=coalFor(b),it=g.tribe(team).items;if(n&&it)it.coal=(it.coal??0)-n;}
/** More of the bargain still waits on either shore. */
const moreToFetch=(o:TradeOffer)=>o.phase!=='aborting'&&(o.give.amount>=1e-6||o.get.amount>=1e-6);
/** The others of the convoy that are still loading. */
const convoyLoading=(g:Game,o:TradeOffer)=>o.water!.convoy!==undefined&&!!g.state.tradeNeeds?.offers.some(x=>x!==o&&x.water?.convoy===o.water!.convoy&&x.phase==='loading'&&x.water!.leg==='load'&&(x.water!.voyage??0)===(o.water!.voyage??0));
/** The voyage itself: casting off, making the crossing, tying up, and going again until the whole bargain is across. */
export function tickWaterTrade(g:Game,o:TradeOffer){
 const w=o.water!,b=hullOf(g,w,o.from),crew=o.carriers.map(id=>unitOf(g,id)!);
 if(!b){w.hold=lose(g,o);o.reason='The boat was lost with what was in it';finishOffer(g,o,'failed','boat-lost');return;}
 const age=g.state.time-w.since,aboard=crew.length>0&&crew.every(u=>u.boat?.id===b.id&&u.boat.phase==='aboard'),ashore=crew.every(u=>!u.boat);
 const sail=(p:P)=>{if(b.sailRig&&!b.sailRig.raised&&b.sailRig.condition>0)toggleSail(g,b.id,true,o.from);return commandRiverboat(g,b.id,p.x,p.z,true);};
 const reach=(p:P,land:P,next:WaterLeg)=>{const cap=unitOf(g,b.captain??-1);if(dist(b,p)<3){if(landRiverboat(g,b.id,land)||landRiverboat(g,b.id))turn(g,o,next);}else if(cap&&cap.order!=='move')sail(p);};
 const patience=R.shoreSeconds+20*w.room;
 if(w.leg==='load'){if(age>patience){abortTrade(g,o,'loading-timeout');return;}
  if((o.give.amount<=0||space(o,o.give.kind)<1)&&!o.lines.length&&aboard&&!(age<R.convoyWait+20*w.room&&convoyLoading(g,o))&&!observedSeaStorm(g,b)&&fuelled(g,o,b)&&sail(w.farSea)){burn(g,o.from,b);turn(g,o,'out');if(!o.paid)o.phase='outbound';o.startedAt=g.state.time;o.reason=(w.voyage??0)>0?`Crossing the water, voyage ${w.voyage!+1}`:'Crossing the water with the goods';}
  return;}
 if(w.leg==='out'){
  const foe=g.isFoe(o.from,o.to),storm=!foe&&o.phase!=='aborting'&&(!!observedSeaStorm(g,b)||!!seaThreat(g,b)),why=o.phase==='aborting'?'':foe?'became-foe':storm&&(w.turned??0)>=3?'storm':age>w.seconds*3+R.patience?'journey-timeout':'';
  if(why)abortTrade(g,o,why);
  if(o.phase==='aborting'){if(sail(w.homeSea))turn(g,o,'back');return;}
  if(storm){if(sail(w.homeSea)){w.turned=(w.turned??0)+1;turn(g,o,'back');o.reason=seaThreat(g,b)?'Turned back from strange ships; the goods go out again':'Turned back by the weather; the goods go out again';}return;}
  reach(w.farSea,w.farLand,'deal');return;}
 if(w.leg==='deal'){
  if(o.phase==='outbound'&&(g.isFoe(o.from,o.to)||age>patience))abortTrade(g,o,g.isFoe(o.from,o.to)?'became-foe':'journey-timeout');
  else if(o.phase==='returning'&&age>patience*2)abortTrade(g,o,'journey-timeout');
  if(aboard&&!o.lines.length&&sail(w.homeSea))turn(g,o,'back');return;}
 if(w.leg==='back'){reach(w.homeSea,w.homeLand,'unload');if(age>w.seconds*6+R.patience*3)finishOffer(g,o,'failed','journey-timeout');return;}
 // Turned back with her cargo: nothing has to be carried up and down again.
 const kept=!o.paid&&o.phase==='outbound'&&w.hold.length>0&&w.hold.every(l=>l.kind===o.give.kind)&&(w.turned??0)>0;
 if(kept&&ashore&&!o.lines.length){turn(g,o,'load');o.phase='loading';return;}
 if(ashore&&!o.lines.length&&!w.hold.length){
  if(moreToFetch(o)&&!g.isFoe(o.from,o.to)&&(w.voyage??0)<VOYAGES_MOST*3){w.voyage=(w.voyage??0)+1;turn(g,o,'load');if(!o.paid)o.phase='loading';o.reason='Loading for the next voyage';return;}
  finishOffer(g,o,o.paid?'complete':'failed',o.paid?'Delivered':o.reason);return;}
 if(age>patience*2)finishOffer(g,o,o.paid?'complete':'failed',o.paid?'Delivered':o.reason);
}
function lose(g:Game,o:TradeOffer):HoldLot[]{for(const l of o.water!.hold){o.lostAmount+=l.amount;tradeReceipt(g,o,'lost',o.from,l.kind,l.amount);}return[];}
/** Called once as an offer ends: whatever is still in the hull or on somebody's back is settled where it lies. */
export function closeWaterTrade(g:Game,o:TradeOffer){
 const w=o.water!,b=hullOf(g,w,o.from),home=w.leg==='load'||w.leg==='unload';
 if(home)for(const l of w.hold){addStock(g,o.from,l.kind,l.amount,undefined,undefined,l.foodLots);tradeReceipt(g,o,'refunded',o.from,l.kind,l.amount);}else lose(g,o);w.hold=[];
 for(const l of [...o.lines]){const u=unitOf(g,l.unitId);if(home){addStock(g,o.from,l.kind,l.amount,undefined,undefined,l.foodLots);if(u)setDown(o,u,l);}tradeReceipt(g,o,'refunded',o.from,l.kind,l.amount,l.unitId);}
 o.lines=[]; // away from home the goods stay on the back of whoever has them
 if(b&&boatCrew(g,b.id).some(u=>o.carriers.includes(u.id)))landRiverboat(g,b.id);
}
export function validWaterTrip(w:unknown,s:GameState):boolean{
 if(w===undefined)return true;if(!w||typeof w!=='object')return false;const t=w as WaterTrip,half=(s.worldOptions?.size||1040)/2,fin=(n:unknown,max=1e9)=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=max,point=(p:P)=>!!p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.abs(p.x)<=half&&Math.abs(p.z)<=half;
 return t.v===1&&Number.isSafeInteger(t.boatId)&&t.boatId>0&&t.boatId<s.nextId&&fin(t.room,2000)&&(t.voyage===undefined||Number.isInteger(t.voyage)&&t.voyage>=0&&t.voyage<1e4)&&(t.turned===undefined||Number.isInteger(t.turned)&&t.turned>=0&&t.turned<1e4)&&(t.convoy===undefined||Number.isSafeInteger(t.convoy)&&t.convoy>0&&t.convoy<s.nextId)&&['load','out','deal','back','unload'].includes(t.leg)&&fin(t.since,s.time+1)&&fin(t.seconds,1e5)&&[t.homeSea,t.homeLand,t.farSea,t.farLand].every(point)&&Array.isArray(t.hold)&&t.hold.length<=2
  &&t.hold.every(l=>!!l&&Object.hasOwn(TRADE_GOODS,l.kind)&&fin(l.amount,1e5)&&(l.foodLots===undefined||l.kind==='food'&&validFoodLots(l.foodLots,l.amount)));
}
