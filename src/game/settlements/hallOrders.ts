/** A hall supplies its own residents. A call never changes their home, mints
 * equipment or moves people between ledgers. Orders are rechecked on dispatch. */
import type {Game} from '../sim';
import type {Unit} from '../types';
import {armFromStock,weaponStockTotal} from '../armingCall';
import {LATE_AGE_RULES} from '../lateAgeRules';
import {activeGovernors} from '../governance';
import {isDependent} from '../settlement';
import {onGuardDuty} from '../guardDuty';
import {orderConstruction} from '../construction';
import {hasConstructionWork} from '../constructionTargets';
import {territoryHall} from './hearthCap';
import {availableToPlanner} from '../workCommitments';
import {CHARTER_DEFS,effectiveLevy} from './charters';
import {levyStep,refusesCallUp} from './effects';
import {dispatchLevy,LEVY_RULES,sendAid,type LevyGood} from './levy';
import {hallRouteMetres} from './routes';
import {bondOf,walkTo,wrongTown} from './bonds';

const standing=(g:Game,id:number)=>g.state.buildings.find(b=>b.team===0&&b.id===id&&b.type==='townhall'&&b.hp>0&&g.finished(b));
const resolve=(g:Game,id:number)=>{
 const st=g.state.settlements;
 if(!st||id===st.capital)return null;
 const rec=st.halls.find(r=>r.hall===id&&!r.intent&&!r.secede),hall=standing(g,id),capital=standing(g,st.capital);
 if(!rec||!hall||!capital||rec.charter==='outpost'||rec.charter==='daughter')return null;
 return {rec,hall,capital};
};
type Hall=NonNullable<ReturnType<typeof resolve>>;
const blocked=(reason:string)=>({accepted:false,reason});
/** A lord behind shut gates pays nothing and sends nobody. */
const shut=(g:Game,id:number)=>g.state.ways?.teams[0]?.offices?.[id]?.defies!==undefined;
const taxAllowed=({rec}:Hall)=>rec.stage==='loyal'||rec.stage==='restive';
const distance=(g:Game,{rec,hall,capital}:Hall)=>hallRouteMetres(g,{...rec},hall,capital);
const dist=(p:{x:number;z:number},q:{x:number;z:number})=>Math.hypot(p.x-q.x,p.z-q.z);
const rates=['None','Light','Normal','Heavy'] as const;

export function setTownTax(g:Game,id:number,rate:number,good:LevyGood){
 const h=resolve(g,id);
 if(shut(g,id))return blocked('The gates of that town are shut to you');
 if(!h||!taxAllowed(h))return blocked('Only a loyal or restive town can change its tax');
 const {rec,hall,capital}=h;
 if(rate!==effectiveLevy(rec.charter,rate)||!['wood','stone'].includes(good))return blocked('That rate is outside the charter');
 rec.levy=rate as typeof rec.levy;
 rec.taxGood=good;
 if(!rate)return {accepted:true,reason:'Tax lifted. Loads already on the road will finish their trip.'};
 const r=dispatchLevy(g,rec,hall,capital);
 return {accepted:true,reason:r.ok?r.reason:r.reason==='Not due yet'?rates[rec.levy]+' tax set for the next collection':r.reason};
}

