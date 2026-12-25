import {isRivalTeam} from '../factions';
import {validTerms} from '../campaign/terms';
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

export const TALK_SECONDS=20,WAIT_SECONDS=120;
export function validTreatyJourney(u:Unit){
 const m=u.envoy;
 if(!m||u.type!=='worker'||u.visit||u.trade||u.tributeJourney||u.carry>0||m.kind!=='peace'||(m.treaty!=='peace'&&m.treaty!=='truce')||
    m.team===u.team||(m.team!==0&&!isRivalTeam(m.team))||(u.team!==0&&!isRivalTeam(u.team))||
    !Number.isFinite(m.talk)||m.talk<0||m.talk>WAIT_SECONDS||
    Object.keys(m).some(k=>!['team','kind','treaty','phase','talk','reply','reason','terms'].includes(k))||m.terms!==undefined&&!validTerms(m.terms))return false;
 if(m.phase==='outbound')return u.settlementJourney?.owner===m.team&&m.reply===undefined&&m.reason===undefined&&m.talk<WAIT_SECONDS&&(m.team===0||m.talk<TALK_SECONDS);
 return m.phase==='return'&&!!m.reply&&['accepted','refused','counter','expired','missed'].includes(m.reply)&&
  (m.reply!=='counter'||m.treaty==='peace'&&m.team!==0)&&(m.reply==='missed'||m.talk>=TALK_SECONDS)&&(m.reply==='expired'?m.team===0&&m.talk===WAIT_SECONDS:m.talk<WAIT_SECONDS)&&
  typeof m.reason==='string'&&m.reason.length>0&&m.reason.length<=180;
}
