/** SCARCE HANDS. After a great dying the fields are as wide as before and there are fewer to work them. Those left know it. A ruler can pay them, in coin that he may not
 *  have, or forbid them to leave and to ask. Bound people hate it and slip away to whoever pays. The higher wage stays when the need is over. */
import type {Game} from '../../sim';
import {governanceOf} from '../../governance';
import {migrantBlocker} from '../../migrantTrade';
import {notifySocietyEvent} from '../../extensions';
import {noteArrivals,noteDepartures} from '../../societyCivicRuntime';
import {isDependent,reserveSeconds} from '../../settlement';
import {yearSecondsOf} from '../../calendarPacing';
import {ensureWays,coinOf,waysOf} from '../shared/state';
import {draw,halls,onItsOwn,people,registerEraPart,tell} from '../shared/core';
export const HANDS={/** how fast a people forgets how many it was */forget:.06,/** share gone before it is felt, and the further share at which nobody can be had */from:.12,full:.3,least:14,/** coins a year for a grown worker at the worst */pay:5,leave:.5,reach:420,leaves:10} as const;
const LORDS=['monarchy','feudalKingdom','aristocracy','theocracy'];
export function reviewHands(g:Game,team:number,years:number){
 const pop=g.popNow(team);let h=waysOf(g,team)?.hands;if(!h){if(pop<HANDS.least||governanceOf(g,team).gov==='bandCouncil')return; // where all is shared there is nobody to ask
  h=ensureWays(g,team).hands={peak:pop,short:0,lost:0,wage:0};}
 h.peak=Math.max(pop,h.peak*(1-HANDS.forget*years));const was=h.short;h.short=h.peak>=HANDS.least?Math.max(0,Math.min(1,((h.peak-pop)/h.peak-HANDS.from)/HANDS.full)):0;
 if(h.short<=.02){if(h.answer){delete h.answer;delete h.chosen;tell(g,team,'There are hands enough again.');}h.wage=Math.max(h.wage*(1-.2*years),0);return;}
 if(was<=.02)tell(g,team,'So many are gone that fields lie waiting. Those who are left ask for more.');
 if(onItsOwn(g,team)&&!h.chosen&&g.tribe(team).age>=3){const coins=g.tribe(team).items?.coins??0;h.answer=LORDS.includes(governanceOf(g,team).gov)&&coins<40?'bind':coins>=8?'pay':h.answer??(LORDS.includes(governanceOf(g,team).gov)?'bind':undefined);}
 if(h.answer==='pay'){
  h.wage=Math.max(h.wage,h.short);const hands=people(g,team).filter(u=>u.type==='worker'&&!isDependent(g,u)).length,due=hands*HANDS.pay*h.short*years,i=g.tribe(team).items??={},n=Math.min(i.coins??0,due);
  if(n>0){i.coins=(i.coins??0)-n;coinOf(g,team).hands+=n;}h.paid=n>=due*.9;
 }else delete h.paid;
 if(h.answer==='bind'&&pop>HANDS.leaves&&g.state.time-(h.leftAt??-1e9)>HANDS.leave*yearSecondsOf(g.state)&&draw(g.state.time,team,41)<h.short*.5)slipAway(g,team);
}
/** One grown person without children to leave behind walks to a people that pays, or at least does not bind. */
export function slipAway(g:Game,team:number):boolean{
 const open=g.state.tribes.filter(t=>t.id!==team&&t.id!==3&&t.alive&&!g.isFoe(team,t.id)&&waysOf(g,t.id)?.hands?.answer!=='bind'&&g.popNow(t.id)<g.popCap(t.id)&&reserveSeconds(g,t.id)>=180&&!(t.id===0&&g.state.growthPolicy==='stable')).sort((a,b)=>Number(waysOf(g,b.id)?.hands?.answer==='pay')-Number(waysOf(g,a.id)?.hands?.answer==='pay')||a.id-b.id);
 if(!open.length)return false;
 for(const u of people(g,team).filter(u=>!u.selected&&!u.jobLock&&!migrantBlocker(g,u)).slice(0,8))for(const t of open){
  const hall=halls(g,t.id).find(b=>Math.hypot(b.x-u.x,b.z-u.z)<=HANDS.reach&&g.workBoard.connected(g,u.x,u.z,b.x,b.z));if(!hall)continue;
  g.interruptMission(u);u.team=t.id;u.homeHall=hall.id;u.homeCamp=undefined;u.selected=false;u.job=null;u.jobLock=false;u.node=null;u.target=null;u.order='move';u.recalled=true;u.stationOnArrival=false;u.tx=hall.x;u.tz=hall.z;u.workReason='Slipped away to where work is paid';
  noteDepartures(g,team,1);noteArrivals(g,t.id,1,false);notifySocietyEvent(g,{kind:'joined',team:t.id,from:team,unitId:u.id,via:'migrant'});g.workBoard.reset();
  waysOf(g,team)!.hands!.leftAt=g.state.time;tell(g,team,`${u.name||'A labourer'} slipped away in the night to ${t.id===0?'your village':t.name}.`,u);if(t.id===0)tell(g,0,`${u.name||'A labourer'} came from ${g.tribe(team).name}, where people may not leave.`,u);return true;}
 return false;
}
registerEraPart({id:'hands',review:reviewHands,
 mood:(g,team)=>{const h=waysOf(g,team)?.hands;if(!h||h.short<=.02)return null;return h.answer==='pay'?h.paid?{calm:4,why:'Labour is well paid'}:{calm:-Math.round(6*h.short)-1,why:'Promised wages are not paid'}:h.answer==='bind'?{calm:-Math.round(12*h.short)-2,why:'People may not leave their fields'}:{calm:-Math.round(5*h.short)-1,why:'Scarce hands ask for more'};},
 card:(g,b)=>{const h=waysOf(g,b.team)?.hands;if(b.type!=='townhall'||!h||h.short<=.02&&!h.answer)return null;const cost=Math.round(people(g,b.team).filter(u=>u.type==='worker').length*HANDS.pay*h.short);
  return{title:'Too few hands',lines:[`You were ${Math.round(h.peak)}, you are ${g.popNow(b.team)}. Those left ask for more.`,h.answer==='pay'?h.paid?`You pay ${cost} coins a year. Others will come for it.`:'You have no coins to pay them with.':h.answer==='bind'?'They may not leave. Some do, at night.':'They wait for your word.'],
   choices:[{id:'hands:pay',label:`Pay them · ${cost} coins a year`,on:h.answer==='pay'},{id:'hands:bind',label:'Bind them to the land',on:h.answer==='bind'}]};},
 choose:(g,team,_b,k)=>{const h=waysOf(g,team)?.hands;if(!h||k!=='pay'&&k!=='bind')return null;h.answer=k;h.chosen=true;return k==='pay'?'They will be paid. Word of it will travel.':'Nobody may leave the land. They will not forget it.';}});
