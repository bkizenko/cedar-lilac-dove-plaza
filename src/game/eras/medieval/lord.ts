/** THE STRONG PLACE. Give an official walls, a full barn and distance, and one day he shuts the gate. He sends nothing and nobody. A keep cannot be rushed cheaply, but it can be
 *  sat out: with enough men around it his barn feeds the town and nothing comes in. Whether they stay long enough is another matter: men who hold land go home after a season.
 *  He can also be paid, or let be, and then his barn fills. */
import type {Game} from '../../sim';
import type {Building} from '../../types';
import {activeGovernors,dismissGovernor} from '../../governance';
import {localFoodBalance} from '../../settlements/economy';
import {foodDemandForResidents} from '../../settlement';
import {receiveFood} from '../../pantry';
import {commitFoodWithdrawal,planFoodWithdrawal} from '../../tradeFood';
import {yearSecondsOf} from '../../calendarPacing';
import {personName} from '../../people';
import {ambitionOf,unseen} from '../classical/officials';
import {ensureWays,waysOf,type Office} from '../shared/state';
import {capital,isSoldier,near,onItsOwn,people,registerEraPart,tell,townName} from '../shared/core';
export const LORD={/** how bold, how far from sight, and with how much in the barn he dares */dares:60,far:.3,barn:60,/** men around the walls who close every road, and how near */ring:5,reach:70,price:60,years:3} as const;
const strong=(g:Game,h:Building)=>g.state.buildings.some(b=>b.team===h.team&&b.type==='keep'&&b.hp>0&&g.finished(b)&&near(b,h,60));
/** His own ruler's soldiers standing round the place. */
export const ring=(g:Game,seat:Building)=>people(g,seat.team).filter(u=>isSoldier(u)&&u.homeHall!==seat.id&&near(u,seat,LORD.reach)).length;
export const defied=(g:Game,team:number)=>Object.values(waysOf(g,team)?.offices??{}).filter(o=>o.defies!==undefined).length;
function yields(g:Game,team:number,seat:Building,o:Office,how:string){const n=Math.floor(o.food);if(n>=1)receiveFood(g,team,n,'provisions');dismissGovernor(g,team,seat.id);delete ensureWays(g,team).offices![seat.id];tell(g,team,how,seat);}
export function reviewLords(g:Game,team:number,years:number){
 const offices=waysOf(g,team)?.offices;if(!offices)return;const home=capital(g,team);if(!home)return;
 for(const [id,o] of Object.entries(offices)){
  const seat=g.state.buildings.find(b=>b.id===Number(id)&&b.team===team&&b.hp>0);if(!seat||!activeGovernors(g,team).some(s=>s.hall===seat.id&&s.unit===o.unit))continue;const man=g.state.units.find(u=>u.id===o.unit),who=man?personName(man):'The lord',town=townName(g,seat);
  if(o.defies===undefined){if(strong(g,seat)&&o.food>=LORD.barn&&unseen(g,seat,home)>=LORD.far&&ambitionOf(g,seat)>=LORD.dares){o.defies=g.state.time;tell(g,team,`${who} has shut the gates of ${town}. He takes no orders now.`,seat);}continue;}
  if((o.bought??0)>g.state.time){delete o.defies;tell(g,team,`${who} opens the gates of ${town} again.`,seat);continue;}
  const folk=people(g,team).filter(u=>u.homeHall===seat.id&&near(u,seat,LORD.reach*1.5)),eats=foodDemandForResidents(g,folk,team,0)*years*yearSecondsOf(g.state);
  if(ring(g,seat)>=LORD.ring){ // nothing comes in: the town lives from his barn, and the common store is spared as much
   const n=Math.min(o.food,eats);o.food-=n;if(n>0)receiveFood(g,team,n,'provisions');
   if(o.food<1)yields(g,team,seat,o,`${town} has nothing left to eat. ${who} opens the gate and is out of office.`);
  }else{const b=localFoodBalance(g,seat),n=Math.min(Math.max(0,b.localFood)*years*yearSecondsOf(g.state)/60*.5,g.tribe(team).food*.03),lots=n>.01?planFoodWithdrawal(g,team,n):null;if(lots&&commitFoodWithdrawal(g,team,lots))o.food+=n;}
  if(onItsOwn(g,team)&&waysOf(g,team)?.offices?.[id]===o&&(g.tribe(team).items?.coins??0)>=LORD.price)settle(g,team,o);
 }
}
/** Coins now, and his word. */
function settle(g:Game,team:number,o:Office){const i=g.tribe(team).items!;i.coins=(i.coins??0)-LORD.price;const c=waysOf(g,team)?.coin;if(c)c.hands+=LORD.price;o.bought=g.state.time+LORD.years*yearSecondsOf(g.state);}
registerEraPart({id:'lord',review:reviewLords,
 mood:(g,team)=>{const n=defied(g,team);return n?{calm:-3*n,why:'A lord defies the ruler, and nothing happens to him'}:null;},
 card:(g,b)=>{const o=b.type==='townhall'?waysOf(g,b.team)?.offices?.[b.id]:undefined;if(!o||o.defies===undefined)return null;const men=ring(g,b),coins=g.tribe(b.team).items?.coins??0;
  return{title:'The gate is shut',lines:['He sends nothing and takes no orders.',men>=LORD.ring?`Your ${men} men close every road. ${Math.floor(o.food)} food is left inside.`:`${LORD.ring} soldiers round the town would close its roads. You have ${men} there.`],choices:[{id:'lord:pay',label:`Come to terms · ${LORD.price} coins`,issue:coins<LORD.price?`Needs ${LORD.price} coins`:null}]};},
 choose:(g,team,b,k)=>{const o=waysOf(g,team)?.offices?.[b.id];if(!o||k!=='pay'||(g.tribe(team).items?.coins??0)<LORD.price)return null;settle(g,team,o);return 'He takes the coins and will open his gate.';}});
