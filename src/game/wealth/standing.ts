/** How well a town and each home in it really stand, 0 (poor) to 1 (rich), and how dirty its streets are. Read only: nothing is set here, all of it is
 *  counted from what the people have built, stored, bought and let go. The pictures (houses, ground, what stands about) and the hall's card use it. */
import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {FOOD_PER_PERSON_SECOND,foodDemand} from '../settlement';
import {foodInventory} from '../pantry';
import {yearSecondsOf} from '../calendarPacing';
import {TRADE_GOODS,type GoodKind} from '../tradeNeeds';
import {modernOf} from '../eras/modern';
import {DRAINS} from '../eras/industrial/drains';
import {FINE_WORTH,landOf,purse} from './runtime';
import {hoardWorth} from './treasures';
import {wealthOf,wealthTeam} from './state';

export const STANDING={/** seconds of play between two counts */every:20,
 /** worth in store for each person, in years of its eating, at which half of the full mark is reached */half:1.6,
 /** points of public works, for a town of `size` people, at which half of the full mark is reached */works:5,size:60,
 /** people whose ash, dung and refuse the ground round a town takes without help */ground:45,well:12,piped:35,sewage:120,full:80,
 weights:{goods:.4,works:.3,homes:.18,order:.12},
 /** the plain sums of real towns lie between these */low:.2,high:.68,
 /** how far the richest and poorest house of a town can stand from its middle */reach:.62,
} as const;
/** What a public building says of the town that could spare the hands for it. */
const WORKS:Partial<Record<Building['type'],number>>={well:.25,cistern:.4,greatCistern:1,market:1,temple:2,university:3,keep:1.5,aqueduct:.5,mootHall:.8,bathhouse:2,theatre:2.5,fountainHouse:1.5,mint:1.2,schoolhouse:1.2,hospital:1.5,lighthouse:1.5,guildHall:1.6,monastery:1.8,inn:.8,bellTower:1.6,countingHouse:1.2,printShop:1,workersHall:.8,drainWorks:1.2,waterworks:1.6,sewageWorks:1.6,library:2.2,observatory:2,golfCourse:1.5,radioStation:1,powerStation:1,vineyard:.5,dome:1,closedGarden:2,grove:.3,cairn:.3};
export type TownStanding={hall:number;team:number;x:number;z:number;people:number;/** 0..1 */rank:number;/** 0 clean .. 1 filthy */dirt:number;goods:number;works:number;homes:number;order:number};
type Count={at:number;n:number;towns:Map<number,TownStanding>;/** building id -> standing */homes:Map<number,number>};
const kept=new WeakMap<Game,Count>();
const c01=(x:number)=>Math.max(0,Math.min(1,x)),half=(x:number,h:number)=>x/(x+h);
/** Everything a people has laid by, for each head, against a year's food. */
function goodsPerHead(g:Game,team:number,people:number){
 const t=g.tribe(team),year=FOOD_PER_PERSON_SECOND*yearSecondsOf(g.state);let n=0;for(const v of Object.values(foodInventory(t)))n+=v||0;
 n+=(t.wood||0)*1.2+(t.stone||0)*2.2+(t.copper||0)*4.5+(t.iron||0)*6.5;
 for(const [k,v] of Object.entries(t.items??{})){const w=TRADE_GOODS[k as GoodKind]?.worth;if(w&&v)n+=w*Math.min(v as number,people);} // more of one thing than there are people is a heap, not wealth
 for(const h of wealthOf(g.state)?.houses??[])if(h.team===team)n+=hoardWorth(h);
 for(const u of g.state.units)if(u.team===team&&u.fine)n+=FINE_WORTH[u.fine.cloth]*2;
 return n/Math.max(1,people*year);
}
function count(g:Game):Count{
 const towns=new Map<number,TownStanding>(),homes=new Map<number,number>(),halls=new Map<number,Building[]>(),own=new Map<number,Building[]>(),folk=new Map<number,Unit[]>();
 for(const b of g.state.buildings){if(b.hp<=0||!g.finished(b))continue;(own.get(b.team)??own.set(b.team,[]).get(b.team)!).push(b);if(b.type==='townhall')(halls.get(b.team)??halls.set(b.team,[]).get(b.team)!).push(b);}
 for(const u of g.state.units)if(u.hp>0&&!u.prisoner)(folk.get(u.team)??folk.set(u.team,[]).get(u.team)!).push(u);
 for(const [team,hs] of halls){if(team===3)continue;
  const people=folk.get(team)??[];if(!people.length)continue;
  const goods=half(goodsPerHead(g,team,people.length),STANDING.half),fed=c01(Object.values(foodInventory(g.tribe(team))).reduce((a,b)=>a+(b||0),0)/Math.max(1,foodDemand(g,team)*yearSecondsOf(g.state)*.25));
  const near=(x:number,z:number)=>{let best=hs[0],d=Infinity;for(const h of hs){const q=(h.x-x)**2+(h.z-z)**2;if(q<d){d=q;best=h;}}return best.id;};
  const at=new Map(hs.map(h=>[h.id,{people:0,sick:0,works:0,seen:new Map<string,number>(),wells:0,piped:0,sewage:0,homes:0,fine:0,all:0,hurt:0}]));
  for(const u of people){const s=at.get(u.homeHall!==undefined&&at.has(u.homeHall)?u.homeHall:near(u.x,u.z))!;s.people++;if((u.sickUntil??0)>g.state.time)s.sick++;}
  for(const b of own.get(team)??[]){const s=at.get(near(b.x,b.z))!,w=WORKS[b.type];s.all++;if(b.hp<b.maxHp*.6||(b.maintenance?.condition??1)<.5)s.hurt++;
   if(w){const n=s.seen.get(b.type)??0;s.seen.set(b.type,n+1);s.works+=w*.5**n;}
   if(b.type==='well'||b.type==='fountainHouse'||b.type==='cistern')s.wells++;else if(b.type==='aqueduct'||b.type==='waterworks')s.piped=1;else if(b.type==='sewageWorks')s.sewage++;
   if(b.type==='hut'||b.type==='house'){s.homes++;s.fine+=b.type==='house'?1+.25*((b.storeys??1)-1):b.tier?.6:.15;}}
  for(const w of g.state.wonders??[])if(w.team===team&&!('ruined' in w&&w.ruined)){const s=at.get(near(w.x,w.z));if(s)s.works+=4;}
  const drains=modernOf(g.state,team).drains*DRAINS.serves;
  for(const h of hs){const s=at.get(h.id)!,share=s.people/people.length,works=half(s.works,STANDING.works*Math.sqrt(Math.max(.25,s.people/STANDING.size))),built=s.homes?c01(s.fine/s.homes):0;
   const over=s.people-STANDING.ground-Math.min(3,s.wells)*STANDING.well-s.piped*STANDING.piped-s.sewage*STANDING.sewage-drains*share,dirt=c01(c01(over/STANDING.full)*.85+.5*s.sick/Math.max(1,s.people)+.3*(1-fed)*Number(s.people>12)+.4*s.hurt/Math.max(1,s.all));
   const order=c01(1-dirt)*fed,W=STANDING.weights,rank=c01(((W.goods*goods+W.works*works+W.homes*built+W.order*order)*(.7+.3*fed)-STANDING.low)/(STANDING.high-STANDING.low));
   towns.set(h.id,{hall:h.id,team,x:h.x,z:h.z,people:s.people,rank,dirt,goods,works,homes:built,order});}
  // who lives where: a rich house in a poor town is still a rich house
  const w=wealthOf(g.state),t=wealthTeam(g.state,team),rows=(w?.houses??[]).filter(h=>h.team===team),worth=new Map(rows.map(h=>[h.id,purse(h)+hoardWorth(h)+(landOf(h)*60+h.herd*12)*(t?.keep??0)])),order=rows.length>2&&(t?.keep??0)>.05?[...worth.values()].sort((a,b)=>a-b):null;
  const place=(v:number)=>{let lo=0,hi=order!.length;while(lo<hi){const m=(lo+hi)>>1;if(order![m]<=v)lo=m+1;else hi=m;}return lo/order!.length;},spread=order?STANDING.reach*c01((t?.gini??0)/.4):0;
  const best=new Map<number,number>();if(order)for(const u of people){const b=u.homeDwelling?.building,v=u.house===undefined?undefined:worth.get(u.house);if(b!==undefined&&v!==undefined&&v>(best.get(b)??-1))best.set(b,v);}
  for(const b of own.get(team)??[]){const base=towns.get(near(b.x,b.z))!.rank,v=best.get(b.id);homes.set(b.id,c01(b.type==='townhall'?base+.12:v===undefined?base:base+(place(v)-.55)*spread));}
 }
 return {at:g.state.time,n:g.state.buildings.length,towns,homes};
}
function now(g:Game):Count{const c=kept.get(g);if(c&&g.state.time>=c.at&&g.state.time-c.at<STANDING.every)return c;const q=count(g);kept.set(g,q);return q;}
export const townStanding=(g:Game,hall:number):TownStanding|undefined=>now(g).towns.get(hall);
export const allTowns=(g:Game):readonly TownStanding[]=>[...now(g).towns.values()];
/** Undefined where nobody can tell: a camp without a hall, a building still going up. */
export const homeStanding=(g:Game,b:{id:number}):number|undefined=>now(g).homes.get(b.id);
export const standingWord=(r:number)=>r<.2?'poor':r<.34?'plain':r<.5?'well kept':r<.67?'wealthy':'splendid';
export const dirtWord=(d:number)=>d<.15?'clean':d<.4?'dusty':d<.7?'dirty':'foul';
