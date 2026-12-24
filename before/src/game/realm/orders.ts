/**
 * Standing orders: "when <condition> in <scope>, do <action>", each with a cooldown (DESIGN 4.4).
 * They run whether or not a steward serves the scope (a band council's villages run on these alone).
 * Conditions read live state only; actions go through intents.ts or file a report. Deterministic.
 */
import type {Game} from '../sim';
import type {ResKind} from '../types';
import {reserveSeconds,calendar,isDependent} from '../settlement';
import {seasonSecondsOf} from '../calendarPacing';
import {BUILDINGS} from '../constants';
import {CONDITION_KINDS,ACTION_KINDS,REALM_RULES,type Action,type Condition,type Good,type Scope,type StandingOrder} from './schema';
import {buildingsIn,hallsOf,scopeCentre,scopeLabel,SCOPE_RADIUS} from './regions';
import {fileReport} from './reports';
import {policyFor,stewardFor} from './policy';
import {constructIntent,executeIntent,hasOpenConstruction,isDamaged,repairIntent,focusIntent} from './intents';

export const ORDER_RULES={version:1,checkSeconds:2,minCooldownSeconds:10,threatRadius:SCOPE_RADIUS,threatFullAt:6,maxDepth:3} as const;
const RES:readonly string[]=['food','wood','stone','copper','iron'];
export function stockOf(g:Game,good:Good):number{
 const t=g.tribe(0);if(!t)return 0;
 if(RES.includes(good))return (t as unknown as Record<string,number>)[good]||0;
 return (t.items as Record<string,number>|undefined)?.[good]||0;
}
export const foodSeasons=(g:Game)=>reserveSeconds(g,0)/Math.max(1,seasonSecondsOf(g.state));
/** 0..1: foes standing within reach of the scope's halls. */
export function threatLevel(g:Game,scope:Scope):number{
 const halls=hallsOf(g,scope);if(!halls.length)return 0;let n=0;
 for(const u of g.state.units)if(u.hp>0&&u.team!==0&&!u.prisoner&&g.isFoe(0,u.team)&&(u.militia||u.order==='attack'||u.order==='attackmove'||(u.type!=='worker'&&u.type!=='leader'))&&halls.some(h=>Math.hypot(h.x-u.x,h.z-u.z)<=ORDER_RULES.threatRadius))n++;
 return Math.min(1,n/ORDER_RULES.threatFullAt);
}
export function idleAdults(g:Game,scope:Scope):number{
 const halls=hallsOf(g,scope);
 return g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker'&&u.order==='idle'&&!u.prisoner&&!isDependent(g,u)&&(scope.kind==='realm'||halls.some(h=>Math.hypot(h.x-u.x,h.z-u.z)<=SCOPE_RADIUS))).length;
}
function methodLapsing(g:Game,family:string):boolean{
 const team=g.state.methods?.teams?.['0'];if(!team)return false;
 return Object.entries(team).some(([id,m])=>id.split('.')[0]===family&&(m.stage==='lapsed'||((m.stage==='working'||m.stage==='refined')&&m.holders.length<=1)));
}
export function evaluateCondition(g:Game,scope:Scope,c:Condition,depth=0):boolean{
 switch(c.k){
  case 'stockBelow':return stockOf(g,c.good)<c.amount;
  case 'foodSeasonsBelow':return foodSeasons(g)<c.n;
  case 'threatAbove':return threatLevel(g,scope)>c.level;
  case 'idleAdultsAbove':return idleAdults(g,scope)>c.n;
  case 'season':return calendar(g).phase===c.is;
  case 'buildingDamaged':return buildingsIn(g,scope).some(b=>isDamaged(g,b));
  case 'methodLapsing':return methodLapsing(g,c.family);
  case 'all':return depth<ORDER_RULES.maxDepth&&Array.isArray(c.of)&&c.of.length>0&&c.of.every(x=>evaluateCondition(g,scope,x,depth+1));
 }
 return false;
}
const SEASONS=['spring','summer','autumn','winter'];
export function describeCondition(c:Condition):string{
 switch(c.k){
  case 'stockBelow':return `${c.good} below ${c.amount}`;
  case 'foodSeasonsBelow':return `food for under ${c.n} season${c.n===1?'':'s'}`;
  case 'threatAbove':return `danger above ${Math.round(c.level*100)}%`;
  case 'idleAdultsAbove':return `more than ${c.n} idle adults`;
  case 'season':return `it is ${SEASONS[c.is]??'a season'}`;
  case 'buildingDamaged':return 'a building is damaged';
  case 'methodLapsing':return `${c.family} know-how is fading`;
  case 'all':return (c.of||[]).map(describeCondition).join(' and ');
 }
 return 'unknown';
}
export function describeAction(a:Action):string{
 switch(a.k){
  case 'requestCaravan':return `ask for ${a.amount} ${a.good}`;
  case 'build':return `repair or finish ${BUILDINGS[a.type]?.name??a.type} (up to ${a.max})`;
  case 'setFocus':return a.mode==='none'?'return to normal work':`put the town on ${a.mode==='war'?'war footing':'crafting'}`;
  case 'callLevy':return `call up ${Math.round(a.fraction*100)}% as levy`;
  case 'holdTrial':return `hold a ${a.family} trial`;
  case 'assignApprentices':return `set ${a.n} apprentices in ${a.skill}`;
  case 'alert':return `tell me (${a.severity})`;
 }
 return 'unknown';
}
export const describeOrder=(o:StandingOrder)=>`When ${describeCondition(o.when)}, ${describeAction(o.then)}`;

