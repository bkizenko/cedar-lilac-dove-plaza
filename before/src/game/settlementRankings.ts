import type {Game} from './sim';
import type {Building,Unit} from './types';
import type {GamePrestigeView} from './prestigeGame';
import type {PrestigeComponent} from './prestigeScore';
import {settlementDemographicsFor} from './settlementDemographics';
import {closestHall,SCOPE_RADIUS} from './realm/hallGeometry';
import {localFoodBalance,settlementHalls} from './settlements/economy';
import {isDependent} from './settlement';

export const SETTLEMENT_RANK_METRICS={
 present:{label:'People nearby',hint:'Living residents within 90 m of their nearest completed town hall, counted once.'},
 food:{label:'Food received / min',hint:'Recorded edible nourishment receipts per simulation minute, not inventory or gross harvest.'},
 foodBalance:{label:'Food balance / min',hint:'Recorded nourishment arrivals minus the demand of nearby people; the pantry is communal.'},
 logs:{label:'Logs received',hint:'Recorded cumulative physical inter-town timber receipts, not stock.'},
 stone:{label:'Stone received',hint:'Recorded cumulative physical inter-town stone receipts, not stock.'},
 buildings:{label:'Completed buildings',hint:'Living, completed own structures within 90 m of their nearest hall, including the hall.'},
 healthy:{label:'Healthy resident equivalents',hint:'Nearby health fractions summed, excluding sick residents.'},
 workers:{label:'Civilian adults',hint:'Nearby adult workers not in the militia or permanent guard; not necessarily idle.'},
 foodWorkers:{label:'People doing food work',hint:'Nearby people actively gathering food or returning a food load.'},
 children:{label:'Children nearby',hint:'Nearby living dependents; this is a present count, not a birth rate.'},
 births:{label:'Births / year',hint:'Average actual births per completed measured year.'},
 deaths:{label:'Deaths / year',hint:'Average actual deaths per completed measured year.'},
} as const;
export type SettlementRankMetric=keyof typeof SETTLEMENT_RANK_METRICS;
export type SettlementDemographicRates={completedYears:number;birthsPerYear:number|null;deathsPerYear:number|null};
export type SettlementRanking={
 id:number;name:string;x:number;z:number;assigned:number;foodObservedSeconds:number;
 demographicYears:number;birthsThisYear:number|null;deathsThisYear:number|null;values:Record<SettlementRankMetric,number|null>;
};
export type SettlementRankingSnapshot={rows:SettlementRanking[];unassigned:number;outside:number};
const finite=(v:number|undefined)=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
function nearbyHall(halls:readonly Building[],point:{x:number;z:number}){
 const hall=closestHall(halls,point);
 return hall&&(hall.x-point.x)**2+(hall.z-point.z)**2<=SCOPE_RADIUS**2?hall:undefined;
}
/** Read-only, owned towns only; called from the open ledger, never from simulation ticks.
 * Residence and current physical presence are deliberately independent. Historical rates
 * are optional until genuine completed-year evidence is available (never inferred from children). */
