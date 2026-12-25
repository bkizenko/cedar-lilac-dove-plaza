import {proposeFromReport} from './deals/index';
import {strategyOf} from './strategy/state';
import {answer} from './deals/planner';
import {asDeal} from './deals/rules';
import {validQuote} from './deals/validation';
import {promisedStock} from './tradeNeeds';
import {rememberGift} from './societyRelations';
import {resolveGate} from './extensions';
import {journeyPermit,partyRisk} from './rulersRuntime';
import {knownSettlementSite,localSettlementHall,beginSettlementJourney,settlementJourneySite} from './barter';
import{observePartnerTrade,tradeIntelAdvice}from'./tradeIntel';
import{hasTaskCommitment}from'./workCommitments';
import {paysTheWalk} from './commerce/worth';
import {TRADE_PRICING} from "./tradePricing";
import {equipCaravan} from "./caravans";
import {isRivalTeam} from "./factions";
import {rivalMultipliers} from './rivalCompetence';
import type {Game} from './sim';
import type {ResKind,Unit,Building,TradeDeal} from './types';
import {foodDemand,isDependent,reserveSeconds} from './settlement';
import {rivalMaterialReserve} from './rivalDevelopment';
import {supplyDrops,supplyApproach,supplyReached,type SupplyDrop} from './campAnchor';
import {tradeIntelHomeReached} from './tradeIntelHome';
import {receiveCarriedFood,setTradeResource,withdrawTradeResource,planTradeResource,commitTradeResource,validCarriedFood,TRADE_FOOD_RULES} from './tradeFood';

const goods:ResKind[]=['wood','stone','copper','iron','food'];
const worth=TRADE_PRICING.worth;
const usable=(g:Game,team:number,k:ResKind)=>{if(k!=='copper'&&k!=='iron')return true;const m=resolveGate(g,team,`mine:${k}`);return m===undefined?g.tribe(team).age>=(k==='copper'?1:2):m===null;}; // RP1: the mining method when the rival has a record
export const visitGoodUsable=usable;
export function rivalTradeReserve(g:Game,team:number,k:ResKind){
  if(k==='food')return foodDemand(g,team)*900;
  return rivalMaterialReserve(g,team,k);
}
export const RIVAL_REFUSAL_MEMORY=900;
/** News travels with the returning trader, never straight from a remote market. */
export function reportRivalRefusal(g:Game,u:Unit){
 const m=u.visit;
 if(m?.phase!=='return'||m.team===undefined||!m.wanted||!u.carryType||u.carry<=0||u.carryType===m.wanted)return;
 if(!tradeIntelHomeReached(g,u))return;
 const reports=(g.state.rivalTradeRefusals||[]).filter(r=>g.state.time-r.time<RIVAL_REFUSAL_MEMORY&&
  !(r.team===u.team&&r.partner===m.team&&r.wanted===m.wanted&&r.offered===u.carryType));
 reports.push({team:u.team,partner:m.team,wanted:m.wanted,offered:u.carryType,time:u.tradeIntelCargo?.find(r=>r.observer===u.team&&r.partner===m.team)?.observedAt??g.state.time});
 g.state.rivalTradeRefusals=reports.slice(-128);
}
/** Unpaid visit intents reserve the resident, never the goods. */
const VISIT_LOAD_SECONDS=180;
type VisitCache={drop:SupplyDrop;spot:{x:number;z:number}};
const visitCache=new WeakMap<Unit,{state:Game['state'];until:number;revision:number;home?:VisitCache}>();
export function rivalVisitCache(g:Game,u:Unit):VisitCache|undefined{
 const revision=g.navigationRevision(),old=visitCache.get(u);
 if(old?.state===g.state&&old.revision===revision&&old.until>g.state.time&&(!old.home||old.home.drop.kind==='camp'||old.home.drop.team===u.team&&old.home.drop.hp>0))return old.home;
 let home:VisitCache|undefined;
 for(const drop of supplyDrops(g,u.team).sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z))){
  const spot=supplyApproach(g,u,drop);if(spot){home={drop,spot};break;}
 }
 visitCache.set(u,{state:g.state,until:g.state.time+2,revision,home});return home;
}
const visitReserve=(g:Game,u:Unit,k:ResKind)=>u.visit?.team!==undefined?rivalTradeReserve(g,u.team,k):k==='food'?foodDemand(g,u.team)*240:k==='wood'?20:10;
function stopLoading(u:Unit,atHome=false){
 delete u.visit;delete u.settlementJourney;u.order=atHome?'idle':'return';u.node=null;u.target=null;u.stuckT=0;
 if(!atHome){u.recalled=true;u.stationOnArrival=false;}
 u.workReason='Trading offer cancelled before loading; all stock stays at home';
}
/** A load can only withdraw current surplus at a physical own entrance; once
 * loaded the ordinary visitor return/exchange executor owns the paid cargo. */