function muster(g:Game,h:Hall){
 const {rec,hall,capital}=h,now=g.state.time;
 const none=(reason:string)=>({crew:[] as Unit[],reason});
 if(shut(g,hall.id))return none('The lord there has shut his gates.');
 if(!taxAllowed(h))return none('This hall governs its own forces.');
 if(rec.musterAt!==undefined&&now-rec.musterAt<LEVY_RULES.intervalSeconds)
  return none('The hall needs time to recover before another call.');
 const governors=new Set(activeGovernors(g,0).map(row=>row.unit));
 const adults=g.state.units.filter(u=>u.team===0&&u.homeHall===hall.id&&u.hp>0&&!u.prisoner&&!isDependent(g,u)&&dist(u,hall)<=40);
 if(adults.length<2)return none('At least one adult must stay home.');
 const refusal=refusesCallUp(g,adults[0],capital);
 if(refusal)return none('Restive residents refuse to march this far. Lower taxes or send aid.');
 const tribe=g.tribe(0),lockedSteel=tribe.age<LATE_AGE_RULES.steelMinAge?(tribe.items?.steelBlade??0):0;
 let stores=Math.max(0,Math.floor(weaponStockTotal(g,0)-lockedSteel));
 const candidates=adults.filter(u=>u.hp>=u.maxHp*.6&&u.type!=='leader'&&!u.selected&&!u.demobilizing&&!u.haulage&&!u.target&&
  !u.standingGuard&&!u.refugee&&!u.boat&&!u.massRaidTarget&&!u.conflictIntent&&!governors.has(u.id)&&!onGuardDuty(g,u)&&availableToPlanner(u))
  .sort((a,b)=>Number(a.type==='worker')-Number(b.type==='worker')||dist(a,hall)-dist(b,hall)||a.id-b.id);
 const crew:Unit[]=[];
 for(const u of candidates){
  if(u.type==='worker'){
   if(u.militia||stores<1||dist(u,hall)>=20)continue;
   stores--;
  }
  crew.push(u);
  if(crew.length>=Math.min(3,Math.ceil(adults.length/4),adults.length-1))break;
 }
 if(!crew.length)return none(!stores?'No spare fighters or weapons. Make spears for the hall.':'No available adult at the hall. People on duty keep their posts.');
 return {crew,reason:''};
}
export function callTownTroops(g:Game,id:number,count:number){
 const h=resolve(g,id);
 if(!h||!Number.isSafeInteger(count)||count<1||count>3)return blocked('Choose a hall and one to three people');
 const {crew,reason}=muster(g,h);
 if(count>crew.length)return blocked(reason||'Fewer people are available now. Check the hall.');
 const group=crew.slice(0,count),spots=group.map(u=>g.interactionSpot(u,h.capital));
 if(spots.some(p=>!p))return blocked('The capital is cut off. Restore the crossing first.');
 let sent=0;
 for(const [i,u] of group.entries()){
  if(u.type==='worker'&&!armFromStock(g,u,0))break;
  g.interruptMission(u);
  u.order='move';u.tx=spots[i]!.x;u.tz=spots[i]!.z;u.stationOnArrival=true;
  u.node=null;u.job=null;u.target=null;u.attackDestination=null;u.pillage=-1;
  u.workReason='Marching to guard the capital';sent++;
 }
 if(!sent)return blocked('No usable weapons in store');
 h.rec.musterAt=g.state.time;h.rec.musterCount=sent;wrongTown(g,h.hall,'men',menCost(g,h,sent));
 return {accepted:true,reason:sent===1?'One fighter is marching to the capital.':sent+' fighters are marching to the capital.'};
}

/** A town minds more the more of its people go, and the farther they go. */
function menCost(g:Game,{hall,capital}:Hall,n:number){const all=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.homeHall===hall.id&&!isDependent(g,u)).length,walk=walkTo(g,hall,capital);return n/Math.max(1,all)*.3*(1+Math.min(1,walk/300));}

/** One call across the realm, using the same readiness, weapons and loyalty rules as a local call. */
export function setEmpireTribute(g:Game,rate:number,good:LevyGood){
 if(!Number.isInteger(rate)||rate<0||rate>3||!['wood','stone'].includes(good))return blocked('Invalid tribute');
 let changed=0;
 for(const row of g.state.settlements?.halls??[]){
  const h=resolve(g,row.hall);if(!h||!taxAllowed(h))continue;
  if(setTownTax(g,row.hall,effectiveLevy(h.rec.charter,rate),good).accepted)changed++;
 }
 return changed?{accepted:true,reason:rate?`Tribute set in ${changed} towns`:`Tribute lifted in ${changed} towns`}:blocked('No subject towns');
}
export function callEmpireTroops(g:Game){
 const halls=g.state.settlements?.halls??[];
 let sent=0,towns=0;
 for(const row of halls){
  const h=resolve(g,row.hall);if(!h)continue;
  const {crew}=muster(g,h);if(!crew.length)continue;
  const before=h.rec.musterAt;
  const r=callTownTroops(g,row.hall,crew.length);
  if(r.accepted&&h.rec.musterAt!==before){sent+=h.rec.musterCount??0;towns++;}
 }
 return sent?{accepted:true,reason:`${sent} fighters called from ${towns} towns`}:blocked('No spare fighters or weapons');
}
/** Local adults answer a capital construction levy only if their hall can spare them.
 * Their home never changes; completing the project releases their ordinary work order. */
