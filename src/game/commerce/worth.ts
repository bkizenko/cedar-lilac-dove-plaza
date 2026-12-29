/** Is a trade worth the walk? One reckoning for every people, in one measure: seconds of one person's work.
 *
 *  A good is worth to us what it would cost us to make or fetch it ourselves: dear if we lack the ground, the workshop or the skill, dearer still if we are short of it now,
 *  cheap if we already have a heap. A bargain gains each side the difference. From that comes off what the trip takes: people away from their work, there and back, those who
 *  guard them, the talking, and the goods that robbers may get. A heavy cheap thing carried far is therefore worth nothing, and nobody sets out for eight stones; a load of
 *  cloth, bronze or salted cheese is worth a long walk. The two share the gain about equally: a price that leaves one side with little is not agreed.
 *  Old customers save each other work (ties.ts), so the same trade gains both of them more each time. */
import type {Game} from '../sim';
import type {FoodKind,ResKind} from '../types';
import {TRADE_GOODS,TRADE_SELECTABLE_KINDS,TRADE_NEEDS_RULES,tradeKindsFor,tradeReserve,tradeStock,promisedStock,observedRisk,escortsForRisk,carriersAtHand,goodUsable,type GoodKind} from '../tradeNeeds';
import {FOOD_NOURISHMENT,foodInventory} from '../pantry';
import {KEEPING_FOOD} from '../foodKinds';
import {saltNeed} from '../ladder/saltUses';
import {foodDemand,calendar,isDependent} from '../settlement';
import {rivalMaterialReserve} from '../rivalDevelopment';
import {isCropItem} from '../eras/society/crops';
import {nativeCrop} from '../eras/society/tastes';
import {craftReputation,mastersEdge} from '../craftReputation';
import {PRODUCTION_RECIPES} from '../production';
import {matchesWorkplace} from '../workplaceTypes';
import {knownSettlementSite} from '../barter';
import {villagePersonality} from '../villagePersonality';
import {mayLeave,mealsFor,savingFor} from '../autoWorth';
import {craftAim,siteNeeds} from '../autoLabour';
import {sharedAuto} from '../autoScope';
import {yearSecondsOf} from '../calendarPacing';
import {soughtAmount} from '../strategy/sought';
import {VOYAGES_MOST,loadOf,holdLoads} from '../shipHold';
import {courseTo,handsFor,idleHulls,joinedByLand,voyageSeconds} from '../tradeByWater';
import {portBlockaded} from '../navalPorts';
import {seaLosses} from '../sea/losses';
import type {Riverboat} from '../boats';
import {roadJoins} from '../routeWear';
import {tripSeconds} from '../forces/pace';
import {UNITS} from '../constants';
import {bondOf,standingRoute} from './ties';

export const COMMERCE={
 /** work in one unit of worth, seconds. Measured in 32 worlds (study-20261224-2019): a unit of food took 12, of timber 16, of stone 24 seconds of somebody's year */work:12,
 /** a walker's way is longer than the straight line; a loaded pace against an empty one */detour:1.35,pace:.85,/** loading, weighing, eating, sleeping there */handling:60,
 /** talk before two strangers trust the measure, seconds for each side */talk:90,/** what a known way and a bed at the other end save an old customer */known:.3,/** a finished road */road:.2,
 /** strangers send this many at first; more go as trust grows */strangers:3,friends:12,/** of the grown people at home, no more than this share walks away at once */away:.25,
 /** nothing smaller than this gain is worth the talk, for either side: seconds, and share of the trip */least:60,share:.12,/** nobody carries home more than this many times a comfortable store */enough:1.6,/** seconds of food nobody sells */larder:150,
 /** without the ground or the shop for it */cannot:1.7,/** it will never grow here */foreign:2.6,/** how long a reckoning of the stores is good for, seconds */fresh:8} as const;
