/** Is a trade worth the walk? One reckoning for every people, in one measure: seconds of one person's work.
 *
 *  A good is worth to us what it would cost us to make or fetch it ourselves: dear if we lack the ground, the workshop or the skill, dearer still if we are short of it now,
 *  cheap if we already have a heap. A bargain gains each side the difference. From that comes off what the trip takes: people away from their work, there and back, those who
 *  guard them, the talking, and the goods that robbers may get. A heavy cheap thing carried far is therefore worth nothing, and nobody sets out for eight stones; a load of
 *  cloth, bronze or salted cheese is worth a long walk. The two share the gain about equally: a price that leaves one side with little is not agreed.
 *  Old customers save each other work (ties.ts), so the same trade gains both of them more each time. */
import type {Game} from '../sim';
import type {FoodKind,ResKind} from '../types';
import {TRADE_GOODS,TRADE_SELECTABLE_KINDS,TRADE_NEEDS_RULES,tradeKindsFor,tradeNeed,tradeReserve,tradeStock,promisedStock,observedRisk,escortsForRisk,carriersAtHand,goodUsable,type GoodKind} from '../tradeNeeds';
import {FOOD_NOURISHMENT,foodInventory} from '../pantry';
import {KEEPING_FOOD} from '../foodKinds';
import {saltNeed} from '../ladder/saltUses';
import {foodDemand,calendar,isDependent} from '../settlement';
import {rivalMaterialReserve} from '../rivalDevelopment';
import {craftReputation,mastersEdge} from '../craftReputation';
import {PRODUCTION_RECIPES} from '../production';
import {matchesWorkplace} from '../workplaceTypes';
import {knownSettlementSite} from '../barter';
import {villagePersonality} from '../villagePersonality';
import {mayLeave} from '../autoWorth';
import {loadOf,holdLoads} from '../shipHold';
import {idleHulls,joinedByLand} from '../tradeByWater';
import {roadJoins} from '../routeWear';
import {tripSeconds} from '../forces/pace';
import {UNITS} from '../constants';
import {bondOf,standingRoute} from './ties';

export const COMMERCE={
 /** work in one unit of worth, seconds. Measured in 32 worlds (study-20261224-2019): a unit of food took 12, of timber 16, of stone 24 seconds of somebody's year */work:12,
 /** a walker's way is longer than the straight line; a loaded pace against an empty one */detour:1.35,pace:.85,/** loading, weighing, eating, sleeping there */handling:60,
 /** talk before two strangers trust the measure, seconds for each side */talk:90,/** what a known way and a bed at the other end save an old customer */known:.3,/** a finished road */road:.2,
 /** strangers send this many at first; more go as trust grows */strangers:3,friends:12,/** of the grown people at home, no more than this share walks away at once */away:.25,
 /** nothing smaller than this gain is worth the talk, for either side: seconds, and share of the trip */least:60,share:.12,/** what is wanted beyond need but can be kept or passed on */spare:.55,/** a heap nobody wants */idle:.08,
 /** without the ground or the shop for it */cannot:1.7,/** how long a reckoning of the stores is good for, seconds */fresh:8} as const;
/** Worked food that is asked for by name: it keeps, it feeds better, or it is good company. */
export const DISHES:readonly FoodKind[]=['driedFish','smokedFish','driedMeat','smokedMeat','cheese','bread','beer','jam'];
/** What a unit of this food is worth beside plain food. */
export const dishWorth=(k:FoodKind|undefined)=>k===undefined?1:(FOOD_NOURISHMENT[k]??1)*(KEEPING_FOOD.includes(k)?1.35:1)*(k==='beer'?1.6:k==='jam'?1.2:1);

