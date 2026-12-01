import {resolveGate} from './extensions';
import {journeyPermit,partyRisk} from './rulersRuntime';
import {knownSettlementSite,localSettlementHall,beginSettlementJourney} from './barter';
import{observePartnerTrade,tradeIntelAdvice}from'./tradeIntel';
import{hasTaskCommitment}from'./workCommitments';
import {TRADE_PRICING} from "./tradePricing";
import {equipCaravan} from "./caravans";
import {isRivalTeam} from "./factions";
import {rivalMultipliers} from './rivalCompetence';
import type {Game} from './sim';
import type {ResKind,Unit} from './types';
import {foodDemand,isDependent,reserveSeconds} from './settlement';
import {rivalKnows,rivalMaterialReserve} from './rivalDevelopment';
import {receiveFood} from './pantry';

const goods:ResKind[]=['wood','stone','copper','iron','food'];
const worth=TRADE_PRICING.worth;
const usable=(g:Game,team:number,k:ResKind)=>{if(k!=='copper'&&k!=='iron')return true;const m=resolveGate(g,team,`mine:${k}`);return m===undefined?g.tribe(team).age>=(k==='copper'?1:2):m===null;}; // RP1: the mining method when the rival has a record
export function rivalTradeReserve(g:Game,team:number,k:ResKind){
  if(k==='food')return foodDemand(g,team)*900;
  return rivalMaterialReserve(g,team,k);
}
export const RIVAL_REFUSAL_MEMORY=900;
/** News travels with the returning trader, never straight from a remote market. */
export function reportRivalRefusal(g:Game,u:Unit){
 const m=u.visit;
 if(m?.phase!=='return'||m.team===undefined||!m.wanted||!u.carryType||u.carry<=0||u.carryType===m.wanted)return;
 const home=g.state.buildings.find(b=>b.team===u.team&&b.type==='townhall'&&g.finished(b)&&g.buildingWorkReached(u,b));
 if(!home)return;
 const reports=(g.state.rivalTradeRefusals||[]).filter(r=>g.state.time-r.time<RIVAL_REFUSAL_MEMORY&&
  !(r.team===u.team&&r.partner===m.team&&r.wanted===m.wanted&&r.offered===u.carryType));
 reports.push({team:u.team,partner:m.team,wanted:m.wanted,offered:u.carryType,time:u.tradeIntelCargo?.find(r=>r.observer===u.team&&r.partner===m.team)?.observedAt??g.state.time});
 g.state.rivalTradeRefusals=reports.slice(-128);
}
const reviews=new WeakMap<Game,Map<number,number>>();
/** A resident takes an offer to a known community. Its stocks are inspected
 * only on arrival; no purchase or payment occurs across the map. */
export function dispatchRivalBarter(g:Game,team:number){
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
  workers.sort((a,b)=>Number(a.order!=='idle')-Number(b.order!=='idle'));
  const halls=g.state.tribes.filter(t=>isRivalTeam(t.id)&&t.id!==team&&t.alive&&!g.isFoe(team,t.id)).map(t=>knownSettlementSite(g,t.id,team)).filter((h):h is NonNullable<typeof h>=>!!h);
  const choices=wants.flatMap((wanted,needIndex)=>offers.filter(offered=>offered!==wanted).flatMap((offered,offerIndex)=>halls.map(destination=>({wanted,offered,destination,advice:tradeIntelAdvice(g,team,destination.team,offered,wanted),needIndex,offerIndex}))))
    .filter(c=>c.advice.status!=='discouraged'&&!g.state.rivalTradeRefusals?.some(r=>r.team===team&&r.partner===c.destination.team&&r.wanted===c.wanted&&r.offered===c.offered&&g.state.time-r.time<RIVAL_REFUSAL_MEMORY))
    .sort((a,b)=>a.needIndex*80+a.offerIndex*4-a.advice.score-(b.needIndex*80+b.offerIndex*4-b.advice.score));
  let chosen:typeof choices[number]|undefined,u:Unit|undefined;
  search:for(const choice of choices)for(const candidate of workers)if(g.interactionSpot(candidate,choice.destination)){chosen=choice;u=candidate;break search;}
  if(!u||!chosen)return false;const{wanted,offered,destination}=chosen;
  // rulers: a caravan waits out a road with armed strangers on it (same read as founding parties); null (old behaviour) when rulers are off
  const road=permit?partyRisk(g,team,u,destination):null;if(road&&road.risk>=.6)return false;
  const amount=Math.min(Math.round((permit?.cargo??32)*tradeSkill),Math.floor(t[offered]-rivalTradeReserve(g,team,offered)));
  equipCaravan(g,u);
  g.spend(team,{[offered]:amount});u.carry=amount;u.carryType=offered;u.carryFood=offered==='food'?'provisions':undefined;
  u.visit={phase:'outbound',wait:0,team:destination.team,wanted};u.order='move';u.node=null;u.target=null;u.job=null;u.jobLock=false;u.stuckT=0;
  beginSettlementJourney(g,u,destination);u.tx=destination.x;u.tz=destination.z;u.workReason='Taking surplus to a known village to seek '+wanted;
  return true;
}
/** Execute a finite exchange at the meeting place. Both communities keep their
 * own working/age reserves; unavailable or unattractive offers return intact. */
export function settleRivalBarter(g:Game,u:Unit){
  const m=u.visit,seller=m?.team===undefined?null:g.tribe(m.team),get=m?.wanted,give=u.carryType;
  if(!m||!seller||!get||!give||u.carry<=0||give===get||!seller.alive||g.isFoe(u.team,seller.id))return false;
  const hall=localSettlementHall(g,u,seller.id);
  if(!hall||!g.buildingWorkReached(u,hall)||!g.interactionSpot(u,hall))return false;
  if(!usable(g,seller.id,get)||!usable(g,seller.id,give)){observePartnerTrade(g,u,seller.id,{give,get,offered:u.carry,receivable:0,accepted:false,reason:'unusable'});return false;}
  const reserve=rivalTradeReserve(g,seller.id,get),spare=Math.floor(seller[get]-reserve);
  // A village with a glut of the offered material will decline it. A shortage
  // makes the same physical offer worth more, without exposing a remote quote.
  const value=Math.max(.45,Math.min(1.35,rivalTradeReserve(g,seller.id,give)/Math.max(1,seller[give])));
  const amount=Math.min(spare,Math.floor(u.carry*worth[give]/worth[get]*value*TRADE_PRICING.rivalTerms));
  if(amount<4||seller[give]>rivalTradeReserve(g,seller.id,give)*3){const reason=seller[give]>rivalTradeReserve(g,seller.id,give)*3?'offered-glut':spare<4?'requested-reserve':'low-value';observePartnerTrade(g,u,seller.id,{give,get,offered:u.carry,receivable:0,accepted:false,reason});return false;}
  observePartnerTrade(g,u,seller.id,{give,get,offered:u.carry,receivable:amount,accepted:true,reason:'accepted'});
  g.spend(seller.id,{[get]:amount});
  if(give==='food')receiveFood(g,seller.id,u.carry,u.carryFood);else seller[give]+=u.carry;
  u.carry=amount;u.carryType=get;u.carryFood=get==='food'?'provisions':undefined;
  u.workReason='Bringing bartered '+get+' home';return true;
}