/** Worked food that is asked for by name: it keeps, it feeds better, or it is good company. */
export const DISHES:readonly FoodKind[]=['driedFish','smokedFish','driedMeat','smokedMeat','cheese','bread','beer','jam'];
/** What a unit of this food is worth beside plain food. */
export const dishWorth=(k:FoodKind|undefined)=>k===undefined?1:(FOOD_NOURISHMENT[k]??1)*(KEEPING_FOOD.includes(k)?1.35:1)*(k==='beer'?1.6:k==='jam'?1.2:1);

type Row={stock:number;/** what may leave at a price */spare:number;need:number;/** a comfortable store */target:number;/** our own work for one */unit:number;/** how many more are worth having */room:number};
export type Sheet={team:number;at:number;rows:Map<GoodKind,Row>;dishes:{kind:FoodKind;n:number}[];adults:number;carriers:Map<GoodKind,number[]>};
const sheets=new WeakMap<object,Map<number,Sheet>>(),grounds=new WeakMap<object,Map<string,{until:number;v:number}>>();
/** How hard this people finds it to get the raw thing out of its own ground: 1 by the door, more the further they must go. */
function ground(g:Game,team:number,k:ResKind):number{
 let m=grounds.get(g.state);if(!m)grounds.set(g.state,m=new Map());const key=team+k,old=m.get(key);if(old&&old.until>g.state.time)return old.v;
 const s=g.state,list=k==='food'?null:k==='wood'?s.trees:k==='stone'?s.stones:k==='copper'?s.copper:s.iron,h=g.campOf(team);let v=1;
 if(list){let d=Infinity,n=0;for(const o of list)if(o.amount>0){const x=Math.hypot(o.x-h.x,o.z-h.z);if(x<d)d=x;if(x<140)n+=o.amount;}
  v=d>260?2.4:1+Math.max(0,d-50)/190+(n<60?.35:0);}
 m.set(key,{until:s.time+90,v});return v;
}
let shops:Map<string,Set<string>>|undefined;
function shopsFor(k:string){if(!shops){shops=new Map();for(const r of Object.values(PRODUCTION_RECIPES))for(const o of Object.keys(r.outputs)){const l=shops.get(o)??new Set<string>();l.add(r.workplace);shops.set(o,l);}}return shops.get(k);}
/** Our own work for one of these. */
export function ownWork(g:Game,team:number,k:GoodKind):number{
 const base=TRADE_GOODS[k].worth*COMMERCE.work;
 if(TRADE_GOODS[k].cat==='resource')return base*ground(g,team,k as ResKind);
 if(isCropItem(k)&&nativeCrop(g,team)!==k)return base*COMMERCE.foreign;
 const at=shopsFor(k),have=!!at&&g.state.buildings.some(b=>b.team===team&&b.hp>0&&g.finished(b)&&[...at].some(w=>matchesWorkplace(b.type,w)));
 return base*(have?1/(1+mastersEdge(g.tribe(team).age)*craftReputation(g,team,k)):COMMERCE.cannot);
}
/** What a people keeps for itself. The player's people are reckoned as any other. */
export function keeps(g:Game,team:number,k:GoodKind):number{
 if(team===0&&k==='saltLoaf')return saltNeed(g,0);if(team!==0||TRADE_GOODS[k].cat!=='resource')return tradeReserve(g,team,k);
 if(k==='food')return foodDemand(g,0)*900;return rivalMaterialReserve(g,0,k as Exclude<ResKind,'food'>);
}
/** Below this nothing is given away at any price: the food of the next weeks, a quarter of the stuff that is needed, whatever is being gathered for a work in hand. */
export function floorOf(g:Game,team:number,k:GoodKind):number{
 if(k==='food')return foodDemand(g,team)*Math.max(COMMERCE.larder,yearSecondsOf(g.state)*.2);
 return Math.max(keeps(g,team,k)*(TRADE_GOODS[k].cat==='resource'?.25:.5),team===0?0:soughtAmount(g.state,team,k),k==='wood'||k==='stone'?inHand(g,team,k):0);
}
/** Logs and stone for the workshop being saved for, the building that comes next and the sites that wait: a village on Auto once sold the stone of its first forge three times over. */
const inHand=(g:Game,team:number,k:'wood'|'stone')=>sharedAuto(g,team)?Math.max(craftAim(g,team)?.[k]??0,savingFor(g,team)?.[k]??0,siteNeeds(g,team)[k]):0;
/** What may leave the store, at a price. Goods already promised are not offered twice. */
export const mayGive=(g:Game,team:number,k:GoodKind)=>Math.max(0,Math.floor(tradeStock(g,team,k)-floorOf(g,team,k)-promisedStock(g,team,k)));
export function sheetOf(g:Game,team:number):Sheet{
 let m=sheets.get(g.state);if(!m)sheets.set(g.state,m=new Map());const old=m.get(team);if(old&&g.state.time>=old.at&&g.state.time-old.at<COMMERCE.fresh)return old;
 const t=g.tribe(team),pop=g.popNow(team),rows=new Map<GoodKind,Row>(),lean=calendar(g).phase>=2;
 for(const k of tradeKindsFor(g,TRADE_SELECTABLE_KINDS)){if(!goodUsable(g,team,k))continue;
  const cat=TRADE_GOODS[k].cat,stock=tradeStock(g,team,k),keep=k==='food'?foodDemand(g,team)*Math.min(900,yearSecondsOf(g.state)/2)*(lean?1.25:1):keeps(g,team,k);
  // bulk by the size of the stores, finer things by the number of heads
  const target=Math.max(keep,cat==='resource'?loadOf(k)*1.5:cat==='currency'?pop*2:Math.max(2,Math.ceil(pop*.6)));
  rows.set(k,{stock,spare:mayGive(g,team,k),need:Math.max(0,keep-stock),target,unit:ownWork(g,team,k),room:Math.max(0,target*COMMERCE.enough-stock)});}
 const lots=foodInventory(t),adults=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!u.prisoner&&!isDependent(g,u)).length;
 const s:Sheet={team,at:g.state.time,rows,dishes:DISHES.map(kind=>({kind,n:Math.floor(lots[kind]||0)})).filter(d=>d.n>=6),adults,carriers:new Map()};m.set(team,s);return s;
}
/** Stores moved: reckon anew. */
export const forgetSheet=(g:Game,team:number)=>{sheets.get(g.state)?.delete(team);};
/** How dear one more is when the store holds `x` times what is comfortable: over twice its work when there is none, a tenth when it lies in heaps. */
const CURVE=[[0,2.2],[.5,1.45],[1,.85],[2,.35],[3,.1]] as const;
function dear(x:number){if(x<=0)return CURVE[0][1];for(let i=1;i<CURVE.length;i++)if(x<=CURVE[i][0]){const [a,p]=CURVE[i-1],[b,q]=CURVE[i];return p+(q-p)*(x-a)/(b-a);}return CURVE[CURVE.length-1][1];}
/** The same, summed from one store to another. */
function between(r:Row,from:number,to:number){let n=0;const T=Math.max(1,r.target),steps=4,d=(to-from)/steps;for(let i=0;i<steps;i++)n+=dear((from+d*(i+.5))/T);return n*d*r.unit;}
/** What `q` more of a good saves these people. */
export function gainOf(s:Sheet,k:GoodKind,q:number,dish?:FoodKind):number{const r=s.rows.get(k);return r?between(r,r.stock,r.stock+q)*(k==='food'?dishWorth(dish):1):0;}
/** What giving `q` away costs them. */
export function costOf(s:Sheet,k:GoodKind,q:number,dish?:FoodKind):number{const r=s.rows.get(k);return r?between(r,Math.max(0,r.stock-q),r.stock)*(k==='food'?dishWorth(dish):1):Infinity;}
export type Side={kind:GoodKind;amount:number;dish?:FoodKind};
export type Bargain={from:number;to:number;give:Side;get:Side;/** people who carry */carriers:number;/** seconds there and back */seconds:number;/** work saved, for each */gainFrom:number;gainTo:number;bond:number;standing?:true;/** goes by ship, in so many voyages */water?:true;voyages?:number};
/** The trip: hands away and how long. */
export function tripOf(g:Game,from:number,to:number,site:{x:number;z:number}){
 const h=g.campOf(from),d=Math.hypot(h.x-site.x,h.z-site.z),bond=bondOf(g,from,to),land=joinedByLand(g,from,site);
 const hulls=land?[]:idleHulls(g,from).slice(0,8),c=hulls.length?courseTo(g,from,hulls[0],{team:to,x:site.x,z:site.z}):null;if(!land&&!c)return null; // no water that we know leads there
 const sail=c?voyageSeconds(g,from,hulls[0],c,{team:to,x:site.x,z:site.z},holdLoads(hulls[0])).total:0;if(!Number.isFinite(sail))return null;
 const speed=UNITS.worker.speed*(land&&roadJoins(g,h,site)?1/(1-COMMERCE.road):1);
 // over the hills as they are, loaded both ways
 const way=land?tripSeconds(g,'person',h.x,h.z,site.x,site.z,.8)+tripSeconds(g,'person',site.x,site.z,h.x,h.z,.8):0;
 return{bond,seconds:(land?way*COMMERCE.detour/speed+COMMERCE.handling:sail+COMMERCE.handling)*(1-COMMERCE.known*bond),rooms:hulls.map(holdLoads),hands:hulls.map(handsFor)};
}
/** The same trade by ship: a few hands move a whole hold, there and back as often as the bargain asks. `hull` may be one that is only thought of yet. */
type Sail={room:number;crew:number;once:number;risk:number};
function sailOf(g:Game,from:number,to:number,site:{x:number;z:number},hull:Riverboat|undefined):Sail|null{
 if(!hull||portBlockaded(g,from)||portBlockaded(g,to))return null;const place={team:to,x:site.x,z:site.z},c=courseTo(g,from,hull,place);if(!c)return null;
 const room=holdLoads(hull),crew=Math.max(2,Math.min(handsFor(hull),Math.ceil(room/6))),once=voyageSeconds(g,from,hull,c,place,room,crew).total;
 return Number.isFinite(once)?{room,crew,once,risk:seaLosses(g,from)>0?.35:.05}:null;
}
function crewCaps(g:Game,s:Sheet,k:GoodKind,n:number){let l=s.carriers.get(k);if(!l)s.carriers.set(k,l=carriersAtHand(g,s.team,k,COMMERCE.friends));let c=0;for(let i=0;i<Math.min(n,l.length);i++)c+=l[i];return c;}
type Options={get?:GoodKind;give?:GoodKind;/** how many are asked for */want?:number;/** the buyer has set out for this one thing and will pay for it */firm?:boolean;/** reckon with this ship, not with those lying at the quay */hull?:Riverboat;/** in one plane, there and back: loads it takes, seconds (liners.ts) */air?:{room:number;seconds:number}};
/** The best bargains `from` could carry to `to`, best first; empty when no load pays for the walk. */
export function bargains(g:Game,from:number,to:number,o:Options={},most=1):Bargain[]{
 const site=knownSettlementSite(g,to,from);if(!site||from===to||g.isFoe(from,to))return[];const air=o.air,trip=air?null:tripOf(g,from,to,site),foot=!!trip&&!trip.rooms.length&&!o.hull,ships=air?[]:o.hull?[o.hull]:idleHulls(g,from).slice(0,8),sail=air?null:sailOf(g,from,to,site,ships[0]);if(!foot&&!sail&&!air)return[];
 const A=sheetOf(g,from),B=sheetOf(g,to),C=COMMERCE,route=standingRoute(g,from,to),bond=bondOf(g,from,to);
 const risk=observedRisk(g,from,to,site,40).risk,guards=escortsForRisk(risk/villagePersonality(g,from).boldness),talk=C.talk*(1-bond*.7);
 /** The ways the goods could go: so many people on foot, or a ship in so many voyages. */
 type Mode={n:number;seconds:number;work:number;risk:number;cap:(k:GoodKind)=>number;/** in want, a few may still go for food */hungry?:true;voyages?:number};
 const modes:Mode[]=[],spareHands=A.adults-TRADE_NEEDS_RULES.minimumHomeAdults;
 if(foot){const top=Math.min(Math.round(C.strangers+(C.friends-C.strangers)*bond),Math.max(1,Math.floor(A.adults*C.away)),spareHands),all=[1,2,3,5,8,12].filter(n=>n<=top),free=all.filter(n=>mayLeave(g,from,mealsFor(g,240),n,trip!.seconds));
  for(const n of free.length?free:all.filter(n=>n<=3))modes.push({n,seconds:trip!.seconds,work:(n+guards)*trip!.seconds,risk,cap:k=>crewCaps(g,A,k,n),...(free.length?{}:{hungry:true as const})});}
 // one ship may go short-handed; when there are several the cargo is shared among them and home the sooner
 const crew=sail?Math.min(sail.crew,spareHands):0;
 const fed=!!sail&&(!!o.hull||mayLeave(g,from,mealsFor(g,240),crew,sail.once));
 if(sail&&crew>0)for(const v of [1,2,4,8,VOYAGES_MOST]){const known=1-C.known*bond;modes.push({n:crew,seconds:(sail.once*Math.ceil(v/ships.length)+C.handling)*known,work:crew*(sail.once*v+C.handling)*known,risk:sail.risk,voyages:v,cap:k=>Math.floor(sail.room*v*loadOf(k)),...(fed?{}:{hungry:true as const})});}
 if(air)modes.push({n:2,seconds:air.seconds,work:2*air.seconds,risk:0,cap:k=>Math.floor(air.room*loadOf(k))});
 if(!modes.length)return[];
 type Ware={k:GoodKind;dish?:FoodKind;spare:number};
 const wares=(s:Sheet,d:Sheet):Ware[]=>{const out:Ware[]=[];for(const [k,r] of s.rows){const lot=TRADE_GOODS[k].lot;if(r.spare<lot)continue;const want=d.rows.get(k);if(!want||want.room<lot&&!(o.firm&&d===A&&k===o.get))continue;out.push({k,spare:r.spare});
  if(k==='food')for(const x of s.dishes)out.push({k,dish:x.kind,spare:Math.min(r.spare,x.n)});}return out;};
 const gives=wares(A,B).filter(w=>!o.give||w.k===o.give),gets=wares(B,A).filter(w=>!o.get||w.k===o.get),found:(Bargain&{score:number})[]=[];
 // a thing that is only bought because it was sent for is worth its price to the buyer even if the stores look full of nothing like it
 const sent=(k:GoodKind,q:number,dish?:FoodKind)=>o.firm&&k===o.get?Math.max(gainOf(A,k,q,dish),A.rows.get(k)!.unit*1.5*Math.min(q,o.want??q)):gainOf(A,k,q,dish);
 const foodCap=(k:GoodKind,m:Mode)=>k==='food'&&m.voyages?200:Infinity;
 for(const x of gives)for(const y of gets){if(x.k===y.k)continue;let best:(Bargain&{score:number})|undefined;
  const wantB=B.rows.get(x.k)!,wantA=A.rows.get(y.k)!,limB=Math.ceil(wantB.room),limA=Math.ceil(Math.max(wantA.room,o.firm?o.want??0:0));let full=false;
  for(const m of modes){if(m.hungry&&y.k!=='food'||m.voyages&&m.voyages>1&&full)continue;if(m.voyages)full=m.cap(x.k)>=Math.min(x.spare,limB,foodCap(x.k,m))&&m.cap(y.k)>=Math.min(y.spare,limA,foodCap(y.k,m)); // one more voyage would carry nothing
  for(const part of [1,.6,.35]){
   const maxGive=Math.floor(Math.min(x.spare,m.cap(x.k),limB,foodCap(x.k,m))*part),maxGet=Math.floor(Math.min(y.spare,m.cap(y.k),limA,foodCap(y.k,m))*part);
   if(maxGive<TRADE_GOODS[x.k].lot||maxGet<TRADE_GOODS[y.k].lot)continue;
   // one side stands still while the other is sought: its worth is reckoned once
   let pAt=-1,load=0,glad=0,qAt=-1,theirs=0,ours=0;
   const net=(p:number,q:number)=>{if(p!==pAt){pAt=p;load=costOf(A,x.k,p,x.dish);glad=gainOf(B,x.k,p,x.dish);}if(q!==qAt){qAt=q;theirs=costOf(B,y.k,q,y.dish);ours=sent(y.k,q,y.dish);}
    return{a:ours-load-m.work-talk-m.risk*.2*(load+theirs),b:glad-theirs-talk};};
   let p=maxGive,q=maxGet,v=net(p,q);
   // share the gain: whoever comes off worse gives less, until both have about the same
   if(Math.abs(v.a-v.b)>1){const less=v.a<v.b,limit=less?TRADE_GOODS[x.k].lot:TRADE_GOODS[y.k].lot;let lo=limit,hi=less?p:q;
    for(let i=0;i<9&&hi-lo>.5;i++){const mid=(lo+hi)/2,w=less?net(mid,q):net(p,mid);if(less?w.a<w.b:w.b<w.a)hi=mid;else lo=mid;}
    const at=Math.max(limit,Math.round((lo+hi)/2));if(less)p=at;else q=at;v=net(p,q);}
   const floor=Math.max(C.least,C.share*(m.voyages?sail!.once:m.seconds));if(v.a<(o.firm?0:floor)||v.b<C.least*.5)continue;
   const same=route&&(route.from===from&&route.give===x.k&&route.get===y.k),score=(Math.min(v.a,v.b)+.15*(v.a+v.b))*(same?1.3:1);
   if(!best||score>best.score)best={from,to,give:{kind:x.k,amount:p,...(x.dish?{dish:x.dish}:{})},get:{kind:y.k,amount:q,...(y.dish?{dish:y.dish}:{})},carriers:m.n,seconds:Math.round(m.seconds),gainFrom:Math.round(v.a),gainTo:Math.round(v.b),bond,...(m.voyages?{water:true as const,voyages:m.voyages}:{}),...(same?{standing:true as const}:{}),score};
  }}
  if(best)found.push(best);}
 found.sort((a,b)=>b.score-a.score||TRADE_GOODS[b.give.kind].worth-TRADE_GOODS[a.give.kind].worth);
 return found.slice(0,most).map(({score:_s,...b})=>b);
}
/** Does this exact exchange leave a people better off? For the one who stays at home there is no walk to pay. */
export function leavesUs(g:Game,team:number,gets:Side,gives:Side):number{const s=sheetOf(g,team);return gainOf(s,gets.kind,gets.amount,gets.dish)-costOf(s,gives.kind,gives.amount,gives.dish);}
/** Would a load of this worth pay for one person's walk there? Older ways of trading ask this before they set out. */
export function paysTheWalk(g:Game,from:number,to:number,site:{x:number;z:number},kind:GoodKind,amount:number,people=1):boolean{const t=tripOf(g,from,to,site);return !!t&&TRADE_GOODS[kind].worth*COMMERCE.work*amount*.45>=people*t.seconds;}