type Row={stock:number;/** what may leave */spare:number;need:number;target:number;/** our own work for one */unit:number;/** how many more we would still like to have by us */room:number};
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
 const at=shopsFor(k),have=!!at&&g.state.buildings.some(b=>b.team===team&&b.hp>0&&g.finished(b)&&[...at].some(w=>matchesWorkplace(b.type,w)));
 return base*(have?1/(1+mastersEdge(g.tribe(team).age)*craftReputation(g,team,k)):COMMERCE.cannot);
}
/** What a people keeps for itself. The player's people are reckoned as any other. */
export function keeps(g:Game,team:number,k:GoodKind):number{
 if(team===0&&k==='saltLoaf')return saltNeed(g,0);if(team!==0||TRADE_GOODS[k].cat!=='resource')return tradeReserve(g,team,k);
 if(k==='food')return foodDemand(g,0)*900;return rivalMaterialReserve(g,0,k as Exclude<ResKind,'food'>);
}
export function sheetOf(g:Game,team:number):Sheet{
 let m=sheets.get(g.state);if(!m)sheets.set(g.state,m=new Map());const old=m.get(team);if(old&&g.state.time>=old.at&&g.state.time-old.at<COMMERCE.fresh)return old;
 const t=g.tribe(team),pop=g.popNow(team),rows=new Map<GoodKind,Row>(),lean=calendar(g).phase>=2;
 for(const k of tradeKindsFor(g,TRADE_SELECTABLE_KINDS)){if(!goodUsable(g,team,k))continue;
  const cat=TRADE_GOODS[k].cat,stock=tradeStock(g,team,k),keep=keeps(g,team,k)*(k==='food'&&lean?1.25:1),need=team===0||cat==='resource'?Math.max(0,keep-stock):tradeNeed(g,team,k),target=Math.max(keep,need);
  // a heap for later: bulk by the size of the stores, finer things by the number of heads
  const like=cat==='resource'?target*.6+loadOf(k):cat==='currency'?pop*2:Math.max(2,Math.ceil(pop*.6));
  if(stock<=0&&need<=0&&like<=0)continue;
  rows.set(k,{stock,spare:Math.max(0,Math.floor(stock-keep-promisedStock(g,team,k))),need,target,unit:ownWork(g,team,k),room:Math.max(0,like-Math.max(0,stock-keep))});}
 const lots=foodInventory(t),adults=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!u.prisoner&&!isDependent(g,u)).length;
 const s:Sheet={team,at:g.state.time,rows,dishes:DISHES.map(kind=>({kind,n:Math.floor(lots[kind]||0)})).filter(d=>d.n>=6),adults,carriers:new Map()};m.set(team,s);return s;
}
/** Stores moved: reckon anew. */
export const forgetSheet=(g:Game,team:number)=>{sheets.get(g.state)?.delete(team);};
/** What `q` more of a good saves these people. */
export function gainOf(s:Sheet,k:GoodKind,q:number,dish?:FoodKind):number{
 const r=s.rows.get(k);if(!r)return 0;const w=k==='food'?dishWorth(dish):1,need=Math.min(q,r.need),room=Math.min(q-need,r.room*(dish?1.5:1)),short=r.target>0?Math.min(1,r.need/r.target):0;
 return r.unit*w*(need*(1+.8*short)+room*(dish?.75:COMMERCE.spare)+(q-need-room)*COMMERCE.idle);
}
/** What giving `q` away costs them: the work to replace it, less if it only lies in a heap. */
export function costOf(s:Sheet,k:GoodKind,q:number,dish?:FoodKind):number{
 const r=s.rows.get(k);if(!r)return Infinity;const w=k==='food'?dishWorth(dish):1,over=(r.spare-q*.5)/(r.target+loadOf(k)*2);
 return r.unit*w*q*Math.max(.35,Math.min(.95,.95-.3*over));
}
export type Side={kind:GoodKind;amount:number;dish?:FoodKind};
export type Bargain={from:number;to:number;give:Side;get:Side;/** people who carry */carriers:number;/** seconds there and back */seconds:number;/** work saved, for each */gainFrom:number;gainTo:number;bond:number;standing?:true};
/** The trip: hands away and how long. */
export function tripOf(g:Game,from:number,to:number,site:{x:number;z:number}){
 const h=g.campOf(from),d=Math.hypot(h.x-site.x,h.z-site.z),bond=bondOf(g,from,to),land=joinedByLand(g,from,site);
 const hull=land?undefined:idleHulls(g,from)[0];if(!land&&!hull)return null;
 const speed=UNITS.worker.speed*(land&&roadJoins(g,h,site)?1/(1-COMMERCE.road):1);
 // over the hills as they are, loaded both ways
 const way=land?tripSeconds(g,'person',h.x,h.z,site.x,site.z,.8)+tripSeconds(g,'person',site.x,site.z,h.x,h.z,.8):2*d/COMMERCE.pace;
 return{bond,seconds:(way*COMMERCE.detour/speed+COMMERCE.handling)*(1-COMMERCE.known*bond),room:hull?holdLoads(hull):0};
}
function crewCaps(g:Game,s:Sheet,k:GoodKind,n:number){let l=s.carriers.get(k);if(!l)s.carriers.set(k,l=carriersAtHand(g,s.team,k,COMMERCE.friends));let c=0;for(let i=0;i<Math.min(n,l.length);i++)c+=l[i];return c;}
type Options={get?:GoodKind;give?:GoodKind;/** how many are asked for */want?:number;/** the buyer has set out for this one thing and will pay for it */firm?:boolean};
/** The best bargains `from` could carry to `to`, best first; empty when no load pays for the walk. */
export function bargains(g:Game,from:number,to:number,o:Options={},most=1):Bargain[]{
 const site=knownSettlementSite(g,to,from);if(!site||from===to||g.isFoe(from,to))return[];const trip=tripOf(g,from,to,site);if(!trip)return[];
 const A=sheetOf(g,from),B=sheetOf(g,to),C=COMMERCE,route=standingRoute(g,from,to);
 const top=trip.room?3:Math.min(Math.round(C.strangers+(C.friends-C.strangers)*trip.bond),Math.max(1,Math.floor(A.adults*C.away)),A.adults-TRADE_NEEDS_RULES.minimumHomeAdults);if(top<1)return[];
 const crews=(trip.room?[2]:[1,2,3,5,8,12]).filter(n=>n<=top&&mayLeave(g,from,240,n,trip.seconds));if(!crews.length)return[];
 const risk=observedRisk(g,from,to,site,40).risk,guards=trip.room?0:escortsForRisk(risk/villagePersonality(g,from).boldness),talk=C.talk*(1-trip.bond*.7);
 type Ware={k:GoodKind;dish?:FoodKind;spare:number};
 const wares=(s:Sheet,d:Sheet):Ware[]=>{const out:Ware[]=[];for(const [k,r] of s.rows){const lot=TRADE_GOODS[k].lot;if(r.spare<lot)continue;const want=d.rows.get(k);if(!want||want.need+want.room<lot&&!(o.firm&&d===A&&k===o.get))continue;out.push({k,spare:r.spare});
  if(k==='food')for(const x of s.dishes)out.push({k,dish:x.kind,spare:Math.min(r.spare,x.n)});}return out;};
 const gives=wares(A,B).filter(w=>!o.give||w.k===o.give),gets=wares(B,A).filter(w=>!o.get||w.k===o.get),found:(Bargain&{score:number})[]=[];
 // a thing that is only bought because it was sent for is worth its price to the buyer even if the stores look full of nothing like it
 const sent=(k:GoodKind,q:number,dish?:FoodKind)=>o.firm&&k===o.get?Math.max(gainOf(A,k,q,dish),A.rows.get(k)!.unit*1.5*Math.min(q,o.want??q)):gainOf(A,k,q,dish);
 const cap=(k:GoodKind,n:number)=>trip.room?Math.floor(trip.room*loadOf(k)):crewCaps(g,A,k,n);
 for(const x of gives)for(const y of gets){if(x.k===y.k)continue;let best:(Bargain&{score:number})|undefined;
  const wantB=B.rows.get(x.k)!,wantA=A.rows.get(y.k)!,limB=Math.ceil(wantB.need+wantB.room*(x.dish?1.5:1)),limA=Math.ceil(Math.max(wantA.need+wantA.room*(y.dish?1.5:1),o.firm?o.want??0:0)),foodCap=(k:GoodKind)=>k==='food'?200:Infinity;
  for(const n of crews){
   const maxGive=Math.floor(Math.min(x.spare,cap(x.k,n),limB,foodCap(x.k))),maxGet=Math.floor(Math.min(y.spare,cap(y.k,n),limA,foodCap(y.k)));
   if(maxGive<TRADE_GOODS[x.k].lot||maxGet<TRADE_GOODS[y.k].lot)continue;
   const net=(p:number,q:number)=>{const load=costOf(A,x.k,p,x.dish);return{a:sent(y.k,q,y.dish)-load-(n+guards)*trip.seconds-talk-risk*.2*(load+costOf(B,y.k,q,y.dish)),b:gainOf(B,x.k,p,x.dish)-costOf(B,y.k,q,y.dish)-talk};};
   let p=maxGive,q=maxGet,v=net(p,q);
   // share the gain: whoever comes off worse gives less, until both have about the same
   if(Math.abs(v.a-v.b)>1){const less=v.a<v.b,limit=less?TRADE_GOODS[x.k].lot:TRADE_GOODS[y.k].lot;let lo=limit,hi=less?p:q;
    for(let i=0;i<9&&hi-lo>.5;i++){const mid=(lo+hi)/2,w=less?net(mid,q):net(p,mid);if(less?w.a<w.b:w.b<w.a)hi=mid;else lo=mid;}
    const at=Math.max(limit,Math.round((lo+hi)/2));if(less)p=at;else q=at;v=net(p,q);}
   const floor=Math.max(C.least,C.share*trip.seconds);if(v.a<(o.firm?0:floor)||v.b<C.least*.5)continue;
   const same=route&&(route.from===from&&route.give===x.k&&route.get===y.k),score=(Math.min(v.a,v.b)+.15*(v.a+v.b))*(same?1.3:1);
   if(!best||score>best.score)best={from,to,give:{kind:x.k,amount:p,...(x.dish?{dish:x.dish}:{})},get:{kind:y.k,amount:q,...(y.dish?{dish:y.dish}:{})},carriers:n,seconds:Math.round(trip.seconds),gainFrom:Math.round(v.a),gainTo:Math.round(v.b),bond:trip.bond,...(same?{standing:true as const}:{}),score};
  }
  if(best)found.push(best);}
 found.sort((a,b)=>b.score-a.score||TRADE_GOODS[b.give.kind].worth-TRADE_GOODS[a.give.kind].worth);
 return found.slice(0,most).map(({score:_s,...b})=>b);
}
/** Does this exact exchange leave a people better off? For the one who stays at home there is no walk to pay. */
export function leavesUs(g:Game,team:number,gets:Side,gives:Side):number{const s=sheetOf(g,team);return gainOf(s,gets.kind,gets.amount,gets.dish)-costOf(s,gives.kind,gives.amount,gives.dish);}
/** Would a load of this worth pay for one person's walk there? Older ways of trading ask this before they set out. */
export function paysTheWalk(g:Game,from:number,to:number,site:{x:number;z:number},kind:GoodKind,amount:number,people=1):boolean{const t=tripOf(g,from,to,site);return !!t&&TRADE_GOODS[kind].worth*COMMERCE.work*amount*.45>=people*t.seconds;}