function loadRivalVisit(g:Game,u:Unit,home:VisitCache){
 const m=u.visit,l=m?.loading;if(!l||!m||!supplyReached(g,u,home.drop,home.spot))return false;
 const t=g.tribe(u.team),partner=m.team??0,site=settlementJourneySite(g,u,partner);
 if(!site||g.isFoe(u.team,partner)||!g.tribe(partner)?.alive||!g.interactionSpot(u,site)||!usable(g,u.team,l.offered)||
    (m.wanted!==undefined&&(!usable(g,u.team,m.wanted)||t[m.wanted]>=rivalTradeReserve(g,u.team,m.wanted)))){stopLoading(u,true);return false;}
 const amount=m.quote?l.amount:Math.min(l.amount,Math.floor(t[l.offered]-visitReserve(g,u,l.offered)),l.offered==='food'?TRADE_FOOD_RULES.maximumUnits:512);
 // A quoted load must still be available in full. Other promises, a
 // shortage or a changed method can cancel it before any goods leave.
 if(m.quote){
  if(!usable(g,u.team,m.quote.get)||t[l.offered]-promisedStock(g,u.team,l.offered)<amount){
   stopLoading(u,true);return false;
  }
 }else if(amount<4||reserveSeconds(g,u.team)<(m.team===undefined?240:600)){stopLoading(u,true);return false;}
 const lot=withdrawTradeResource(g,u.team,l.offered,amount);if(!lot){stopLoading(u,true);return false;}
 equipCaravan(g,u);setTradeResource(u,l.offered,amount,lot);delete m.loading;
 u.tx=site.x;u.tz=site.z;u.order='move';u.workReason=m.wanted?'Taking surplus to a known village to seek '+m.wanted:'Carrying goods to meet another community';g.invalidateRoute(u);return true;
}
export function beginRivalVisit(g:Game,u:Unit,site:Building,offered:ResKind,amount:number,wanted?:ResKind,quote?:TradeDeal){
 if(quote&&(!validQuote(quote)||quote.give!==offered||quote.giveAmt!==amount||wanted!==undefined||u.team===site.team))return false;
 const home=rivalVisitCache(g,u);
 if(!home||u.visit||u.carry||amount<4||!g.interactionSpot(u,site))return false;
 beginSettlementJourney(g,u,site);
 u.visit={phase:'outbound',wait:0,...(quote?{quote,...(site.team===0?{}:{team:site.team})}:wanted?{team:site.team,wanted}:site.team!==0?{team:site.team,gift:true as const}:{}),loading:{offered,amount:Math.min(512,Math.floor(amount)),until:g.state.time+VISIT_LOAD_SECONDS}};
 u.order='move';u.node=null;u.target=null;u.job=null;u.jobLock=false;u.stuckT=0;
 u.tx=home.spot.x;u.tz=home.spot.z;u.workReason='Walking to an own cache to load a real trade offer';g.invalidateRoute(u);
 return supplyReached(g,u,home.drop,home.spot)?loadRivalVisit(g,u,home):true;
}
export function rivalVisitLoadingAI(g:Game,u:Unit,dt:number){
 const loading=u.visit?.loading;if(!loading)return false;
 const home=rivalVisitCache(g,u);
 if(!home||u.stuckT>8||g.state.time>=loading.until||g.isFoe(u.team,u.visit!.team??0)){stopLoading(u,!!home&&supplyReached(g,u,home.drop,home.spot));return true;}
 if(supplyReached(g,u,home.drop,home.spot)){loadRivalVisit(g,u,home);return true;}
 u.order='move';u.tx=home.spot.x;u.tz=home.spot.z;u.workReason='Walking to an own cache to load a real trade offer';g.steer(u,dt);return true;
}
/** Cheap geometry before exact reachability. A whole mature workforce must
 * not each compute every warehouse frontage just to find one trader. */
export function rankRivalVisitWorkers(g:Game,team:number,workers:Unit[]){
 const drops=supplyDrops(g,team),distance=new Map<Unit,number>();
 for(const u of workers){let nearest=Infinity;for(const b of drops)nearest=Math.min(nearest,Math.hypot(u.x-b.x,u.z-b.z)-(b.kind==='camp'?b.radius:Math.max(b.w,b.d)*.4));distance.set(u,nearest);}
 return workers.sort((a,b)=>(distance.get(a)??Infinity)-(distance.get(b)??Infinity)||Number(a.order!=='idle')-Number(b.order!=='idle')||a.id-b.id);
}
const reviews=new WeakMap<Game,Map<number,number>>();
/** A resident takes an offer to a known community. Its stocks are inspected
 * only on arrival; no purchase or payment occurs across the map. */