export function levyEmpireLabor(g:Game){
 const st=g.state.settlements;if(!st)return blocked('No halls');
 const cap=standing(g,st.capital);if(!cap)return blocked('No capital');
 const halls=g.state.buildings.filter(b=>b.team===0&&b.type==='townhall'&&b.hp>0&&g.finished(b));
 const site=g.state.buildings.filter(b=>b.team===0&&b.hp>0&&hasConstructionWork(b)&&!b.plannedCost&&territoryHall(halls,b)?.id===cap.id)
 .sort((a,b)=>Number(b.type==='townhall')-Number(a.type==='townhall')||a.id-b.id)[0];
 if(!site)return blocked('No funded capital construction');
 let sent=0;
 for(const row of st.halls){
  const h=resolve(g,row.hall);if(!h||!taxAllowed(h))continue;
  const adults=g.state.units.filter(u=>u.team===0&&u.homeHall===row.hall&&u.hp>0&&!isDependent(g,u)&&!u.prisoner);
  if(adults.length<5)continue;
  const possible=adults.filter(u=>u.type==='worker'&&!u.militia&&!u.standingGuard&&!onGuardDuty(g,u)&&!u.selected&&availableToPlanner(u)&&u.hp>=u.maxHp*.7&&dist(u,h.hall)<45&&!refusesCallUp(g,u,cap)&&(g.buildingWorkReached(u,site)||!!g.interactionSpot(u,site))).slice(0,Math.min(3,Math.floor(adults.length/5)));
  if(!possible.length)continue;
  orderConstruction(g,site,possible);
  sent+=possible.filter(u=>u.buildOrder===site.id).length;
 }
 return sent?{accepted:true,reason:`${sent} workers sent to the capital`}:blocked('No spare local workers');
}

export function aidTown(g:Game,id:number){
 const h=resolve(g,id);
 if(!h||h.rec.stage==='breakaway')return blocked('Choose a hall that still answers to you');
 if(g.state.settlements?.journeys?.some(j=>j.hall===id&&j.kind==='aid'))return blocked('Aid is already on the road');
 const r=sendAid(g,id,undefined,12);return {accepted:r.ok,reason:r.reason};
}

/** Read only for the expanded card. Distances and political costs share the
 * same functions as the hall review. Path validation runs on command only. */
export function hallOrders(g:Game,id:number){
 const h=resolve(g,id);if(!h||h.rec.stage==='breakaway')return null;
 const {rec}=h,metres=distance(g,h),{crew,reason}=muster(g,h);
 const step=levyStep(rec),journeys=g.state.settlements?.journeys?.filter(j=>j.hall===id)??[];
 const levy=journeys.find(j=>j.kind==='levy');
 const due=Math.ceil((rec.levyAt??rec.foundedAt)+LEVY_RULES.intervalSeconds-g.state.time);
 const good=rec.taxGood??'wood',rate=effectiveLevy(rec.charter,rec.levy);
 return {metres:Math.round(metres),minutes:Math.max(1,Math.round(walkTo(g,h.hall,h.capital)/60)),wrongs:bondOf(g,h.hall).wrongs,good,rate,allowed:taxAllowed(h),
  rates:rates.slice(0,CHARTER_DEFS[rec.charter].maxLevy+1).map((label,n)=>({label,amount:LEVY_RULES.amount[n]})),
  shipment:levy?(levy.nodeId!==undefined?'Gathering '+levy.good+' for the capital':levy.amount+' '+levy.good+' on the road'):
   step?'Up to '+LEVY_RULES.amount[step]+' '+(rec.taxGood??'goods')+(due>0?' due in '+due+' s.':'. Awaiting local supplies, a carrier or an open route.'):'No tax leaves this hall.',
  troops:crew.map((_,i)=>({count:i+1,cost:Math.max(1,Math.round(100*menCost(g,h,i+1)))})),reason,aid:journeys.some(j=>j.kind==='aid')};
}