export type OrderResult={ok:boolean;reason:string};
/** Performs an order's action now. Actions with no safe automatic path become a 'decision' report for the player. */
export function performAction(g:Game,o:StandingOrder):OrderResult{
 const a=o.then,where=scopeLabel(g,o.scope),jump=scopeCentre(g,o.scope),policy=policyFor(g.state.realm,o.scope);
 const steward=policy?stewardFor(g,policy):null,by=steward?` ${steward.name} saw to it:`:'';
 const report=(severity:'info'|'notice'|'decision'|'alarm',text:string)=>fileReport(g,{scope:o.scope,severity,cause:`order:${o.id}`,text:`${where}: ${text}`,jump,orderId:o.id});
 const ask=(text:string)=>{report('decision',text);return {ok:true,reason:text};};
 switch(a.k){
  case 'alert':report(a.severity,`${describeCondition(o.when)}.`);return {ok:true,reason:'reported'};
  case 'setFocus':{const r=executeIntent(g,policy,focusIntent(o.scope,a.mode,describeOrder(o)));if(r.ok)report('info',`${by} ${r.reason} (standing order).`.trim());return r;}
  case 'build':{
   const max=Math.max(1,Math.min(8,Math.floor(a.max)||1));let done=0;const issues:string[]=[];
   for(const b of buildingsIn(g,o.scope).filter(b=>b.type===a.type)){
    if(done>=max)break;
    const intent=isDamaged(g,b)?repairIntent(o.scope,b,describeOrder(o)):hasOpenConstruction(b)?constructIntent(o.scope,b,describeOrder(o)):null;
    if(!intent)continue;const r=executeIntent(g,policy,intent);if(r.ok)done++;else issues.push(r.reason);
   }
   const name=BUILDINGS[a.type]?.name??a.type;
   if(done){report('info',`${by} ${done} ${name} put in hand (standing order).`.trim());return {ok:true,reason:'done'};}
   if(issues.length){report('notice',`could not see to the ${name}: ${issues[0]}.`);return {ok:false,reason:issues[0]};}
   if(buildingsIn(g,o.scope).some(b=>b.type===a.type))return {ok:true,reason:'No repair needed'};
   return ask(`Place a ${name} to start this order.`);
  }
  case 'requestCaravan':return ask(`${a.amount} ${a.good} wanted${a.from==='nearestSurplus'?' from the nearest surplus':''}; send a caravan.`);
  case 'callLevy':return ask(`levy of ${Math.round(a.fraction*100)}% requested; call it up yourself.`);
  case 'holdTrial':return ask(`a ${a.family} trial is wanted.`);
  case 'assignApprentices':return ask(`${a.n} apprentices wanted in ${a.skill}.`);
 }
 return {ok:false,reason:'unknown action'};
}

