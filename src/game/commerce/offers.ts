/** The best deals open to a people right now, both ways: what we could carry to them and what they would bring to us. For the quick-deals screen; the same reckoning
 *  that every ruler uses, so an offer shown here is one the other side will take. Reads only. */
import type {Game} from '../sim';
import {FOOD_NAMES} from '../pantry';
import {answerTradeOffer,partnersOf,proposeBargain,tradeAnswerBlocker,type GoodKind} from '../tradeNeeds';
import {bargains,forgetSheet,type Bargain,type Side} from './worth';
import {knownSettlementSite} from '../barter';
export type BestOffer={key:string;partner:number;partnerName:string;/** who walks */carrier:'us'|'them';/** from our side */give:Side;get:Side;/** worked food by name, where the good is food */giveName?:string;getName?:string;
 /** people of ours who carry; 0 when they come to us */carriers:number;/** until the goods are home */seconds:number;/** work saved for us, seconds of one person */gain:number;/** 0 strangers .. 1 old customers */bond:number;/** an agreed route */standing:boolean;/** the bargain as reckoned */bargain:Bargain};
const seen=new WeakMap<object,Map<number,{at:number;list:BestOffer[]}>>();
const keyOf=(b:Bargain)=>[b.from,b.to,b.give.kind,b.give.dish??'',b.get.kind,b.get.dish??''].join(':');
const view=(g:Game,team:number,b:Bargain):BestOffer=>{const us=b.from===team,partner=us?b.to:b.from,give=us?b.give:b.get,get=us?b.get:b.give;
 return{key:keyOf(b),partner,partnerName:g.tribe(partner)?.name??'',carrier:us?'us':'them',give,get,...(give.dish?{giveName:FOOD_NAMES[give.dish]}:{}),...(get.dish?{getName:FOOD_NAMES[get.dish]}:{}),carriers:us?b.carriers:0,seconds:b.seconds,gain:us?b.gainFrom:b.gainTo,bond:b.bond,standing:!!b.standing,bargain:b};};
/** At most `each` per people, best first. Cheap: reckoned again only every few seconds of game time. */
export function bestOffers(g:Game,team=0,each=3):BestOffer[]{
 let m=seen.get(g.state);if(!m)seen.set(g.state,m=new Map());const old=m.get(team);if(old&&g.state.time>=old.at&&g.state.time-old.at<6)return old.list;
 const list:BestOffer[]=[];
 for(const p of partnersOf(g,team)){const busy=(from:number,to:number)=>(g.state.tradeNeeds?.offers??[]).some(o=>o.from===from&&o.to===to&&['proposed','loading','outbound','returning','aborting'].includes(o.phase));
  const both=[...(busy(team,p.id)?[]:bargains(g,team,p.id,{},each)),...(busy(p.id,team)||!knownSettlementSite(g,team,p.id)?[]:bargains(g,p.id,team,{},each))].map(b=>view(g,team,b)).sort((a,b)=>b.gain-a.gain),kinds=new Set<string>();
  for(const o of both){const k=o.give.kind+'>'+o.get.kind;if(kinds.has(k))continue;kinds.add(k);list.push(o);if(kinds.size>=each)break;}}
 list.sort((a,b)=>b.gain-a.gain);m.set(team,{at:g.state.time,list});return list;
}
const WHY:Record<string,string>={'no-carriers':'Nobody is free to carry it.','home-short':'Too few would be left at home.','too-heavy':'Not enough people to carry it.','already-trading':'A trade with them is on its way.','no-surplus':'The goods are no longer there.','partner-short':'They no longer have it.','no-boat':'No boat is free.','no-land-route':'There is no way there.',foe:'You are at war.'};
/** Take one of the offers above. What was shown is what is exchanged, or nothing. */
export function takeOffer(g:Game,team:number,key:string):{ok:boolean;reason:string;id?:number}{
 const [from,to,give,,get]=key.split(':'),a=Number(from),b=Number(to);if(!Number.isInteger(a)||!Number.isInteger(b)||a!==team&&b!==team||!g.tribe(a)||!g.tribe(b))return{ok:false,reason:'That offer is gone.'};
 const shown=seen.get(g.state)?.get(team)?.list.find(o=>o.key===key)?.bargain;forgetSheet(g,a);forgetSheet(g,b);
 const deal=shown??bargains(g,a,b,{give:give as GoodKind,get:get as GoodKind},8).find(x=>keyOf(x)===key);if(!deal)return{ok:false,reason:'That offer is gone.'};
 const r=proposeBargain(g,deal);seen.get(g.state)?.delete(team);if(!r.ok)return{ok:false,reason:WHY[r.reason]??'That offer is gone.'};
 r.offer.answerAt=g.state.time; // it was agreed at the table
 const stop=tradeAnswerBlocker(g,r.offer);answerTradeOffer(g,r.offer.id,!stop,true);
 return !stop&&r.offer.phase==='loading'?{ok:true,reason:a===team?'Your carriers are loading.':'Their carriers are on the way.',id:r.offer.id}:{ok:false,reason:WHY[stop||r.offer.reason]??'That offer is gone.'};
}