export function dispatchRivalBarter(g:Game,team:number,/** only if the load pays for the walk */worthwhile=false){
  if(!isRivalTeam(team)||!g.tribe(team).alive||g.popNow(team)<6||reserveSeconds(g,team)<600)return false;
  let clock=reviews.get(g);if(!clock){clock=new Map();reviews.set(g,clock);}
  const due=clock.get(team)||0;const permit=journeyPermit(g,team,'trade'),tradeSkill=rivalMultipliers(g,team).trade,cadence=(permit?.cadence??120)/tradeSkill;
  if(due>g.state.time&&due<=g.state.time+cadence)return false;
  clock.set(team,g.state.time+cadence);
  if(g.state.units.some(u=>u.team===team&&u.hp>0&&u.visit))return false;
  const t=g.tribe(team);
  const wants=goods.filter(k=>usable(g,team,k)&&t[k]<rivalTradeReserve(g,team,k))
    .sort((a,b)=>(1-t[b]/rivalTradeReserve(g,team,b))-(1-t[a]/rivalTradeReserve(g,team,a)));
  if(!wants.length)return false;
  const offers=goods.filter(k=>usable(g,team,k)&&t[k]-rivalTradeReserve(g,team,k)>=12)
    .sort((a,b)=>Number(a==='food')-Number(b==='food')||(t[b]-rivalTradeReserve(g,team,b))*worth[b]-(t[a]-rivalTradeReserve(g,team,a))*worth[a]);
  if(!offers.length)return false;
  const adults=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!isDependent(g,u));
  const workers=adults.filter(u=>!u.prisoner&&!u.militia&&!hasTaskCommitment(u)&&u.carry===0&&!u.societyMissionId&&!u.coastalVoyageId&&!u.coastalCommissionId&&!u.jobLock&&!u.buildOrder&&!u.tamingWork&&!u.husbandryWork&&!u.tributeJourney&&!u.visit&&!u.scout&&!u.expedition&&!u.envoy&&!u.emergency&&!u.recalled&&
    !u.foundingJourney&&!u.weaponWork&&!u.haulageWork&&!u.farmToolWork&&!u.studyCrop&&u.drill==null&&['idle','gather'].includes(u.order));
  if(workers.length<4)return false;
  // On the existing review clock, a ruler with recent, physically returned
  // news can ask a known partner for an exact exchange, including the player.
  if(strategyOf(g.state,team)){
    const reports=(g.state.tradeIntel?.reports??[]).filter(r=>r.observer===team)
      .sort((a,b)=>(b.receivedAt??0)-(a.receivedAt??0));
    for(const r of reports.slice(0,2)){
      if(g.state.tradeNeeds?.offers.some(o=>o.from===team&&o.to===r.partner&&['proposed','loading','outbound','returning'].includes(o.phase)))continue;
      if(proposeFromReport(g,team,r.partner).ok)return true;
    }
  }
  rankRivalVisitWorkers(g,team,workers);
  const halls=g.state.tribes.filter(t=>isRivalTeam(t.id)&&t.id!==team&&t.alive&&!g.isFoe(team,t.id)).map(t=>knownSettlementSite(g,t.id,team)).filter((h):h is NonNullable<typeof h>=>!!h);
  const choices=wants.flatMap((wanted,needIndex)=>offers.filter(offered=>offered!==wanted).flatMap((offered,offerIndex)=>halls.map(destination=>({wanted,offered,destination,advice:tradeIntelAdvice(g,team,destination.team,offered,wanted),needIndex,offerIndex}))))
    .filter(c=>c.advice.status!=='discouraged'&&(!worthwhile||paysTheWalk(g,team,c.destination.team,c.destination,c.offered,Math.min(32,Math.floor(t[c.offered]-rivalTradeReserve(g,team,c.offered)))))&&!g.state.rivalTradeRefusals?.some(r=>r.team===team&&r.partner===c.destination.team&&r.wanted===c.wanted&&r.offered===c.offered&&g.state.time-r.time<RIVAL_REFUSAL_MEMORY))
    .sort((a,b)=>a.needIndex*80+a.offerIndex*4-a.advice.score-(b.needIndex*80+b.offerIndex*4-b.advice.score));
  let chosen:typeof choices[number]|undefined,u:Unit|undefined;
  search:for(const choice of choices)for(const candidate of workers)if(rivalVisitCache(g,candidate)&&g.interactionSpot(candidate,choice.destination)){chosen=choice;u=candidate;break search;}
  if(!u||!chosen)return false;const{wanted,offered,destination}=chosen;
  // rulers: a caravan waits out a road with armed strangers on it (same read as founding parties); null (old behaviour) when rulers are off
  const road=permit?partyRisk(g,team,u,destination):null;if(road&&road.risk>=.6)return false;
  const amount=Math.min(Math.round((permit?.cargo??32)*tradeSkill),Math.floor(t[offered]-rivalTradeReserve(g,team,offered)));
  return beginRivalVisit(g,u,destination,offered,amount,wanted);
}
/** Execute a finite exchange at the meeting place. Both communities keep their
 * own working/age reserves; unavailable or unattractive offers return intact. */