const lastCheck=new WeakMap<Game,number>();
/** Fires every enabled, off-cooldown order whose condition holds. Checked every ORDER_RULES.checkSeconds. Returns how many fired. */
export function tickOrders(g:Game,force=false):number{
 const realm=g.state.realm;if(!realm||!realm.orders.length)return 0;
 const bucket=Math.floor(g.state.time/ORDER_RULES.checkSeconds);if(!force&&lastCheck.get(g)===bucket)return 0;lastCheck.set(g,bucket);
 let fired=0;
 for(const o of realm.orders){
  if(!o.enabled)continue;
  if(o.lastFiredAt!==undefined&&g.state.time-o.lastFiredAt<Math.max(ORDER_RULES.minCooldownSeconds,o.cooldownSeconds))continue;
  if(o.scope.kind==='village'&&!hallsOf(g,o.scope).length)continue;
  if(!evaluateCondition(g,o.scope,o.when))continue;
  o.lastFiredAt=g.state.time;o.fired++;fired++;performAction(g,o);
 }
 return fired;
}

/* ---------- player edits ---------- */
export function addStandingOrder(g:Game,scope:Scope,when:Condition,then:Action,cooldownSeconds=120):StandingOrder|string{
 const realm=g.state.realm;if(!realm)return 'Realm records are off in this game';
 if(realm.orders.length>=REALM_RULES.maxOrders)return 'Too many standing orders';
 if(!(CONDITION_KINDS as readonly string[]).includes(when?.k)||!(ACTION_KINDS as readonly string[]).includes(then?.k))return 'Unknown condition or action';
 const o:StandingOrder={id:realm.nextId++,scope,when,then,cooldownSeconds:Math.max(ORDER_RULES.minCooldownSeconds,Math.floor(cooldownSeconds)||0),enabled:true,fired:0};
 realm.orders.push(o);return o;
}
export function setOrderEnabled(g:Game,id:number,enabled:boolean){const o=g.state.realm?.orders.find(x=>x.id===id);if(!o)return false;o.enabled=enabled;return true;}
export function removeStandingOrder(g:Game,id:number){const r=g.state.realm;if(!r)return false;const i=r.orders.findIndex(x=>x.id===id);if(i<0)return false;r.orders.splice(i,1);for(const rep of r.reports)if(rep.orderId===id)delete rep.orderId;return true;}
/** Ready-made orders the panel offers (one tap to add). */
export const ORDER_PRESETS:{id:string;label:string;when:Condition;then:Action;cooldownSeconds:number}[]=[
 {id:'famine',label:'Warn me when food runs short',when:{k:'foodSeasonsBelow',n:1},then:{k:'alert',severity:'decision'},cooldownSeconds:300},
 {id:'danger',label:'Warn me when fighters approach',when:{k:'threatAbove',level:.3},then:{k:'alert',severity:'alarm'},cooldownSeconds:120},
 {id:'war',label:'War footing when danger nears',when:{k:'threatAbove',level:.3},then:{k:'setFocus',mode:'war'},cooldownSeconds:180},
 {id:'hall',label:'Repair the hall when damaged',when:{k:'buildingDamaged'},then:{k:'build',type:'townhall',max:1},cooldownSeconds:120},
 {id:'wood',label:'Warn me when timber is low',when:{k:'stockBelow',good:'wood' as ResKind,amount:20},then:{k:'alert',severity:'notice'},cooldownSeconds:300},
];
