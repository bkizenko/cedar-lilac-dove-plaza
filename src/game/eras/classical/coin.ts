/** COIN AND PAY. A coin is worth its silver only as long as nobody weighs it. Struck half with copper it pays twice as many soldiers, once: traders who have handled
 *  enough of it, and then the ruler's own people, mark it down. Wages leave the store and lie in people's hands; a market brings them back; without one the store
 *  runs dry while prices climb. Soldiers on wages stay with the colours at sowing and harvest without a grudge; owed for long, they fight badly and go home. */
import type {Game} from '../../sim';
import type {Unit} from '../../types';
import {registerProductionPracticeHook} from '../../extensions';
import {disbandSoldiers} from '../../soldierLife';
import {commitFoodWithdrawal,planFoodWithdrawal} from '../../tradeFood';
import {reserveSeconds} from '../../settlement';
import {blendCoin,coinOf,ownedWages,waysOf} from '../shared/state';
import {has,isSoldier,onItsOwn,people,registerEraPart,tell} from '../shared/core';
export const COIN={/** coins a year for a man on foot; a rider keeps a horse out of it */wage:12,rider:3,/** a coin buys this much food at true worth */food:.75,/** coins a head that a town can use before they chase the same bread */ease:5,
 /** share of the coins in people's hands that comes back in a year: over the counter of a market, or by dues to the hall alone */market:.7,hall:.15,/** years until the town itself knows what a coin is */learn:1,
 thin:.5,/** store of food, in seconds, below which no grain goes out as wages */grain:900,minSoldiers:3} as const;