export function settleRivalBarter(g:Game,u:Unit){
  const m=u.visit,seller=m?.team===undefined?null:g.tribe(m.team),get=m?.quote?.get??m?.wanted,give=u.carryType;
  if(m?.gift){ // food for the hungry, or a present to win them over: handed over at their hall and remembered
    if(!seller?.alive||!give||u.carry<=0||g.isFoe(u.team,seller.id)||!validCarriedFood(u))return false;const at=localSettlementHall(g,u,seller.id);
    if(!at||!g.buildingWorkReached(u,at)||!g.interactionSpot(u,at))return false;
    if(give==='food')receiveCarriedFood(g,seller.id,u);else seller[give]+=u.carry;
    u.carry=0;u.carryType=null;delete u.carryFood;
    rememberGift(g,seller.id,u.team);u.workReason='The gift was handed over';return true;
  }
  if(!m||!seller||!get||!give||!validCarriedFood(u)||u.carry<=0||give===get||!seller.alive||g.isFoe(u.team,seller.id))return false;
  const hall=localSettlementHall(g,u,seller.id);
  if(!hall||!g.buildingWorkReached(u,hall)||!g.interactionSpot(u,hall))return false;
  if(!usable(g,seller.id,get)||!usable(g,seller.id,give)){observePartnerTrade(g,u,seller.id,{give,get,offered:u.carry,receivable:0,accepted:false,reason:'unusable'});return false;}
  if(m.quote){
    const q=m.quote;
    if(q.give!==give||Math.abs(q.giveAmt-u.carry)>=1e-7)return false;
    const reply=answer(g,seller.id,asDeal(u.team,seller.id,q));
    if(reply.kind!=='yes'){
      const term=reply.counter?.get[0],receivable=term?.kind==='goods'?term.amount:0;
      observePartnerTrade(g,u,seller.id,{give,get,offered:q.giveAmt,receivable,accepted:false,reason:seller[get]<q.getAmt?'requested-reserve':'low-value'});
      return false;
    }
    return exchange(g,u,seller.id,give,get,q.getAmt);
  }
  const reserve=rivalTradeReserve(g,seller.id,get),spare=Math.floor(seller[get]-reserve);
  // A village with a glut of the offered material will decline it. A shortage
  // makes the same physical offer worth more, without exposing a remote quote.
  const value=Math.max(.45,Math.min(1.35,rivalTradeReserve(g,seller.id,give)/Math.max(1,seller[give])));
  const amount=Math.min(spare,get==='food'?TRADE_FOOD_RULES.maximumUnits:Infinity,Math.floor(u.carry*worth[give]/worth[get]*value*TRADE_PRICING.rivalTerms));
  if(amount<4||seller[give]>rivalTradeReserve(g,seller.id,give)*3){const reason=seller[give]>rivalTradeReserve(g,seller.id,give)*3?'offered-glut':spare<4?'requested-reserve':'low-value';observePartnerTrade(g,u,seller.id,{give,get,offered:u.carry,receivable:0,accepted:false,reason});return false;}
  return exchange(g,u,seller.id,give,get,amount);
}
function exchange(g:Game,u:Unit,team:number,give:ResKind,get:ResKind,amount:number){
  const seller=g.tribe(team);
  const lot=planTradeResource(g,seller.id,get,amount);if(!lot)return false;
  observePartnerTrade(g,u,seller.id,{give,get,offered:u.carry,receivable:amount,accepted:true,reason:'accepted'});
  if(!commitTradeResource(g,seller.id,get,amount,lot))return false;
  if(give==='food')receiveCarriedFood(g,seller.id,u);else seller[give]+=u.carry;
  setTradeResource(u,get,amount,lot);
  u.workReason='Bringing bartered '+get+' home';return true;
}
