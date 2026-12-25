import {societyRelation} from '../societyRelations';
import {resource,load} from './validation';
import type {Game} from '../sim';
import type {TradeDeal} from '../types';
import type {GoodKind} from '../tradeNeeds';
import {partnerTradeIntel} from '../tradeIntel';
import {historyOf} from '../societyRuntime';
import {isRivalTeam} from '../factions';
import {bentOnWar} from '../invasionModifiers';

const pending={

 passage:'We cannot grant safe passage here yet.',
 grazing:'The herders cannot share grazing rights yet.',
 fishing:'The fishers cannot share a bank yet.',
 border:'No boundary has been marked on the land.',
 marriage:'A marriage needs two eligible people at court.',
 hostage:'There is no arrangement for a hostage at the hall yet.',
 captives:'Use the captive’s own return journey.',
 teach:'A teacher needs a method and a journey.',
 joinWar:'A war needs a named opponent and an ally.',
 stayOut:'There is no agreement to stay out of a war yet.',
 tribute:'Tribute still needs a peace settlement.'
};
export type Treaty={kind:'peace'|'truce'};
export const halfYears=(q:Treaty)=>q.kind==='peace'?2:1;
export function treatyIssue(g:Game,from:number,to:number,q:Treaty){
 if(!g.tribe(from)?.alive||!g.tribe(to)?.alive)return 'Choose two living peoples.';
 const rival=from===0?g.tribe(to):to===0?g.tribe(from):undefined;
 if(rival?.ally||rival?.tribute||rival?.peaceTerm==='puppet')return 'We already have a binding agreement.';
 if(bentOnWar(g,from,to))return 'We are bound for war with them.';
 if(bentOnWar(g,to,from))return 'They will promise nothing now.';
 if(!g.isFoe(from,to)){
  if(q.kind==='peace')return 'There is no war to end.';
  if(societyRelation(g,from,to).peaceUntil>g.state.time)return 'Our truce still holds.';
 }
 return null;
}
export type Term=Treaty|{kind:'goods';good:GoodKind;amount:number;yearly?:boolean}|{kind:keyof typeof pending};
export type Deal={from:number;to:number;give:Term[];get:Term[]};
export const people=(id:number)=>id===0||isRivalTeam(id);
export function terms(d:Deal):TradeDeal|Treaty|string{
 if(!d||!people(d.from)||!people(d.to)||d.from===d.to)return 'Choose two different peoples.';
 if(!Array.isArray(d.give)||!Array.isArray(d.get))return 'Choose what each side will bring.';
 const clauses=[...d.give,...d.get];
 const pact=clauses.find(t=>t?.kind==='peace'||t?.kind==='truce');
 if(pact&&(pact.kind==='peace'||pact.kind==='truce')){
  if(d.give.length>1||d.get.length>1||clauses.some(t=>t?.kind!==pact.kind||Object.keys(t).some(k=>k!=='kind')))
   return 'Send peace or a truce on its own.';
  return {kind:pact.kind};
 }
 for(const t of clauses){
  if(!t||typeof t!=='object')return 'Choose a term.';
  if(t.kind!=='goods')return Object.hasOwn(pending,t.kind)?pending[t.kind as keyof typeof pending]:'We cannot carry out that term.';
  if(t.yearly!==undefined&&t.yearly!==false)return 'A yearly delivery needs a standing route.';
  if(!resource(t.good))return 'This trader cannot carry that good.';
  if(!load(t.amount))return 'Choose a whole load of 4 to 32 goods.';
 }
 if(d.give.length!==1||d.get.length!==1)return 'One trader can exchange one load for one payment.';
 const a=d.give[0],b=d.get[0];
 if(a.kind!=='goods'||b.kind!=='goods'||!resource(a.good)||!resource(b.good)||a.good===b.good)return 'Choose different goods for each side.';
 return {give:a.good,giveAmt:a.amount,get:b.good,getAmt:b.amount};
}
export function asDeal(from:number,to:number,q:TradeDeal):Deal{
 return {from,to,give:[{kind:'goods',good:q.give,amount:q.giveAmt}],get:[{kind:'goods',good:q.get,amount:q.getAmt}]};
}
// A traveller can bring back different terms. A counter is never a payment.
export function returnedCounter(g:Game,viewer:number,other:number):Deal|undefined{
 const news=partnerTradeIntel(g,viewer,other);
 if(news?.status!=='current'||news.report.observer!==viewer)return;
 const q=news.report.quote;
 if(!q.accepted&&load(q.receivable)&&load(q.offered))
  return asDeal(viewer,other,{give:q.give,giveAmt:q.offered,get:q.get,getAmt:q.receivable});
}
export function facts(g:Game,viewer:number,other:number){
 const unknown={wants:'Unknown',fears:'Unknown',remembers:[] as string[]};
 if(viewer===other||!people(viewer)||!people(other))return unknown;
 const news=partnerTradeIntel(g,viewer,other);
 const want=news?.status==='current'&&news.report.goods.find(x=>x.need==='needs');
 const shared=historyOf(g,viewer).filter(x=>x.with===other&&['peace','war','marriage','pact','raid'].includes(x.kind)).reverse();
 const memories:string[]=[];
 if(news&&news.status!=='expired'){
  const q=news.report.quote;
  if(q.accepted)memories.push('We traded '+q.offered+' '+q.give+' for '+q.receivable+' '+q.get+'.');
  else if(returnedCounter(g,viewer,other))memories.push('They offered '+q.receivable+' '+q.get+' for '+q.offered+' '+q.give+'.');
  else if(!q.receivable)memories.push('They turned down our trade.');
 }
 for(const h of shared)if(!memories.includes(h.text))memories.push(h.text);
 const conflict=shared.find(x=>x.kind==='raid'||x.kind==='war'||x.kind==='peace');
 return {wants:want?(want.kind==='wood'?'Timber':want.kind):unknown.wants,
  fears:conflict?.kind==='raid'?'Another raid may worry them.':unknown.fears,remembers:memories.slice(0,2)};
}
