import type {PlayerTradeModel} from '../game/playerTrade';
export type Good=PlayerTradeModel['goods'][number];
export type Kind=Good['kind'];
export type Draft={give:Kind;get:Kind;amount:number};
export const limit=(g:Good)=>Math.max(0,Math.floor(Math.min(36,g.maxOffer,g.held-(g.promised??0))));
export function choices(give:Good,get:Good){
 const rate=(give.offerWorth??0)/(get.askWorth||1);
 const min=Math.max(give.lot??1,rate>0?Math.ceil(((get.lot??1)-1e-9)/rate):1);
 const max=limit(give);
 const receive=(amount:number)=>Math.min(get.maxOffer,Math.floor(amount*rate+1e-9));
 // The simulation accepts an amount to give, then prices the return. The
 // right-hand controls move between attainable lots at their lowest cost.
 const lots:{amount:number;take:number}[]=[];
 for(let amount=min;amount<=max&&rate>0;amount++){
  const take=receive(amount);
  if(take>0&&take!==lots.at(-1)?.take)lots.push({amount,take});
 }
 return {min,max,receive,lots};
}
export function tradeGoods(goods:Good[],ours:boolean){
 const score=(g:Good)=>ours?(limit(g)>=(g.lot??1)?g.report==='short'?0:1:2)
 :g.report==='plenty'?0:g.seen?1:2;
 return goods.filter(g=>g.kind!=='coins').sort((a,b)=>score(a)-score(b));
}
export function firstDraft(goods:Good[]):Draft|null{
 const ours=tradeGoods(goods,true),theirs=tradeGoods(goods,false);
 let firstPriced:Draft|null=null;
 for(const give of ours)for(const get of theirs){
  if(give===get)continue;
  const {min,lots}=choices(give,get);
  if(!firstPriced&&give.offerWorth&&get.askWorth)firstPriced={give:give.kind,get:get.kind,amount:min};
  const lot=lots[0];
  if(lot)return {give:give.kind,get:get.kind,amount:lot.amount};
 }
 // If all priced lots exceed stock, explain the missing payment for a real quote.
 if(firstPriced)return firstPriced;
 return ours.length>1?{give:ours[0].kind,get:ours[1].kind,amount:ours[0].lot??1}:null;
}
