/** Hired fighters. Iron arms more hands than the fields can feed, and coin travels: young people of a poor or crowded land carry a spear for
 *  whoever pays. Real people of a real neighbour, with one of their own people's spears each; the coins go to that people. They want pay every
 *  half year. Without coin they take it in food; without food they walk home and think less of you. War with their own people sends them home at once.
 * Hired soldiers paid in coin: Britannica, "mercenary"; the British Museum on early coinage [UNVERIFIED in detail]. Amounts are game units. */
import type {Game} from '../../sim';
import type {Building,Unit} from '../../types';
import {UNITS,AGE_STAT} from '../../constants';
import {registerProductionPracticeHook,registerRecipeIssue,registerTickHook} from '../../extensions';
import {isRivalTeam} from '../../factions';
import {migrantBlocker} from '../../migrantTrade';
import {isDependent,reserveSeconds} from '../../settlement';
import {planFoodWithdrawal,commitFoodWithdrawal} from '../../tradeFood';
import {receiveFood} from '../../pantry';
import {societyRelation,nudgeSocietyRelation} from '../../societyRelations';
import {knownSettlementSite} from '../../barter';
import {lifeEvent} from '../../communities';
import {yearSecondsOf} from '../../calendarPacing';
import {takeToTheRoad} from '../../bands/life';
import {registerCardNote} from '../hooks';
import {erasState,ERAS_CAPS,type HiredBand} from '../state';

