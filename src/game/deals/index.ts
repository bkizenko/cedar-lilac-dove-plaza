import type {Game} from '../sim';
import type {ResKind} from '../types';
import {partyRisk,journeyPermit} from '../rulersRuntime';
import {availableToPlanner} from '../workCommitments';
import {rememberedSettlementSite} from '../barter';
import {beginRivalVisit,rankRivalVisitWorkers,rivalVisitCache,visitGoodUsable} from '../rivalTrade';
import {isDependent} from '../settlement';
import {tradeStock,promisedStock,tradeSurplus,tradeNeed} from '../tradeNeeds';
import {sendTreaty} from './treaties';
export {answerEnvoy} from './treaties';
import {terms,treatyIssue,asDeal,returnedCounter,type Deal} from './rules';
import {weigh} from './planner';
import {partnerTradeIntel} from '../tradeIntel';
import {visitorOfferOnCooldown} from '../visitorRefusals';
import {strategyOf} from '../strategy/state';
export {answer,weigh} from './planner';
export {facts,returnedCounter,type Term,type Deal} from './rules';

function prepare(g:Game,d:Deal){
 const q=terms(d);
 if(typeof q==='string')return q;
 const {from,to}=d;
 if(!g.tribe(from)?.alive||!g.tribe(to)?.alive)return 'Choose two living peoples.';
 const site=rememberedSettlementSite(g,to,from);
 if(!site)return 'We need directions to their hall.';
 if('kind' in q){
  const reason=treatyIssue(g,from,to,q);
  if(reason)return reason;
  if(g.state.units.some(u=>u.hp>0&&u.envoy?.kind==='peace'&&
   (u.team===from&&u.envoy.team===to||u.team===to&&u.envoy.team===from)))return 'An envoy is already on the road.';
  return {q,site};
 }
 if(g.isFoe(from,to))return 'We cannot send a trader during a war.';
 if(!visitGoodUsable(g,from,q.give)||!visitGoodUsable(g,from,q.get))return 'We cannot trade that metal yet.';
 if(tradeStock(g,from,q.give)-promisedStock(g,from,q.give)<q.giveAmt)return 'We cannot spare that much '+q.give+'.';
 if(g.state.units.some(u=>u.hp>0&&u.team===from&&u.visit?.quote&&(u.visit.team??0)===to))return 'Our trader is still away.';
 return {q,site};
}
export function issue(g:Game,d:Deal):string|null{
 const p=prepare(g,d);
 return typeof p==='string'?p:null;
}
export function propose(g:Game,d:Deal):{ok:boolean;reason:string;id?:number}{
 const p=prepare(g,d);
 if(typeof p==='string')return {ok:false,reason:p};
 const {site,q}=p;
 const free=g.state.units.filter(u=>u.team===d.from&&u.hp>0&&u.type==='worker'&&!u.prisoner&&!u.militia&&u.enslavedFrom===undefined&&
  !u.boat&&!u.societyMissionId&&!u.coastalVoyageId&&!u.coastalCommissionId&&!u.waterWork&&!u.tradeNeedsId&&!isDependent(g,u)&&availableToPlanner(u));
 if('kind' in q)return sendTreaty(g,d.from,site,q,free);
 const u=rankRivalVisitWorkers(g,d.from,free).find(a=>rivalVisitCache(g,a)&&g.interactionSpot(a,site));
 if(!u)return {ok:false,reason:'No free trader can reach both stores and their hall.'};
 if(d.from!==0&&journeyPermit(g,d.from,'trade')&&(partyRisk(g,d.from,u,site)?.risk??0)>=.6)return {ok:false,reason:'The road is too dangerous.'};
 if(!beginRivalVisit(g,u,site,q.give,q.giveAmt,undefined,q))return {ok:false,reason:'The trader could not load these goods.'};
 return {ok:true,reason:'A trader is taking the offer to their hall.',id:u.id};
}

/** A ruler may act on a returned offer or a trader's report of a shortage.
 * The game decides when to call this. Merely opening the table never sends anyone. */
export function proposeFromReport(g:Game,from:number,to:number){
 const news=partnerTradeIntel(g,from,to);
 if(news?.status!=='current'||news.report.observer!==from)return {ok:false,reason:'We need recent word from their hall.'};
 const pending=returnedCounter(g,from,to);
 const options:Deal[]=pending?[pending]:[];
 const goal=strategyOf(g.state,from)?.pursuit;
 if(goal&&goal.target!==undefined&&goal.target!==to)return {ok:false,reason:'Our next journey is elsewhere.'};
 const capacity=Math.min(32,journeyPermit(g,from,'trade')?.cargo??32);
 const spare=(k:ResKind)=>Math.floor(tradeSurplus(g,from,k)-promisedStock(g,from,k));
 for(const give of news.report.goods){
  if(give.need!=='needs'||spare(give.kind)<4)continue;
  for(const get of news.report.goods){
   if(!get.canOffer||get.kind===give.kind||goal&&goal.good!==get.kind)continue;
   const getAmt=Math.min(capacity,Math.ceil(tradeNeed(g,from,get.kind)));
   if(getAmt<4)continue;
   options.push(asDeal(from,to,{give:give.kind,giveAmt:Math.min(capacity,spare(give.kind)),get:get.kind,getAmt}));
  }
 }
 let best:Deal|undefined,gain=0;
 for(const d of options){
  const q=terms(d);
  if(typeof q==='string'||'kind' in q||Math.max(q.giveAmt,q.getAmt)>capacity||spare(q.give)<q.giveAmt||issue(g,d))continue;
  if(!news.report.quote.accepted&&news.report.quote.give===q.give&&news.report.quote.get===q.get&&d!==pending)continue;
  if(to===0&&visitorOfferOnCooldown(g,from,q.give,q.giveAmt,[{payment:q.get,price:q.getAmt}]))continue;
  const w=weigh(g,from,d),delta=w.withDeal-w.withoutDeal;
  if(delta>gain){best=d;gain=delta;}
 }
 return best?propose(g,best):{ok:false,reason:'We see no exchange worth sending.'};
}
