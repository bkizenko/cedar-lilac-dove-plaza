/** Pirates: a few seafaring families in a cove who live off other people's trade. They come where rich cargoes pass and few ships guard them, take what they can
 * carry, and leave the rest alone. Where trade is guarded or poor they go hungry and give up. They can be fought, paid to keep away, or hired against somebody.
 * Their people, hut and ship are real; their stores are the raiders' common stores (tribe 3), so burning the cove gives back what is still there. */
import type {Game} from '../sim';
import type {GameState,Unit} from '../types';
import {boardRiverboat,boatCrew,landRiverboat,riverboatAI,riverboatDestination,riverboatWaterPoint,type Riverboat} from '../boats';
import {planTemplate} from '../ships/sections';
import {boatClass} from '../boatClasses';
import {TRADE_GOODS,addStock,tradeStock,type GoodKind} from '../tradeNeeds';
import {tradeOfHull} from '../shipHold';
import {yearSecondsOf} from '../calendarPacing';
import {lifeEvent} from '../communities';
import {nudgeSocietyRelation} from '../societyRelations';
import {registerStateSanitizer} from '../extensions';
import {difficulty} from '../difficulty';
import {autoOn} from '../autoScope';
import {crews,foes,isWarship,shipMight,SEA_WAR} from './war';
import {raidHull,seaBeyond} from './raidFleet';
import {sailInSight} from './sight';
import {waterNavigation} from '../waterNavigation';

type P={x:number;z:number};
export type PirateBand={id:number;name:string;/** their hut in the cove */hut:number;ship?:number;since:number;/** at rest in the cove, out after a ship, on the way back, or giving up and gone over the horizon */phase:'come'|'rest'|'out'|'back'|'leave';at:number;/** worth of all they have taken, and of what is left to live on */taken:number;purse:number;robberies:number;/** people who paid, and until when */paid:Record<string,number>;hired?:{by:number;against:number;until:number};known:number[]};
/** Goods lost to pirates and raiders at sea, newest last: rulers weigh guards against this. */
export type SeaLoss={team:number;at:number;worth:number};
export type SeaState={v:1;pirates:PirateBand[];losses:SeaLoss[];nextAt?:number};
export const PIRATES={reviewSeconds:12,arriveSeconds:240,/** worth of cargo crossing in a year that feeds one band */feeds:420,most:3,crew:7,crewMost:12,coveMetres:120,hunt:420,chaseSeconds:170,restSeconds:70,/** worth eaten by one person in a year */eats:26,startPurse:90,growAt:260,/** what they ask: a share of what they would take in a year */priceShare:.45,priceLeast:24,hireTimes:1.8,peaceYears:1}as const;
const R=PIRATES,dist=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z);
export const seaState=(s:GameState)=>s.sea;
export const ensureSea=(s:GameState):SeaState=>s.sea??={v:1,pirates:[],losses:[]};
const NAMES=['Black Cormorants','Salt Widows','Skerry Wolves','Low Tide Company','Gannet Brothers','The Drowned Oar','Reef Kin','Night Herons'];
export const bandPeople=(g:Game,b:PirateBand)=>g.state.units.filter(u=>u.hp>0&&u.team===3&&!u.prisoner&&u.homeCamp===b.hut);
const hutOf=(g:Game,b:PirateBand)=>g.state.buildings.find(h=>h.id===b.hut&&h.hp>0&&h.team===3);
const shipOf=(g:Game,b:PirateBand)=>g.state.boats?.find(s=>s.id===b.ship&&s.hp>0&&s.team===3);
const bandOf=(g:Game,u:{homeCamp?:number})=>u.homeCamp===undefined?undefined:g.state.sea?.pirates.find(b=>b.hut===u.homeCamp);
const worthOf=(o:{give:{kind:GoodKind};get:{kind:GoodKind};quoted?:{giveAmount:number;getAmount:number}})=>(o.quoted?.giveAmount??0)*TRADE_GOODS[o.give.kind].worth+(o.quoted?.getAmount??0)*TRADE_GOODS[o.get.kind].worth;
/** Worth of the goods that crossed the water in the last year. */
export function seaTradeWorth(g:Game,team?:number){const now=g.state.time,year=yearSecondsOf(g.state);return(g.state.tradeNeeds?.offers??[]).reduce((n,o)=>n+(o.water&&o.phase!=='proposed'&&o.phase!=='declined'&&now-o.createdAt<year&&(team===undefined||o.from===team||o.to===team)?worthOf(o):0),0)/Math.max(.25,Math.min(1,now/year));}
export const seaLosses=(g:Game,team:number)=>{const y=yearSecondsOf(g.state);return(g.state.sea?.losses??[]).reduce((n,l)=>n+(l.team===team&&g.state.time-l.at<y?l.worth:0),0);};

