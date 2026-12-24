/** Armies that cost more than harvests, and who lends for them. Gunmen are paid twice a year, in coin, else in food, else they help themselves.
 *  Coin is borrowed from a real people that has it, and is paid back with more. Who cannot pay is not lent to again. Every people by the same rules. */
import type {Game} from '../../sim';
import {registerProductionPracticeHook,registerRecipeIssue,registerTickHook} from '../../extensions';
import {yearSecondsOf} from '../../calendarPacing';
import {societyRelation,nudgeSocietyRelation} from '../../societyRelations';
import {planFoodWithdrawal,commitFoodWithdrawal} from '../../tradeFood';
import {coinPurse} from '../../tradeNeeds';
import {lifeEvent} from '../../communities';
import {registerPeace} from '../hooks';
import {modernState,MODERN_CAPS} from '../modern';
import {setTerm,termOn} from '../state';
import {dearness} from './silver';
export const DEBT={loan:40,each:12,times:4,late:1.2,misses:3,grudge:.05,ruin:.22,/** years nobody lends */shut:3,pay:2,foodPay:10,mutinyCalm:9,check:5} as const;
const GUNS=new Set(['arquebusier','rifleman','fieldGun']);
export const gunmen=(g:Game,team:number)=>g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner&&GUNS.has(u.type));
const coins=(g:Game,team:number)=>g.tribe(team)?.items?.coins??0;
const give=(g:Game,team:number,n:number)=>{const i=g.tribe(team).items??={};i.coins=Math.max(0,(i.coins??0)+n);};
export const debtsOf=(g:Game,team:number)=>(g.state.modern?.debts??[]).filter(d=>d.team===team);
/** Pay due each half year, in coin at today's prices. */
export const armyPay=(g:Game,team:number)=>Math.ceil(gunmen(g,team).length*DEBT.pay*(1+dearness(g,team)));
const friends=(g:Game,a:number,b:number)=>a!==b&&b!==3&&g.tribe(b)?.alive&&!g.isFoe(a,b)&&!g.isFoe(b,a)&&societyRelation(g,a,b).known&&societyRelation(g,b,a).known;
/** The richest people that knows us, is at peace with us and has coin beyond its own needs. The player lends by order only. */
export function lenderFor(g:Game,team:number):number|null{
 if(termOn(g.state,'broke:'+team))return null;let best:number|null=null,most=0;
 for(const t of g.state.tribes){if(t.id===0||!friends(g,team,t.id))continue;const spare=coins(g,t.id)-coinPurse(g,t.id);if(spare>=DEBT.loan&&spare>most){most=spare;best=t.id;}}return best;
}
/** Who would take our coin: a people at peace with us that is short of it and still has a good name. */
export function borrowerFor(g:Game,team:number):number|null{
 let best:number|null=null,least=20;for(const t of g.state.tribes)if(t.id!==0&&t.age>=2&&friends(g,team,t.id)&&!termOn(g.state,'broke:'+t.id)&&!debtsOf(g,t.id).length&&coins(g,t.id)<least){least=coins(g,t.id);best=t.id;}return best;
}
function lend(g:Game,from:number,team:number){
 give(g,team,DEBT.loan);modernState(g.state).debts.push({from,team,each:DEBT.each,left:DEBT.times,dueAt:g.state.time+yearSecondsOf(g.state)/2,missed:0});
 const text=`${g.tribe(from).name} lent ${DEBT.loan} coins to ${g.tribe(team).name}`;lifeEvent(g,team,text);lifeEvent(g,from,text);nudgeSocietyRelation(g,team,from,{trust:.04});
}
const full=(g:Game)=>(g.state.modern?.debts.length??0)>=MODERN_CAPS.debts;
registerRecipeIssue('borrowCoins',(g,team)=>termOn(g.state,'broke:'+team)?'Nobody lends to a people that did not pay':debtsOf(g,team).length>=2?'Pay back what you owe first':full(g)||lenderFor(g,team)===null?'No people you know has coin to spare':null);
registerRecipeIssue('lendCoins',(g,team)=>full(g)||borrowerFor(g,team)===null?'No people you know needs a loan now':null);
registerProductionPracticeHook('modern:debt',(g,ev)=>{
 if(ev.recipe==='borrowCoins'){const from=lenderFor(g,ev.team);if(from===null||full(g))return;give(g,from,-DEBT.loan);lend(g,from,ev.team);if(ev.team===0)g.banner(`${g.tribe(from).name} lent you ${DEBT.loan} coins: ${DEBT.each} to pay each half year, ${DEBT.times} times`,6);}
 else if(ev.recipe==='lendCoins'){const to=borrowerFor(g,ev.team);if(to===null||full(g)){give(g,ev.team,DEBT.loan);return;}lend(g,ev.team,to);}
});
export function tickDebts(g:Game){
 const m=g.state.modern;if(!m?.debts.length)return;const now=g.state.time,half=yearSecondsOf(g.state)/2;
 for(const d of m.debts){
  const a=g.tribe(d.from),b=g.tribe(d.team);if(!a?.alive||!b?.alive){d.left=0;continue;}
  if(g.isFoe(d.team,d.from)||g.isFoe(d.from,d.team)){d.left=0;nudgeSocietyRelation(g,d.from,d.team,{grievance:DEBT.ruin});lifeEvent(g,d.from,`War swallowed what ${b.name} owed`);continue;}
  if(now<d.dueAt)continue;d.dueAt=now+half;const due=Math.ceil(d.each);
  if(coins(g,d.team)>=due){give(g,d.team,-due);give(g,d.from,due);d.left--;if(!d.left){nudgeSocietyRelation(g,d.from,d.team,{trust:.06});if(d.team===0)g.banner(`Your debt to ${a.name} is paid`,5);}continue;}
  d.missed++;d.each*=DEBT.late;nudgeSocietyRelation(g,d.from,d.team,{grievance:DEBT.grudge});if(d.team===0)g.banner(`You could not pay ${a.name}. The debt grows`,6);
  if(d.missed>=DEBT.misses){d.left=0;setTerm(g.state,'broke:'+d.team,half*2*DEBT.shut);nudgeSocietyRelation(g,d.from,d.team,{grievance:DEBT.ruin});const text=`${b.name} did not pay ${a.name}. Nobody will lend to them now`;lifeEvent(g,d.team,text);lifeEvent(g,d.from,text);}
 }
 m.debts=m.debts.filter(d=>d.left>0);
}
export function payArmies(g:Game){
 for(const t of g.state.tribes){if(!t.alive||t.id===3||termOn(g.state,'paid:'+t.id))continue;const n=gunmen(g,t.id).length;if(!n)continue;
  // newly raised men are paid when their first half year is over
  if(!termOn(g.state,'serve:'+t.id)){setTerm(g.state,'paid:'+t.id,yearSecondsOf(g.state)/2);setTerm(g.state,'serve:'+t.id,yearSecondsOf(g.state)*.6);continue;}
  setTerm(g.state,'paid:'+t.id,yearSecondsOf(g.state)/2);setTerm(g.state,'serve:'+t.id,yearSecondsOf(g.state)*.6);
  const due=armyPay(g,t.id);if(coins(g,t.id)>=due){give(g,t.id,-due);continue;}
  const want=n*DEBT.foodPay,lots=t.food>want*4?planFoodWithdrawal(g,t.id,want):null;
  if(lots&&commitFoodWithdrawal(g,t.id,lots)){if(t.id===0)g.banner(`No coin for the gunmen: they took ${want} food instead`,5);continue;}
  const took=coins(g,t.id);give(g,t.id,-took);setTerm(g.state,'mutiny:'+t.id,yearSecondsOf(g.state)/2);lifeEvent(g,t.id,`Unpaid soldiers rose and took what there was`);if(t.id===0)g.banner(`Unpaid soldiers rose${took?` and took ${Math.floor(took)} coins`:''}`,7);
 }
}
registerPeace('modern:debt',(g,team)=>termOn(g.state,'mutiny:'+team)?{calm:-DEBT.mutinyCalm,why:'Soldiers have not been paid'}:null);
const at=new WeakMap<Game,number>();
registerTickHook('modern:debt',g=>{const w=Math.floor(g.state.time/DEBT.check);if(at.get(g)===w)return;at.set(g,w);tickDebts(g);payArmies(g);});