export const HIRED={band:4,least:2,fee:20,/** coins or food a head each half year */pay:3,foodPay:12,keep:10,reach:900,check:10,grudge:.06} as const;
const hallOf=(g:Game,team:number)=>g.state.buildings.find(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b));
const adults=(g:Game,team:number)=>g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!u.prisoner&&!isDependent(g,u));
/** Who would send fighters: a people at peace with us that we know, with hands beyond what it needs, spears for them, and want or crowding at home. */
export function hireSource(g:Game,team:number):{from:number;people:Unit[]}|null{
 const hall=hallOf(g,team);if(!hall)return null;const out:{from:number;people:Unit[];need:number}[]=[];
 for(const t of g.state.tribes){
  if(t.id===team||t.id===3||!t.alive||g.isFoe(team,t.id)||g.isFoe(t.id,team)||(t.spears||0)<HIRED.least||!isRivalTeam(t.id)&&t.id!==0||t.id===0&&g.state.autoWorkEnabled!==true)continue;
  const home=hallOf(g,t.id);if(!home||Math.hypot(home.x-hall.x,home.z-hall.z)>HIRED.reach||!knownSettlementSite(g,t.id,team))continue;
  if(g.state.tribes.some(o=>o.id!==t.id&&o.id!==3&&o.alive&&societyRelation(g,t.id,o.id).hostile))continue;
  const folk=adults(g,t.id),spare=Math.min(HIRED.band,folk.length-HIRED.keep,Math.floor(t.spears||0));if(spare<HIRED.least)continue;
  const poor=reserveSeconds(g,t.id)<400,full=g.popNow(t.id)>=g.popCap(t.id)*.9,coinless=(t.items?.coins??0)<HIRED.fee;if(!poor&&!full&&!coinless)continue;
  const people=folk.filter(u=>!migrantBlocker(g,u)&&!u.jobLock&&g.workBoard.connected(g,u.x,u.z,hall.x,hall.z)).slice(0,spare);
  if(people.length>=HIRED.least)out.push({from:t.id,people,need:Number(poor)*2+Number(full)+Number(coinless)});
 }
 return out.sort((a,b)=>b.need-a.need||b.people.length-a.people.length||a.from-b.from)[0]??null;
}
export const hiredBands=(g:Game,team:number)=>(g.state.eras?.hired??[]).filter(b=>b.team===team);
registerRecipeIssue('hireFighters',(g,team)=>(g.state.eras?.hired.length??0)>=ERAS_CAPS.bands?'No more bands can be hired':g.popNow(team)+HIRED.least>g.popCap(team)?'Hired fighters need beds':hireSource(g,team)?null:'Nobody we know has young people to spare for pay');
function change(g:Game,u:Unit,team:number,hall:Building,fighter:boolean,why:string){
 g.interruptMission(u);const d=UNITS[fighter?'spearman':'worker'],k=AGE_STAT[g.tribe(team).age]??1,health=u.hp/Math.max(1,u.maxHp);
 u.team=team;u.type=fighter?'spearman':'worker';u.militia=false;u.homeHall=hall.id;u.homeCamp=undefined;u.job=null;u.jobLock=false;u.node=null;u.target=null;u.selected=false;u.recalled=false;
 u.maxHp=Math.round(d.hp*(fighter?k:1));u.hp=Math.max(1,Math.min(u.maxHp,u.maxHp*health));u.speed=d.speed;u.range=d.range;u.dmg=d.dmg*(fighter?k:1);u.rof=d.rof;u.r=d.r;
 u.order='move';u.tx=hall.x+5;u.tz=hall.z+5;u.workReason=why;
}
/** The band comes and the coins go to its people. False when nobody comes after all. */
export function hireBand(g:Game,team:number):boolean{
 const src=hireSource(g,team),hall=hallOf(g,team);if(!src||!hall)return false;const from=g.tribe(src.from),room=g.popCap(team)-g.popNow(team),people=src.people.slice(0,Math.max(0,room));if(people.length<HIRED.least)return false;
 from.spears-=people.length;for(const u of people)change(g,u,team,hall,true,'Hired for pay: walking to serve');
 (from.items??={}).coins=(from.items.coins??0)+HIRED.fee;erasState(g.state).hired.push({from:src.from,team,ids:people.map(u=>u.id),paidUntil:g.state.time+yearSecondsOf(g.state)/2});
 g.workBoard.reset();lifeEvent(g,team,`${people.length} fighters of ${from.name} came to serve for pay`,hall.x,hall.z);
 if(team===0)g.banner(`${people.length} fighters of ${from.name} come to serve for pay`,4);return true;
}
registerProductionPracticeHook('eras:hired',(g,ev)=>{if(ev.recipe!=='hireFighters'||!ev.success)return;if(!hireBand(g,ev.team)){const i=g.tribe(ev.team).items??={};i.coins=(i.coins??0)+HIRED.fee;}});
function dismiss(g:Game,b:HiredBand,why:string,grudge:boolean){
 // Some whom nobody paid do not go home at all.
 if(grudge&&(b.paidUntil+b.team*7)%5<2){const all=g.state.units.filter(u=>b.ids.includes(u.id)&&u.team===b.team&&u.hp>0&&!u.prisoner&&!u.boat),gone=takeToTheRoad(g,all,'unpaid',b.from);if(gone){b.ids=[];nudgeSocietyRelation(g,b.from,b.team,{grievance:HIRED.grudge,trust:-HIRED.grudge});const say=`Unpaid, the hired fighters left to live by robbery: the ${gone.name}`;lifeEvent(g,b.team,say);if(b.team===0)g.banner(say,7);return;}}
 const home=hallOf(g,b.from),here=hallOf(g,b.team),folk=g.state.units.filter(u=>b.ids.includes(u.id)&&u.team===b.team&&u.hp>0&&!u.prisoner);
 if(home&&g.tribe(b.from).alive){for(const u of folk)change(g,u,b.from,home,false,'Service over: walking home');g.tribe(b.from).spears+=folk.length;}
 // with no home left they stay where they are, as settlers
 else if(here)for(const u of folk)change(g,u,b.team,here,false,'Their own people are gone: staying on');
 if(grudge)nudgeSocietyRelation(g,b.from,b.team,{grievance:HIRED.grudge,trust:-HIRED.grudge});
 b.ids=[];if(folk.length)lifeEvent(g,b.team,why);if(b.team===0&&folk.length)g.banner(why,5);g.workBoard.reset();
}
export function payBands(g:Game){
 const s=g.state.eras;if(!s?.hired.length)return;
 for(const b of s.hired){
  b.ids=b.ids.filter(id=>g.state.units.some(u=>u.id===id&&u.team===b.team&&u.hp>0));if(!b.ids.length)continue;const name=g.tribe(b.from).name;
  if(g.isFoe(b.team,b.from)||g.isFoe(b.from,b.team)){dismiss(g,b,`The hired fighters will not fight ${name}, their own people, and went home`,false);continue;}
  if(g.state.time<b.paidUntil)continue;const t=g.tribe(b.team),coins=b.ids.length*HIRED.pay,items=t.items??={},next=()=>{b.paidUntil=g.state.time+yearSecondsOf(g.state)/2;};
  if((items.coins??0)>=coins){items.coins=(items.coins??0)-coins;const i=g.tribe(b.from).items??={};i.coins=(i.coins??0)+coins;next();continue;}
  const want=b.ids.length*HIRED.foodPay,lots=t.food>want*4?planFoodWithdrawal(g,b.team,want):null;
  if(lots&&commitFoodWithdrawal(g,b.team,lots)){receiveFood(g,b.from,want,'provisions');next();if(b.team===0)g.banner(`No coin for the hired fighters: they took ${want} food instead`,4);continue;}
  dismiss(g,b,`Unpaid, the fighters of ${name} went home`,true);
 }
 s.hired=s.hired.filter(b=>b.ids.length);
}
const at=new WeakMap<Game,number>();
registerTickHook('eras:pay',g=>{const w=Math.floor(g.state.time/HIRED.check);if(at.get(g)===w)return;at.set(g,w);payBands(g);});
export function hiredNote(g:Game,team:number):string|null{
 const l=hiredBands(g,team);if(!l.length)return null;const n=l.reduce((a,b)=>a+b.ids.length,0),soon=Math.max(0,Math.ceil(Math.min(...l.map(b=>b.paidUntil))-g.state.time));
 return `${n} hired fighters serve here. Next pay: ${n*HIRED.pay} coins in ${soon}s`;
}
registerCardNote('iron:hired',(g,b)=>b.type==='townhall'||b.type==='mootHall'?hiredNote(g,b.team):null);
