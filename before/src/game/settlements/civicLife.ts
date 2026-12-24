import {buildingHousingPlaces} from '../buildingFabric';
import type {Game} from '../sim';
import {activeGovernors,governanceOf} from '../governance';
import {foodInventory,takeFoodLot} from '../pantry';
import {reserveSeconds} from '../settlement';
import {seasonSecondsOf} from '../calendarPacing';
import {BUILDINGS} from '../constants';
import {freshWaterNearby} from '../waterNearby';
import {onGuardDuty} from '../guardDuty';
import {agePeace} from '../ages/runtime';
import {writtenRoom} from '../eras/writing/index';
import {armedMany} from '../eras/iron/index';

const limit01=(n:number)=>Math.max(0,Math.min(1,n));
type Rank='Hamlet'|'Village'|'Town'|'City';
type CivicBuilding={type:string;pop?:number};
export type CivicStanding={rank:Rank;institutions:number;workload:number;crowding:number;contentment:number;cohesion:number;reasons:string[]};
/** Buildings represent institutions only when usable and in the community.
 * City is a local fabric of households, exchange and public works, not an era button. */
export function civicStanding(people:{fatigue?:number;hunger?:number}[],buildings:CivicBuilding[],housing:number,festivals:boolean,beerPerPerson:number,underThreat:boolean,/** they live by a river or lake */byWater=false):CivicStanding{
 const count=people.length,types=new Set(buildings.map(b=>b.type));
 const market=types.has('market')||types.has('dock'),meeting=types.has('temple'),water=!byWater&&['well','cistern','greatCistern','aqueduct'].some(t=>types.has(t))||byWater&&types.has('aqueduct'),stores=types.has('warehouse');
 const institutions=Number(market)+Number(meeting)+Number(water||byWater&&(market||meeting||stores))+Number(stores);
 const rank:Rank=count>=36&&market&&institutions>=3?'City':count>=18&&institutions>=1?'Town':count>=7?'Village':'Hamlet';
 const workload=count?people.reduce((n,u)=>n+limit01(u.fatigue||0),0)/count:0;
 const hunger=count?people.reduce((n,u)=>n+limit01((u.hunger||0)/120),0)/count:0;
 const crowding=limit01((count-housing)/Math.max(1,count));
 const brew=limit01(beerPerPerson*.8);
 const cohesion=limit01((meeting?.22:0)+(festivals?.26:0)+(stores?.12:0)+(market?.12:0)+brew*.1+(underThreat&&hunger<.2?.08:0));
 const contentment=Math.round(100*limit01(.57+cohesion*.35+(water||byWater?.08:0)-workload*.24-hunger*.45-crowding*.28));
 const reasons:string[]=[];
 if(hunger>.2)reasons.push('Hungry households — prioritize ready meals');
 if(crowding>0)reasons.push('Overcrowded homes — add '+(count-housing)+' more '+(count-housing===1?'bed':'beds'));
 if(workload>.45)reasons.push('Tired workers');
 if(!water&&!byWater&&count>=18)reasons.push('Water is a long walk. A well or cistern would help');
 if(meeting)reasons.push('Shared gathering place');
 if(festivals)reasons.push('Seasonal feasts and stories');
 if(brew>.05)reasons.push('Brewed drinks available');
 if(underThreat&&hunger<.2)reasons.push('United against danger');
 return {rank,institutions,workload,crowding,contentment,cohesion,reasons};
}
/** More halls and delegated officials give a civilization more administrative
 * room. Residents also contribute capacity. Existing settlements are grandfathered. */
export function constructionAuthority(g:Game,team=0){
 const halls=g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b)).length;
 const people=g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner).length;
 const governors=activeGovernors(g,team).length;
 const law=governanceOf(g,team).policies.includes('lawCode');
 const used=g.state.buildings.filter(b=>b.team===team&&b.hp>0).length;
 const maximum=64+64*halls+2*people+32*governors+(law?32:0)+writtenRoom(g,team);
 return{used,maximum,halls,governors};
}
/** Civilization-wide pressure, sampled by the established political model.
 * Beer availability reflects actual consumable stock, never phantom goods. */