// ---- Coming to live off a route
function cove(g:Game):{land:P;water:P;from:P}|null{
 const nav=waterNavigation(g,true),W=nav.width,cell=g.world.size/W,half=g.world.size/2,home=g.state.buildings.filter(b=>b.hp>0&&b.team!==3),lanes:P[]=[];
 for(const o of g.state.tradeNeeds?.offers??[])if(o.water)lanes.push({x:(o.water.homeSea.x+o.water.farSea.x)/2,z:(o.water.homeSea.z+o.water.farSea.z)/2});
 let best:{land:P;water:P;score:number}|null=null;const stride=Math.max(3,Math.round(12/cell));
 for(let iz=4;iz<W-4;iz+=stride)for(let ix=4;ix<W-4;ix+=stride){if(!nav.labels[iz*W+ix])continue;const water={x:-half+(ix+.5)*cell,z:-half+(iz+.5)*cell};
  const near=Math.min(...lanes.map(l=>dist(l,water)));if(near>R.hunt*.9||best&&near+20>=best.score)continue;if(home.some(b=>dist(b,water)<R.coveMetres)||sailInSight(g,{id:-3e6-iz*W-ix,team:3,...water}))continue;
  for(let k=0;k<12;k++){const a=k*Math.PI/6,land={x:Math.round((water.x+Math.cos(a)*16)/2)*2,z:Math.round((water.z+Math.sin(a)*16)/2)*2};if(!g.withinWorld(land.x,land.z,12)||!g.walkable(land.x,land.z)||g.placementIssue('hut',land.x,land.z,3))continue;
   const beach={x:water.x+Math.cos(a)*8,z:water.z+Math.sin(a)*8};if(!g.walkable(beach.x,beach.z)||!g.workBoard.connected(g,beach.x,beach.z,land.x,land.z))continue;best={land,water,score:near};break;}}
 if(!best)return null;const from=seaBeyond(g,best.water,g.state.seed%7+(g.state.sea?.pirates.length??0));return{land:best.land,water:best.water,from:from??best.water};
}
function settle(g:Game,s:SeaState){
 const c=cove(g);if(!c)return;const age=Math.max(...g.state.tribes.filter(t=>t.alive&&t.id!==3).map(t=>t.age)),plan=planTemplate(raidHull(age))!,spec=boatClass({planId:plan.id});
 const hut=g.makeBld('hut',c.land.x,c.land.z,3);hut.build=1;hut.hp=hut.maxHp;hut.raiderCamp=true;g.state.buildings.push(hut);g.state.walkDirty=true;
 const id=g.id(),ship:Riverboat={id,team:3,dock:hut.id,x:c.from.x,z:c.from.z,y:g.waterAt(c.from.x,c.from.z)+.16,facing:0,hp:spec.maxHp,capacity:spec.seats,hullClass:plan.baseHull,planId:plan.id};(g.state.boats??=[]).push(ship);
 const used=new Set(s.pirates.map(p=>p.name)),name=NAMES.find((_,i)=>!used.has(NAMES[(i+g.state.seed)%NAMES.length]))??NAMES[0];
 const b:PirateBand={id:g.id(),name:NAMES[(NAMES.indexOf(name)+Math.abs(g.state.seed))%NAMES.length],hut:hut.id,ship:id,since:g.state.time,phase:'come',at:g.state.time,taken:0,purse:R.startPurse,robberies:0,paid:{},known:[]};s.pirates.push(b);
 g.tribe(3).food+=R.crew*20;
 for(let i=0;i<Math.min(R.crew,spec.seats);i++){const u=g.spawnUnit(i%3===2?'archer':'spearman',c.from.x,c.from.z,3);u.homeCamp=hut.id;u.combatXP=60;u.boat={id,phase:'aboard'};u.haulage='canoe';u.order='hold';if(i===0)ship.captain=u.id;}
}