export function settlementRankingSnapshot(g:Game,rates?:ReadonlyMap<number,SettlementDemographicRates>):SettlementRankingSnapshot{
 const halls=settlementHalls(g,0),rows=new Map<number,SettlementRanking>(),members=new Map<number,Unit[]>();
 const names=new Map((g.state.communities??[]).filter(c=>c.team===0).map(c=>[c.hall,c.name]));
 for(const hall of halls){
  const flow=hall.townResourceFlow?.team===0?hall.townResourceFlow:undefined;
  const measured=settlementDemographicsFor(g.state,hall.id,0);
  const demographics=rates?.get(hall.id)??measured;
  rows.set(hall.id,{id:hall.id,name:names.get(hall.id)??(halls.length===1?'Town Hall':`Town Hall ${hall.id}`),x:hall.x,z:hall.z,assigned:0,foodObservedSeconds:0,demographicYears:demographics.completedYears,birthsThisYear:measured.birthsThisYear,deathsThisYear:measured.deathsThisYear,
   values:{present:0,food:null,foodBalance:null,logs:finite(flow?.woodIn),stone:finite(flow?.stoneIn),buildings:0,healthy:0,workers:0,foodWorkers:0,children:0,births:finite(demographics?.birthsPerYear??undefined),deaths:finite(demographics?.deathsPerYear??undefined)}});
  members.set(hall.id,[]);
 }
 let unassigned=0,outside=0;
 const seenPeople=new Set<number>(),seenBuildings=new Set<number>();
 for(const u of g.state.units){
  if(u.team!==0||u.hp<=0||u.prisoner||u.type==='leader'||seenPeople.has(u.id))continue;
  seenPeople.add(u.id);
  const home=u.homeHall===undefined?undefined:rows.get(u.homeHall);
  if(home)home.assigned++;else unassigned++;
  const hall=nearbyHall(halls,u);
  if(!hall){outside++;continue;}
  members.get(hall.id)!.push(u);
 }
 for(const b of g.state.buildings){
  if(b.team!==0||b.hp<=0||!g.finished(b)||seenBuildings.has(b.id))continue;
  seenBuildings.add(b.id);const hall=nearbyHall(halls,b);
  if(hall){const values=rows.get(hall.id)!.values;values.buildings=(values.buildings??0)+1;}
 }
 for(const hall of halls){
  const row=rows.get(hall.id)!,people=members.get(hall.id)!;
  const values=row.values;
  values.present=people.length;
  values.healthy=people.reduce((n,u)=>n+((u.sickUntil??0)<=g.state.time?Math.max(0,Math.min(1,u.hp/Math.max(1,u.maxHp))):0),0);
  values.children=people.filter(u=>isDependent(g,u)).length;
  values.workers=people.filter(u=>u.type==='worker'&&!isDependent(g,u)&&!u.militia&&!u.standingGuard).length;
  values.foodWorkers=people.filter(u=>!u.emergency&&(u.job==='food'&&u.order==='gather'||u.order==='return'&&u.carry>0&&u.carryType==='food')).length;
  const balance=localFoodBalance(g,hall,people);
  row.foodObservedSeconds=balance.observedSeconds;
  if(balance.hasFoodHistory){values.food=balance.localFood;values.foodBalance=balance.foodBalancePerMinute;}
 }
 return {rows:[...rows.values()],unassigned,outside};
}
type Rankable={id:number;value:number|null};
function rank<T extends Rankable>(rows:readonly T[],ascending=false){
 const ordered=[...rows].sort((a,b)=>a.value===null?(b.value===null?a.id-b.id:1):b.value===null?-1:(ascending?a.value-b.value:b.value-a.value)||a.id-b.id);
 let lastValue:number|null=null,lastRank=0;
 return ordered.map((row,i)=>{
  if(row.value===null)return {...row,rank:null};
  if(row.value!==lastValue){lastValue=row.value;lastRank=i+1;}
  return {...row,rank:lastRank};
 });
}
/** Ties share a rank, missing values follow measured zero. Lower mortality is better. */
export function rankSettlementRows(rows:readonly SettlementRanking[],metric:SettlementRankMetric){
 return rank(rows.map(row=>({...row,value:row.values[metric]})),metric==='deaths');
}
/** Compare only the chosen common component, not incompatible totals/subtotals. Rows never expose hidden views. */
export function rankInternationalEvidence(own:GamePrestigeView|undefined,rivals:readonly GamePrestigeView[],metric:PrestigeComponent){
 const rows:({id:number;value:number|null;name:string;knowledge:GamePrestigeView['knowledge'];observedAt:number|null;knownSubtotal:number|null})[]=[];
 const seen=new Set<number>();
 for(const view of [...(own?.knowledge==='own'?[own]:[]),...rivals.filter(r=>r.knowledge!=='own')]){
  if(seen.has(view.subject))continue;seen.add(view.subject);
  const isOwn=view.knowledge==='own',observed=view.knowledge==='observed'&&finite(view.observedAt??undefined)!==null;
  const civic=view.components.find(row=>row.component===metric),eligible=isOwn||observed;
  rows.push({id:view.subject,knowledge:isOwn?'own':observed?'observed':'unknown',
   name:isOwn?'Your society':(observed||view.identityKnown)?view.communityName||`Community ${view.subject}`:'Unknown community',
   observedAt:observed?view.observedAt:null,value:eligible&&civic?.available?finite(civic.points??undefined):null,
   knownSubtotal:eligible?finite(view.knownSubtotal):null});
 }
 return rank(rows);
}

export function rankInternationalCivicWorks(own:GamePrestigeView|undefined,rivals:readonly GamePrestigeView[]){
 return rankInternationalEvidence(own,rivals,'civicWorks');
}
