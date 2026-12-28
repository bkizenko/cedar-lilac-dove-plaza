/** OFFICIALS. A town too far to see is ruled by someone else's eyes. The farther and the longer he sits, the more of its harvest stays in his own barn; the count that
 *  reaches the capital is only short. Someone can walk there and count. A full barn makes an official bold: he may keep the town for himself. He can be bought, once. */
import type {Game} from '../../sim';
import type {Building,Unit} from '../../types';
import {activeGovernors,dismissGovernor,governanceOf} from '../../governance';
import {localFoodBalance} from '../../settlements/economy';
import {TRADE_FOOD_RULES,commitFoodWithdrawal,planFoodWithdrawal} from '../../tradeFood';
import {receiveFood} from '../../pantry';
import {shakenWish} from '../../oneManRealm';
import {isDependent,reserveSeconds} from '../../settlement';
import {migrantBlocker} from '../../migrantTrade';
import {personName} from '../../people';
import {yearSecondsOf} from '../../calendarPacing';
import {ensureWays,waysOf,type Office} from '../shared/state';
import {capital,draw,halls,near,onItsOwn,people,registerEraPart,tell,townName} from '../shared/core';
export const OFFICE={/** nobody steals under the ruler's nose; from this far on nobody is looking */nearM:90,farM:420,most:.16,/** years in one seat until he has learnt every trick */settled:3,/** share left where ships run both ways, and where the law is written */ships:.6,law:.6,
 /** never from a store below this many seconds */spare:240,hoardFrom:25,/** barn that makes a cautious man bold */bold:120,bribe:30,boughtYears:2,auditSeconds:420,auditEvery:2} as const;
/** Some take what they can; some hardly anything. It shows only in the count. */
export const greed=(id:number)=>.15+.85*draw(id,77);
const docked=(g:Game,h:Building)=>g.state.buildings.some(b=>b.team===h.team&&b.type==='dock'&&b.hp>0&&g.finished(b)&&near(b,h,120));
export function unseen(g:Game,seat:Building,home:Building){const d=Math.hypot(seat.x-home.x,seat.z-home.z),v=Math.max(0,Math.min(1,(d-OFFICE.nearM)/(OFFICE.farM-OFFICE.nearM)));
 return v*(docked(g,seat)&&docked(g,home)?OFFICE.ships:1)*((governanceOf(g,seat.team).policies as string[]).includes('lawCode')?OFFICE.law:1);}