// ---- What they do
/** Is this people's cargo fair game? */
const spared=(g:Game,b:PirateBand,team:number)=>(b.paid[team]??0)>g.state.time||b.hired&&b.hired.until>g.state.time&&(b.hired.by===team||b.hired.against!==team);
function prey(g:Game,b:PirateBand,ship:Riverboat,crew:readonly Unit[]):Riverboat|undefined{
 const c=crews(g),mine=shipMight(g,ship,crew);let best:Riverboat|undefined,score=0;
 for(const t of g.state.boats??[]){const o=tradeOfHull(g,t.id);if(!o||t.hp<=0||t.team===3||spared(g,b,t.team)||!['out','back'].includes(o.water!.leg)||!o.water!.hold.length)continue;const d=dist(t,ship);if(d>R.hunt)continue;
  let guard=0;for(const x of g.state.boats??[])if(x.hp>0&&(x===t||x.team===t.team&&dist(x,t)<55))guard+=shipMight(g,x,c.get(x.id)??[]);if(guard>mine*.8)continue;
  const v=o.water!.hold.reduce((n,l)=>n+l.amount*TRADE_GOODS[l.kind].worth,0)/(60+d);if(v>score){score=v;best=t;}}
 return best;
}
const waterAt=(g:Game,b:PirateBand)=>{const h=hutOf(g,b);return h?riverboatWaterPoint(g,h.x,h.z,26):null;};
function review(g:Game,b:PirateBand,s:SeaState){
 const hut=hutOf(g,b),people=bandPeople(g,b),ship=shipOf(g,b),now=g.state.time;
 if(!people.length||!hut&&!people.some(u=>u.boat)){s.pirates=s.pirates.filter(x=>x!==b);if(ship&&!boatCrew(g,ship.id).length)ship.dock=ship.id;if(b.known.includes(0)){lifeEvent(g,0,`The ${b.name} are no more.`,hut?.x??0,hut?.z??0);g.banner(`The ${b.name} are no more`,6);}return;}
 if(!hut){b.phase='leave';return;}
 b.purse-=people.length*R.eats*R.reviewSeconds/yearSecondsOf(g.state);
 if(b.phase==='rest'){
  // Nothing left to live on: they take to the ship and look for a better coast.
  if(b.purse<=-40&&ship&&!people.some(u=>u.boat)){if(boardRiverboat(g,ship.id,people.slice(0,ship.capacity),3,true,80)){b.phase='leave';b.at=now;}return;}
  if(!ship){if(b.purse>=90&&now-b.at>300){const age=Math.max(...g.state.tribes.filter(t=>t.alive&&t.id!==3).map(t=>t.age)),plan=planTemplate(raidHull(age))!,w=waterAt(g,b);if(w){const id=g.id();g.state.boats!.push({id,team:3,dock:hut.id,x:w.x,z:w.z,y:g.waterAt(w.x,w.z)+.16,facing:0,hp:boatClass({planId:plan.id}).maxHp,capacity:boatClass({planId:plan.id}).seats,hullClass:plan.baseHull,planId:plan.id});b.ship=id;b.purse-=60;}}return;}
  if(b.purse>=R.growAt&&people.length<Math.min(R.crewMost,ship.capacity)){const u=g.spawnUnit('spearman',hut.x+4,hut.z+4,3);u.homeCamp=hut.id;u.combatXP=30;b.purse-=60;}
  if(ship.hp<boatClass(ship).maxHp)ship.hp=Math.min(boatClass(ship).maxHp,ship.hp+boatClass(ship).maxHp*.04);
  if(now-b.at<R.restSeconds||people.some(u=>u.boat)||(g.state.weather==='storm'))return;
  const able=people.filter(u=>u.hp>u.maxHp*.5);if(able.length<3)return;const t=prey(g,b,ship,able);if(!t)return;
  if(!boardRiverboat(g,ship.id,able.slice(0,ship.capacity),3,true,60))return;b.phase='out';b.at=now;ship.war={v:1,kind:'hunt',target:t.id,until:now+R.chaseSeconds};return;
 }
 if(b.phase==='out'&&ship){const t=ship.war?.kind==='hunt'?g.state.boats!.find(x=>x.id===ship.war!.target&&x.hp>0):undefined;
  if(ship.prize?.length||!t||ship.war!.until<now||now-b.at>R.chaseSeconds||ship.hp<boatClass(ship).maxHp*.4||fearsome(g,ship)){b.phase='back';delete ship.war;}}
}
/** A warship stronger than they are is close: no cargo is worth that. */
const fearsome=(g:Game,ship:Riverboat)=>{const c=crews(g),mine=shipMight(g,ship,c.get(ship.id)??[]);return(g.state.boats??[]).some(x=>x.hp>0&&x.team!==3&&isWarship(g,x)&&dist(x,ship)<SEA_WAR.fear&&shipMight(g,x,c.get(x.id)??[])>mine);};
/** One of the band, while the sea has them. Ashore they live in their camp like any raiders. */
export function pirateAI(g:Game,u:Unit,dt:number):boolean{
 if(!u.boat||u.team!==3||u.homeCamp===undefined||u.frontierArrival||u.seaRaidReturn||u.campTrip)return false;const b=bandOf(g,u);if(!b||u.boat.id!==b.ship)return false;const ship=shipOf(g,b);if(!ship)return false; // riverboatAI brings the wrecked ashore
 if(u.boat.phase==='aboard'&&ship.captain===u.id&&b.phase==='leave'&&bandPeople(g,b).every(p=>!p.boat||p.boat.phase==='aboard')){
  const e=u.order==='move'?{x:u.tx,z:u.tz}:seaBeyond(g,ship,b.id%5);if(!e||dist(ship,e)<5){const gone=new Set(boatCrew(g,ship.id));g.state.units=g.state.units.filter(p=>!gone.has(p));ship.hp=0;return true;}
  if(u.order!=='move'){u.order='move';u.tx=e.x;u.tz=e.z;g.invalidateRoute(u);}
 }
 if(u.boat.phase==='aboard'&&ship.captain===u.id&&(b.phase==='come'||b.phase==='back'||b.phase==='rest')){
  const w=waterAt(g,b),p=w&&riverboatDestination(g,ship,w.x,w.z);
  if(!p||dist(ship,p)<4){if(landRiverboat(g,ship.id)){if(ship.prize)for(const l of ship.prize.splice(0)){const v=l.amount*TRADE_GOODS[l.kind].worth;b.purse+=v;addStock(g,3,l.kind,l.amount,undefined,undefined,l.foodLots);}delete ship.prize;b.phase='rest';b.at=g.state.time;}}
  else if(u.order!=='move'){u.order='move';u.tx=p.x;u.tz=p.z;g.invalidateRoute(u);}
 }
 riverboatAI(g,u,dt);return true;
}
/** Called when a boarded crew gave up its cargo or was beaten. */
export function onRobbed(g:Game,a:Riverboat,t:Riverboat){
 const s=ensureSea(g.state),worth=(a.prize??[]).reduce((n,l)=>n+l.amount*TRADE_GOODS[l.kind].worth,0);s.losses.push({team:t.team,at:g.state.time,worth});while(s.losses.length>64)s.losses.shift();
 const b=s.pirates.find(p=>p.ship===a.id);if(!b){if(t.team===0)g.banner('Our ship was boarded and its cargo taken',7);return;}
 b.robberies++;b.taken+=worth;if(!b.known.includes(t.team))b.known.push(t.team);
 const h=b.hired;if(h&&h.until>g.state.time&&h.against===t.team&&b.robberies%3===0){nudgeSocietyRelation(g,t.team,h.by,{grievance:.2,trust:-.15});if(t.team===0)g.banner(`The ${b.name} were paid by ${g.tribe(h.by)?.name}`,8);}
 if(t.team===0){lifeEvent(g,0,`The ${b.name} took the cargo of one of our ships.`,t.x,t.z);g.banner(`Pirates! The ${b.name} took our cargo`,8);}
}