// Low stores cause concern. Full shortage penalties require widespread missed meals.
export function foodUnrestShare(seconds:number,hungryShare:number){
 return limit01(1-seconds/600)*(.2+.8*limit01(hungryShare));
}
const cache=new WeakMap<Game,Map<number,{at:number;pressure:number;why:string[];hungerShare:number}>>();
export function civicPressure(g:Game,team:number){
 let m=cache.get(g);if(!m){m=new Map();cache.set(g,m);}
 const prev=m.get(team),now=g.state.time;if(prev&&now>=prev.at&&now-prev.at<12)return prev;
 const people=g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner&&!u.expedition&&!u.scout&&!u.scoutProvisions&&!u.seaExplorationId&&!(u.order==='explore'&&!u.searchJob));
 const buildings=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&g.finished(b)),stock=foodInventory(g.tribe(team));
 const housing=buildings.reduce((n,b)=>n+buildingHousingPlaces(b),0);
 const civ=civicStanding(people,buildings,housing,governanceOf(g,team).policies.includes('festivals'),(stock.beer+stock.smallBeer)/Math.max(1,people.length),team===0&&!!g.state.raidCampaign?.active,(h=>(h.length?h:[g.campOf(team)]).every(p=>freshWaterNearby(g,p,team)))(buildings.filter(b=>b.type==='townhall')));
 const authority=constructionAuthority(g,team),strain=limit01((authority.used/Math.max(1,authority.maximum)-.8)/.5);
 const hungerShare=people.length?people.filter(u=>(u.hunger??0)>=45).length/people.length:0;
 const scarcity=limit01(1-reserveSeconds(g,team)/120);
 // Food scarcity only becomes major political pressure when people have actually missed meals.
 const desperation=hungerShare*scarcity;
 const guards=people.filter(u=>u.militia&&u.hp>u.maxHp*.35&&onGuardDuty(g,u)).length;
 // where every house has its own iron spear, a few guards awe nobody
 const armed=armedMany(g,team),order=Math.min(12,guards/Math.max(1,people.length)*60)*(armed?.5:1);
 const peace=agePeace(g,team);
 const pressure=Math.round(Math.max(-8,Math.min(55,(55-civ.contentment)*.35+strain*9+desperation*38-order-peace.calm)));

 const why=civ.reasons.slice();why.push(...peace.why);if(strain>.2)why.push('Administration stretched thin');if(desperation>.2)why.push('Starving families demand relief');if(order>=3)why.push('Armed watch restrains unrest');if(armed&&guards>0)why.push('Every house has its own spear, so guards count for less');
 const result={at:now,pressure,why,hungerShare};m.set(team,result);return result;
}

/** Rest after shared meals, games and stories. No new assignment or interrupt
 * of player orders. A gathering can use real brewed surplus, never famine food. */
export function tickCivicGatherings(g:Game,team=0){
 if(!governanceOf(g,team).policies.includes('festivals'))return;
 const time=g.state.time,season=seasonSecondsOf(g.state),stock=foodInventory(g.tribe(team));
 if(reserveSeconds(g,team)<300)return;
 const halls=g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&g.finished(b)&&b.hp>0);
 const members=new Map<number,Game['state']['units']>();
 for(const u of g.state.units)if(u.team===team&&u.hp>0&&!u.prisoner&&!u.expedition&&u.homeHall!==undefined){
  const list=members.get(u.homeHall)??[];list.push(u);members.set(u.homeHall,list);
 }
 for(const hall of halls){
  if(hall.lastFeastAt!==undefined&&time-hall.lastFeastAt<season)continue;
  const near=(members.get(hall.id)??[]).filter(u=>Math.hypot(u.x-hall.x,u.z-hall.z)<100&&(u.hunger??0)<30);
  if(near.length<7)continue;
  const quantity=Math.min(near.length*.06,(stock.smallBeer+stock.beer)*.1);
  let served=0;
  for(const kind of ['smallBeer','beer'] as const){
   const n=Math.min(quantity-served,stock[kind]);if(n>0&&takeFoodLot(g,team,kind,n)){stock[kind]-=n;served+=n;}
  }
  hall.lastFeastAt=time;
  for(const u of near)u.fatigue=Math.max(0,(u.fatigue??0)-.12-(served>0?.04:0));
  const name=g.state.communities?.find(c=>c.hall===hall.id)?.name??'The village';
  const history=g.state.lifeHistory??=[];history.push({team,time,text:name+(served>0?' shared ale, games and stories.':' gathered for games and stories.')});if(history.length>256)history.shift();
 }
}
