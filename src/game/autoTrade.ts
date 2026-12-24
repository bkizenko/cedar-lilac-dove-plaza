/** On Auto the village trades as every other people does: the same reckoning (commerce/worth.ts), the same carriers and roads. It answers the offers that come to its door,
 *  taking those that save it work, and looks round its neighbours in its own turn for the bargain that saves the most. The other side is free to refuse. */
import type {Game} from './sim';
import {TRADE_NEEDS_RULES,answerTradeOffer,reviewTradeOf,tradeAnswerBlocker,tradeReviewSeconds} from './tradeNeeds';
import {keeps,leavesUs} from './commerce/worth';
import {tradeStock} from './tradeNeeds';
export const AUTO_TRADE={/** seconds between looks at the door */every:10} as const;
const due=new WeakMap<object,{door:number;round:number}>();
export function tickAutoTrade(g:Game):boolean{
 if(g.state.autoWorkEnabled===false||g.state.ended||!g.tribe(0)?.alive)return false;const now=g.state.time;let d=due.get(g.state);
 if(!d)due.set(g.state,d={door:0,round:Math.max(now,TRADE_NEEDS_RULES.firstReviewSeconds)+20});if(d.door>now)return false;d.door=now+AUTO_TRADE.every;let did=false;
 for(const o of g.state.tradeNeeds?.offers??[]){if(o.to!==0||o.phase!=='proposed'||now<o.answerAt)continue;
  const spare=tradeStock(g,0,o.get.kind)-keeps(g,0,o.get.kind)>=o.get.amount,blocked=tradeAnswerBlocker(g,o);
  if(spare&&!blocked&&leavesUs(g,0,o.give,o.get)>0){answerTradeOffer(g,o.id,true);did=true;}
  // a good offer whose carriers are busy may wait a little; one that does us no good is refused at once
  else if(!spare||!blocked||now>o.answerAt+TRADE_NEEDS_RULES.playerAnswerSeconds*.6)answerTradeOffer(g,o.id,false);}
 if(d.round<=now){d.round=now+tradeReviewSeconds(g,0);did=reviewTradeOf(g,0)||did;}
 return did;
}