// ---- Paying them
const YEARS=(g:Game)=>yearSecondsOf(g.state)*R.peaceYears;
export type PiratePrice={worth:number;/** what we would hand over */pay:{kind:GoodKind;amount:number}[]|null};
/** What they ask to leave us alone for a year, or to go after somebody else. */
export function piratePrice(g:Game,b:PirateBand,team:number,hire=false):PiratePrice{
 const worth=Math.ceil(Math.max(R.priceLeast,seaTradeWorth(g,team)*R.priceShare*.25,seaLosses(g,team)*R.priceShare)*(hire?R.hireTimes:1)),pay:{kind:GoodKind;amount:number}[]=[];let left=worth;
 for(const kind of ['coins','silver','copper','cloth','food','wood'] as GoodKind[]){if(left<=.01)break;const have=Math.max(0,tradeStock(g,team,kind)-(kind==='food'?120:kind==='wood'?40:0)),n=Math.min(have,Math.ceil(left/TRADE_GOODS[kind].worth));if(n>0){pay.push({kind,amount:n});left-=n*TRADE_GOODS[kind].worth;}}
 return{worth,pay:left<=.01?pay:null};
}
function hand(g:Game,team:number,p:PiratePrice){const t=g.tribe(team);for(const l of p.pay!){if(l.kind==='food')g.spend(team,{food:l.amount});else if(['wood','stone','copper','iron'].includes(l.kind))(t as unknown as Record<string,number>)[l.kind]-=l.amount;else (t.items as Record<string,number>)[l.kind]-=l.amount;addStock(g,3,l.kind,l.amount);}}
export type Dealt={accepted:boolean;reason:string};
export function payPirates(g:Game,bandId:number,team:number):Dealt{
 const b=g.state.sea?.pirates.find(b=>b.id===bandId);if(!b)return{accepted:false,reason:'They are gone'};if((b.paid[team]??0)>g.state.time)return{accepted:false,reason:'They have our word and our goods already'};
 const p=piratePrice(g,b,team);if(!p.pay)return{accepted:false,reason:`They ask goods worth ${p.worth}; we cannot spare that`};hand(g,team,p);b.purse+=p.worth;b.paid[team]=g.state.time+YEARS(g);return{accepted:true,reason:`The ${b.name} will leave our ships alone for a year`};
}
export function hirePirates(g:Game,bandId:number,team:number,against:number):Dealt{
 const b=g.state.sea?.pirates.find(b=>b.id===bandId);if(!b)return{accepted:false,reason:'They are gone'};if(against===team||!g.tribe(against)?.alive||against===3)return{accepted:false,reason:'Name a people for them to go after'};if(b.hired&&b.hired.until>g.state.time)return{accepted:false,reason:'Somebody has hired them already'};
 const p=piratePrice(g,b,team,true);if(!p.pay)return{accepted:false,reason:`They ask goods worth ${p.worth}; we cannot spare that`};hand(g,team,p);b.purse+=p.worth;b.hired={by:team,against,until:g.state.time+YEARS(g)};b.paid[team]=Math.max(b.paid[team]??0,g.state.time+YEARS(g));return{accepted:true,reason:`The ${b.name} will go after the ships of ${g.tribe(against)!.name}`};
}
/** Everybody but the player deals with them by what it costs: paying is worth it when a year of robbery costs more. The player's Auto pays by the same rule. */
function rulersDeal(g:Game,b:PirateBand){
 for(const t of g.state.tribes){if(t.id===3||!t.alive||!autoOn(g,t.id)||(b.paid[t.id]??0)>g.state.time||!b.known.includes(t.id))continue;
  const guard=(g.state.boats??[]).filter(x=>x.team===t.id&&x.hp>0&&isWarship(g,x)).length;if(guard>=2)continue;const p=piratePrice(g,b,t.id);if(p.pay&&seaLosses(g,t.id)>p.worth*1.1)payPirates(g,b.id,t.id);
  else if(t.id!==0&&!b.hired){const foe=g.state.tribes.find(o=>o.id!==t.id&&o.id!==3&&o.alive&&foes(g,t.id,o.id)&&seaTradeWorth(g,o.id)>120);if(foe){const h=piratePrice(g,b,t.id,true);if(h.pay&&seaTradeWorth(g,foe.id)*.4>h.worth)hirePirates(g,b.id,t.id,foe.id);}}}
}
const clocks=new WeakMap<object,number>();
export function tickPirates(g:Game){
 const now=g.state.time;if((clocks.get(g.state)??0)>now)return;clocks.set(g.state,now+R.reviewSeconds);const s=g.state.sea;
 if(s)for(const b of [...s.pirates]){review(g,b,s);if(b.robberies)rulersDeal(g,b);}
 if(g.state.conflict==='quiet'||now<(s?.nextAt??900)||now<900)return;const worth=seaTradeWorth(g),guards=(g.state.boats??[]).filter(b=>b.hp>0&&b.team!==3&&isWarship(g,b)).length;
 const fed=Math.min(R.most,Math.floor(worth*difficulty(g).raid/(R.feeds*(1+.5*guards))));if((s?.pirates.length??0)>=fed)return;
 const st=ensureSea(g.state);st.nextAt=now+R.arriveSeconds;settle(g,st);
}
registerStateSanitizer('sea:state',(s:GameState)=>{const x=s.sea as SeaState|undefined;if(x===undefined)return;if(!x||typeof x!=='object'||x.v!==1||!Array.isArray(x.pirates)||!Array.isArray(x.losses)){delete s.sea;return;}
 const num=(n:unknown)=>typeof n==='number'&&Number.isFinite(n);x.losses=x.losses.filter(l=>l&&num(l.at)&&num(l.worth)&&Number.isInteger(l.team)).slice(-64);
 x.pirates=x.pirates.filter(b=>b&&Number.isSafeInteger(b.id)&&Number.isSafeInteger(b.hut)&&typeof b.name==='string'&&['come','rest','out','back','leave'].includes(b.phase)&&[b.since,b.at,b.taken,b.purse,b.robberies].every(num)&&b.paid&&typeof b.paid==='object'&&Array.isArray(b.known)).slice(0,12);
 for(const b of x.pirates)if(b.hired&&(!num(b.hired.until)||!s.tribes?.[b.hired.by]||!s.tribes?.[b.hired.against]))delete b.hired;if(x.nextAt!==undefined&&!num(x.nextAt))delete x.nextAt;});

