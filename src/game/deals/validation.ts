import type {ResKind,TradeDeal,Unit} from '../types';
const GOODS:readonly ResKind[]=['food','wood','stone','copper','iron'];
export const resource=(k:unknown):k is ResKind=>GOODS.includes(k as ResKind);
export const load=(n:number)=>Number.isSafeInteger(n)&&n>=4&&n<=32;
export function validQuote(q:TradeDeal){
 return !!q&&typeof q==='object'&&Object.keys(q).every(k=>['give','get','giveAmt','getAmt'].includes(k))&&
  resource(q.give)&&resource(q.get)&&q.give!==q.get&&load(q.giveAmt)&&load(q.getAmt);
}
export function matchesLoad(u:Unit,q:TradeDeal){
 return u.carryType===q.give&&Math.abs(u.carry-q.giveAmt)<1e-7||
  u.visit?.phase==='return'&&u.carryType===q.get&&Math.abs(u.carry-q.getAmt)<1e-7;
}
// Theft or another local exchange can leave the carrier short between ticks.
// Withdraw the order, never replace lost stock or reject the whole village.
export function releaseShortLoad(u:Unit){
 const m=u.visit;
 if(!m?.quote||m.loading||!validQuote(m.quote)||matchesLoad(u,m.quote))return false;
 delete u.visit;
 delete u.settlementJourney;
 if(!u.prisoner&&u.hp>0){u.order='return';u.recalled=true;u.workReason='The load changed. Bringing the remaining goods home.';}
 return true;
}
export function validQuotedJourney(u:Unit){
 const m=u.visit,q=m?.quote;
 if(!m||!q||!validQuote(q)||m.gift!==undefined||m.wanted!==undefined||u.team===(m.team??0))return false;
 if(m.loading)return m.loading.offered===q.give&&m.loading.amount===q.giveAmt;
 return matchesLoad(u,q);
}