const official=(g:Game,o:Office)=>g.state.units.find(u=>u.id===o.unit&&u.hp>0);
/** 0..100, read by the town's own wish to go its way (settlements/runtime.ts, rivals.ts). */
export function ambitionOf(g:Game,hall:{id:number;team:number;x:number;z:number}):number{
 const o=waysOf(g,hall.team)?.offices?.[hall.id],shaken=shakenWish(g,hall.team);if(!o||(o.bought??0)>g.state.time)return shaken;
 const walls=g.state.buildings.some(b=>b.team===hall.team&&b.type==='keep'&&b.hp>0&&g.finished(b)&&near(b,hall,60));
 return Math.min(100,shaken+greed(o.unit)*45+Math.min(40,o.food/OFFICE.bold*40)+(walls?22:0));
}
/** What the capital can put down for how much of its bread comes from there. */
export function feeds(g:Game,hall:Building):number{const b=localFoodBalance(g,hall);return Math.max(0,b.localFood-b.demandPerMinute);}
export function sendAuditor(g:Game,team:number,hallId:number):string|null{
 const o=waysOf(g,team)?.offices?.[hallId],seat=g.state.buildings.find(b=>b.id===hallId&&b.team===team),home=capital(g,team);if(!o||!seat||!home||o.auditor!==undefined||o.defies!==undefined)return null;
 const u=people(g,team).filter(u=>u.type==='worker'&&!u.jobLock&&!u.selected&&!u.recalled&&u.id!==o.unit&&near(u,home,60)&&!isDependent(g,u)&&!migrantBlocker(g,u)&&['idle','gather','hold'].includes(u.order)).sort((a,b)=>greed(a.id)-greed(b.id)).find(u=>g.workBoard.connected(g,u.x,u.z,seat.x,seat.z));
 if(!u)return null;g.interruptMission(u);u.homeHall=hallId;u.recalled=true;u.stationOnArrival=false;u.order='move';u.job=null;u.node=null;u.target=null;u.tx=seat.x;u.tz=seat.z;u.workReason=`Walking to ${townName(g,seat)} to count its stores`;
 o.auditor=u.id;o.auditAt=g.state.time;return u.name||personName(u);
}
function goHome(g:Game,u:Unit|undefined,home:Building|undefined){if(!u||!home)return;u.homeHall=home.id;u.recalled=true;u.stationOnArrival=false;u.order='move';u.tx=home.x;u.tz=home.z;u.workReason='Bringing the count home';}
function count(g:Game,team:number,seat:Building,o:Office,by:Unit){
 const n=Math.floor(o.food),man=official(g,o),who=man?personName(man):'The official',town=townName(g,seat);o.checked=g.state.time;o.food=0;
 if(n>=1)receiveFood(g,team,n,'provisions');
 if(n>=OFFICE.hoardFrom){dismissGovernor(g,team,seat.id);delete ensureWays(g,team).offices![seat.id];tell(g,team,`${who} had kept back ${n} food at ${town}. It is in your store again, and ${who} is out of office.`,seat);}
 else tell(g,team,`The stores of ${town} are in order.`,seat);
 goHome(g,by,capital(g,team));
}
export function reviewOffices(g:Game,team:number,years:number){
 const all=halls(g,team),home=capital(g,team),had=waysOf(g,team)?.offices;if(!home||all.length<2&&!had)return;
 const seats=activeGovernors(g,team),offices=ensureWays(g,team).offices??={};
 for(const [id,o] of Object.entries(offices)){const seat=all.find(b=>b.id===Number(id)),gov=seats.find(s=>s.hall===Number(id));if(seat&&gov?.unit===o.unit)continue;
  // the man is gone; what lay in his barn falls to whoever holds the town now
  const now=g.state.buildings.find(b=>b.id===Number(id)&&b.hp>0);if(o.food>=1&&now&&now.team!==3)receiveFood(g,now.team,Math.floor(o.food),'provisions');
  if(o.auditor!==undefined)goHome(g,g.state.units.find(u=>u.id===o.auditor&&u.hp>0&&u.team===team),home);delete offices[id];}
 for(const s of seats){const seat=all.find(b=>b.id===s.hall);if(!seat||seat===home)continue;
  const o=offices[s.hall]??={unit:s.unit,since:g.state.time,food:0},bought=(o.bought??0)>g.state.time;
  const share=OFFICE.most*greed(o.unit)*unseen(g,seat,home)*Math.min(1,.3+(g.state.time-o.since)/yearSecondsOf(g.state)/OFFICE.settled)*(bought?1.3:1);
  const made=localFoodBalance(g,seat).localFood*years*yearSecondsOf(g.state)/60,take=Math.min(made*share,g.tribe(team).food*.02,TRADE_FOOD_RULES.maximumUnits); // more than carts can take at once stays where it is
  if(o.defies!==undefined)continue;
  if(take>.01&&reserveSeconds(g,team)>OFFICE.spare){const lots=planFoodWithdrawal(g,team,take);if(lots&&commitFoodWithdrawal(g,team,lots))o.food+=take;}
  if(o.auditor!==undefined){const u=g.state.units.find(u=>u.id===o.auditor&&u.hp>0&&u.team===team);
   if(u&&near(u,seat,26)){delete o.auditor;count(g,team,seat,o,u);continue;}
   if(!u||g.state.time-(o.auditAt??0)>OFFICE.auditSeconds){delete o.auditor;o.checked=g.state.time;goHome(g,u,home);if(!u)tell(g,team,`Whoever went to count the stores of ${townName(g,seat)} never came back.`,seat);}}
  else if(onItsOwn(g,team)&&g.state.time-(o.checked??o.since)>OFFICE.auditEvery*yearSecondsOf(g.state)&&!g.isNight())sendAuditor(g,team,seat.id);
 }
}
registerEraPart({id:'office',review:reviewOffices,
 card:(g,b)=>{if(b.type!=='townhall')return null;const o=waysOf(g,b.team)?.offices?.[b.id],home=capital(g,b.team);if(!o||!home)return null;const man=official(g,o);if(!man||o.defies!==undefined)return null;
  const years=(g.state.time-o.since)/yearSecondsOf(g.state),far=unseen(g,b,home),fed=feeds(g,b),t=g.tribe(b.team),bought=(o.bought??0)>g.state.time;
  return{title:'The official here',lines:[`${personName(man)}, ${years<1?'new in office':`${Math.floor(years)} years in office`}.`,far<.1?'Close enough for you to see the stores.':o.food>=OFFICE.hoardFrom?'The count from here comes in short.':'Nobody at home can check what he counts.',...(fed>=4?['This town feeds others. He knows it.']:[]),...(bought?['He has been paid to stay loyal.']:[])],
   choices:[{id:'office:count',label:o.auditor!==undefined?'Someone is on the way':'Send someone to count',on:o.auditor!==undefined,issue:o.auditor!==undefined?'Someone is already walking there':null},{id:'office:buy',label:`Buy his loyalty · ${OFFICE.bribe} coins`,on:bought,issue:bought?'He has been paid':(t.items?.coins??0)<OFFICE.bribe?`Needs ${OFFICE.bribe} coins`:null}]};},
 choose:(g,team,b,k)=>{const o=waysOf(g,team)?.offices?.[b.id];if(!o)return null;
  if(k==='count'){const who=sendAuditor(g,team,b.id);return who?`${who} sets out to count the stores.`:null;}
  if(k==='buy'){const i=g.tribe(team).items??={};if((i.coins??0)<OFFICE.bribe)return null;i.coins=(i.coins??0)-OFFICE.bribe;const c=waysOf(g,team)?.coin;if(c)c.hands+=OFFICE.bribe;o.bought=g.state.time+OFFICE.boughtYears*yearSecondsOf(g.state);return 'He takes the coins, and the oath. He will want more later.';}return null;}});
