import type {Game} from '../sim';
import type {ResKind,TradeDeal} from '../types';
import {hash32} from '../rulerCore';
import {measure} from '../mind/runtime';
import {strategyOf} from '../strategy/state';
import {BRAIN,heartOf,look,mindsetOf} from '../strategy/brain';
import {cloneSketch,forecastOf,liking,outcome,PLAIN_CRAFT,type Outcome} from '../strategy/imagine';
import {foodDemand} from '../settlement';
import {promisedStock,tradeStock} from '../tradeNeeds';
import {SOCIETY_RELATION_RULES as REL} from '../societyRelations';
import {asDeal,terms,type Deal,treatyIssue,halfYears} from './rules';

const reasons:Record<keyof Outcome,[string,string]>={
 people:['Our people would have less room to grow.','Our people could grow.'],
 free:['We could lose our independence.','We have a better chance of remaining free.'],
 safe:['We would be more exposed to attack.','We would be safer from attack.'],
 plenty:['Our stores would be poorer.','Our stores would last us better.'],
 might:['We would be weaker beside our neighbours.','We would be stronger beside our neighbours.'],
 renown:['We would lose standing.','We would gain standing.'],
 honour:['Our word would be worth less.','Our word would be worth more.'],
 rule:['Our people would be less likely to stand by us.','Our people would be more likely to stand by us.'],
 win:['It takes us further from our aim.','It brings us closer to our aim.']
};
type Weight={withDeal:number;withoutDeal:number;reason:string};
type Decision={kind:'yes'|'no'|'counter';reason:string;counter?:Deal};
const refused=(reason:string):Weight=>({withDeal:0,withoutDeal:0,reason});
const available=(g:Game,team:number,k:ResKind)=>tradeStock(g,team,k)-promisedStock(g,team,k);
function outlook(g:Game,team:number,d:Deal){
 const q=terms(d);
 if(typeof q==='string')return q;
 if(team!==d.from&&team!==d.to)return 'Only the two sides can answer.';
 const giving=team===d.from,other=giving?d.to:d.from;
 if('kind' in q){
  const reason=treatyIssue(g,d.from,d.to,q);
  if(reason)return reason;
 }else if(!g.tribe(team)?.alive||!g.tribe(other)?.alive||g.isFoe(team,other))return 'We cannot trade in this situation.';
 // Planning can initialise irrigation and refresh site memories. Give those
 // operations a private view, even when an old save has neither record.
 const view:Game=Object.create(g);
 view.state={...g.state,observedSettlements:g.state.observedSettlements?.map(m=>({...m}))};
 const plan=strategyOf(view.state,team),f=measure(view,team),scene=look(view,team,f,plan,'kind' in q?other:undefined);
 if(!scene||!f.pop)return 'We have no one to make the journey.';
 const metal=scene.metal;
 if(!('kind' in q)&&[q.give,q.get].some(k=>(k==='iron'||k==='copper')&&k!==metal))return 'That metal is outside our present plans.';
 const heart=heartOf(view,team),mind=mindsetOf(view,team),seed=hash32('deal',g.state.seed,team,other,Math.floor(g.state.time));
 const steps=(plan?.steps.slice(plan.at,plan.at+mind.ahead)??[]).flatMap(s=>{
  const to=s.to===undefined?-1:scene.ids.indexOf(s.to);
  return s.to!==undefined&&to<=0?[]:[{v:s.v,to}];
 });
 // Average the situation on delivery and at the
 // end of the plan so a later crop cannot erase a lean season entirely.
 const forecast=(w:typeof scene.w)=>{
  const later=forecastOf(w,0,steps,plan?.craft??PLAIN_CRAFT,mind,seed,24,heart.star).mean;
  const now=outcome(w,0,heart.star);
  for(const k of Object.keys(now) as (keyof Outcome)[])later[k]=(now[k]+later[k])/2;
  return later;
 };
 const before=forecast(scene.w),withoutDeal=liking(before,heart),partner=scene.ids.indexOf(other);
 const compare=(w:typeof scene.w):Weight=>{
  const after=forecast(w),withDeal=liking(after,heart);
  let reason='We see no gain in this exchange.',best=0;
  for(const key of Object.keys(reasons) as (keyof Outcome)[]){
   const gain=(after[key]-before[key])*heart[key]*(withDeal>withoutDeal?1:-1);
   if(gain>best){best=gain;reason=reasons[key][withDeal>withoutDeal?1:0];}
  }
  return {withDeal,withoutDeal,reason};
 };
 if('kind' in q){
  if(partner<1)return 'We need to meet their people.';
  const w=cloneSketch(scene.w);
  w.truce={partner,until:halfYears(q)};
  for(const [a,b] of [[0,partner],[partner,0]]){
   w.p[a].trust[b]=Math.max(w.p[a].trust[b],REL.peaceTrustFloor);
   w.p[a].grudge[b]=Math.max(0,w.p[a].grudge[b]-REL.peaceGrievanceRecovery);
  }
  return compare(w);
 }
 const foodUnit=f.pop/(Math.max(.055,foodDemand(view,team))*f.yearSeconds/2);
 const score=(trade:TradeDeal):Weight=>{
  const pay=giving?trade.give:trade.get,n=giving?trade.giveAmt:trade.getAmt;
  if(available(g,team,pay)<n)return {reason:'We cannot spare that much '+pay+'.',withDeal:withoutDeal,withoutDeal};
  const w=cloneSketch(scene.w);
  function move(good:ResKind,amount:number){
   const key=good==='food'?'food':good===metal?'metal':'wares';
   const change=key==='food'?amount*foodUnit:amount/(key==='metal'?BRAIN.metalUnit:BRAIN.wareUnit);
   const own=w.p[0],far=w.p[partner];
   own[key]=Math.max(0,own[key]+change);
   if(far)far[key]=Math.max(0,far[key]-(key==='food'?amount/6:change));
  }
  move(trade.give,giving?-trade.giveAmt:trade.giveAmt);
  move(trade.get,giving?trade.getAmt:-trade.getAmt);
  return compare(w);
 };
 return {score,q,giving};
}
export function weigh(g:Game,team:number,d:Deal):Weight{
 const ctx=outlook(g,team,d);
 return typeof ctx==='string'?refused(ctx):'withDeal' in ctx?ctx:ctx.score(ctx.q);
}
export function answer(g:Game,team:number,d:Deal):Decision{
 const ctx=outlook(g,team,d);
 if(typeof ctx==='string')return {kind:'no',reason:ctx};
 if('withDeal' in ctx){
  if(ctx.withDeal>ctx.withoutDeal)return {kind:'yes',reason:ctx.reason};
  if([...d.give,...d.get].some(t=>t.kind==='peace')){
   const counter:Deal={from:d.from,to:d.to,give:[{kind:'truce'}],get:[]};
   const short=weigh(g,team,counter);
   if(short.withDeal>short.withoutDeal)return {kind:'counter',counter,reason:ctx.reason};
  }
  return {kind:'no',reason:ctx.reason};
 }
 const {q,giving,score}=ctx,first=score(q);
 if(first.withDeal>first.withoutDeal)return {kind:'yes',reason:first.reason};
 // Nearest concessions first. Never promise more than the other side sent.
 const key=giving?'giveAmt':'getAmt';
 for(let amount=q[key]-1;amount>=Math.max(4,q[key]-8);amount--){
  const candidate={...q,[key]:amount},next=score(candidate);
  if(next.withDeal>next.withoutDeal)return {kind:'counter',counter:asDeal(d.from,d.to,candidate),reason:first.reason};
 }
 return {kind:'no',reason:first.reason};
}