export const wageOf=(u:Pick<Unit,'type'>)=>COIN.wage*(['cavalry','horseArcher','knight'].includes(u.type)?COIN.rider:1);
export const soldiersOf=(g:Game,team:number)=>people(g,team).filter(isSoldier);
/** What a loaf costs in this people's own coin, against the day the first coin was struck. */
export function priceLevel(g:Game,team:number,heads=g.popNow(team)):number{const c=waysOf(g,team)?.coin;return c?Math.max(1,c.hands/(COIN.ease*Math.max(1,heads)))/Math.max(.05,c.home):1;}
const FINE:Record<string,number>={strikeThin:COIN.thin,strikeSilver:1,strikeCopper:1};
registerProductionPracticeHook('eras:coin',(g,ev)=>{
 const n=ev.outputs.coins??0;if(n>0&&ev.recipe in FINE)blendCoin(g,ev.team,n,FINE[ev.recipe]);
 // good silver melted in with the old coin: each gains
 if(ev.recipe==='mendCoin'){const c=coinOf(g,ev.team);c.fine=Math.min(1,c.fine+28/Math.max(28,(g.tribe(ev.team).items?.coins??0)+c.hands));}
});
/** Is the ruler short enough of silver to be tempted? The player's own word at the mint comes first. */
export function wantsThin(g:Game,team:number):boolean{const c=waysOf(g,team)?.coin;return c?.mint?c.mint==='thin':!!c?.pay&&c.owed>4&&(g.tribe(team).items?.silver??0)<4&&(g.tribe(team).copper||0)>=2;}
export const wantsMending=(g:Game,team:number)=>{const c=waysOf(g,team)?.coin;return !!c&&!wantsThin(g,team)&&c.fine<.9&&c.owed<1;};
export function payArmy(g:Game,team:number,years:number){
 const had=waysOf(g,team)?.coin,t=g.tribe(team),items=t.items??={};if(!had&&!(items.coins??0))return;
 const list=soldiersOf(g,team),c=coinOf(g,team),heads=Math.max(1,g.popNow(team));
 const year=list.reduce((n,u)=>n+wageOf(u),0)*priceLevel(g,team,heads);ownedWages.set(c,year/4);
 if(onItsOwn(g,team)&&!c.payChosen){ // wages begin when a mint stands and half a year of them lies in store; a people that cannot pay goes back to duty
  if(!c.pay&&t.age>=3&&has(g,team,'mint')&&list.length>=COIN.minSoldiers&&(items.coins??0)>=year/2)c.pay=true;
  else if(c.pay&&(list.length<1||c.owed>year)&&!(items.coins??0)){c.pay=false;c.owed=0;}}
 const back=c.hands*Math.min(1,(has(g,team,'market')?COIN.market:has(g,team,'townhall')?COIN.hall:0)*years);c.hands-=back;items.coins=(items.coins??0)+back;
 c.home+=(c.fine-c.home)*Math.min(1,years/COIN.learn);
 if(!c.pay){c.owed=0;return;}
 c.owed+=year*years;
 // the ruler's flour from the mill first, then coin, then bread out of a full store
 const meal=Math.min(c.flour,c.owed*COIN.food);c.flour-=meal;c.owed-=meal/COIN.food;
 const coin=Math.min(items.coins??0,c.owed);items.coins=(items.coins??0)-coin;c.hands+=coin;c.owed-=coin;
 if(c.owed>year/8&&reserveSeconds(g,team)>COIN.grain){const n=Math.floor(Math.min(c.owed*COIN.food,t.food*.02)),lots=n>0?planFoodWithdrawal(g,team,n):null;if(lots&&commitFoodWithdrawal(g,team,lots))c.owed=Math.max(0,c.owed-n/COIN.food);}
 // half a year unpaid: they take their pay in going home, one after another, though never from a fight
 if(c.owed>year/2&&!g.state.raidCampaign?.active){const u=list.find(u=>['idle','hold'].includes(u.order)&&!u.target&&!u.standingGuard&&!u.stationOnArrival&&!u.escortId);
  if(u&&disbandSoldiers(g,[u])){c.owed=Math.max(0,c.owed-wageOf(u)/2);tell(g,team,`${u.name||'A soldier'} has seen no pay and goes home`,u);}}
}
const pct=(x:number)=>Math.round(x*100)+'%';
registerEraPart({id:'coin',review:payArmy,
 mood:(g,team)=>{
  const c=waysOf(g,team)?.coin,n=g.state.units.reduce((k,u)=>k+(u.team===team&&isSoldier(u)?1:0),0),share=n/Math.max(1,g.popNow(team));
  if(c){const p=priceLevel(g,team);if(p>1.5)return{calm:-Math.min(9,Math.round((p-1)*4)),why:'Bread costs too many coins'};}
  return !c?.pay&&g.tribe(team).age>=3&&n>=4&&share>.15?{calm:-Math.min(6,Math.round((share-.15)*40)),why:'Farmers are kept under arms unpaid'}:null;
 },
 card:(g,b)=>{const team=b.team,c=waysOf(g,team)?.coin,coins=Math.floor(g.tribe(team).items?.coins??0);
  if(b.type==='mint'||b.type==='market'&&c)return{title:'Coin',lines:[c&&c.fine<.97?`Your coin is ${pct(c.fine)} good metal. Traders take it for ${pct(c.abroad)}.`:'Your coin is good metal.',`${coins} in store, ${Math.floor(c?.hands??0)} in people's hands.`,...(c&&priceLevel(g,team)>1.15?[`Prices are ${priceLevel(g,team).toFixed(1)} times what they were.`]:[])],
   ...(b.type==='mint'?{choices:[{id:'coin:good',label:'Good coin',on:c?.mint==='good'},{id:'coin:thin',label:'Thin coin',on:c?.mint==='thin'}]}:{})};
  if(b.type!=='barracks')return null;const list=soldiersOf(g,team),cost=Math.round(list.reduce((n,u)=>n+wageOf(u),0)*priceLevel(g,team));
  return{title:'Soldiers serve',lines:[c?.pay?`Wages: ${cost} coins a year for ${list.length}. ${c.owed>=1?`You owe ${Math.round(c.owed)}.`:'All are paid.'}`:`As a duty. Wages would cost ${cost} coins a year; you have ${coins}.`],
   choices:[{id:'coin:duty',label:'As a duty',on:!c?.pay},{id:'coin:pay',label:'For pay',on:!!c?.pay,issue:!c?.pay&&coins<1?'You have no coins to pay with':null}]};},
 choose:(g,team,_b,k)=>{const c=coinOf(g,team);
  if(k==='good'||k==='thin'){c.mint=k;return k==='thin'?'The mint mixes copper into the silver. It goes twice as far, until people notice.':'The mint strikes good coin.';}
  if(k!=='pay'&&k!=='duty')return null;c.pay=k==='pay';c.payChosen=true;if(!c.pay)c.owed=0;return c.pay?'Your soldiers now serve for wages.':'Your soldiers serve as a duty. They will miss their fields.';}});
