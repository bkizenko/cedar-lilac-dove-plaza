/**
 * Decisions for the player's halls (DESIGN-languages-civs-settlements.md section 5.4).
 *
 * breakaway   a decision with an expiry: recognise (a friendly society), accept tribute, coerce (the existing seeded contest in
 *             breakaways.ts coerceSucceeds; failure makes it hostile), concede; if it expires the hall leaves with a grievance (wary).
 * autonomous  a notice with concede, regrant as a chartered town, wait (visit and garrison are the ordinary levers on the map).
 * Costs are exactly BREAKAWAY_RULES: concede takes concedeFood food and concedeWood wood from the store; coerce needs coerceFighters
 * ready fighters; tribute, recognise and wait cost nothing. Reports go to state.realm.reports with options and expiresAt; when the
 * realm is off they are a banner plus a council history entry, and the same answerHallDecision call answers them.
 */
import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {BREAKAWAY_RULES,coerceSucceeds,type SettlementView} from '../breakaways';
import {fileReport,dismissReport} from '../realm/reports';
import {remember} from '../societyRuntime';
import {isDependent} from '../settlement';
import {foodInventory} from '../pantry';
import {lifeEvent} from '../communities';
import {ensureRulers} from '../rulersRuntime';
import type {HallRecord} from './schema';
import {secedeHall} from './secession';
import {setHallCharter} from './daughter';
import {TERM_DEFS} from './terms';

export const DECISION_RULES={expirySeconds:300,cause:'settlements:breakaway',noticeCause:'settlements:autonomous'} as const;
export const HALL_CHOICES=['concede','tribute','coerce','recognise','wait','regrant'] as const;
export type HallChoice=typeof HALL_CHOICES[number];
export type DecisionResult={ok:boolean;reason:string;team?:number};
const R=BREAKAWAY_RULES;
export const optionId=(hall:number,c:HallChoice)=>`settlements:${hall}:${c}`;
const hallName=(g:Game,hall:number)=>g.state.communities?.find(c=>c.hall===hall)?.name??'A hall';
const grievance=(rec:HallRecord)=>{
 const t=rec.terms.filter(t=>t.value<0).sort((a,b)=>a.value-b.value)[0];
 return t?TERM_DEFS[t.id].label+' ('+t.value+'). '+TERM_DEFS[t.id].lever+'.':'Review its loyalty in Halls.';
};
const armed=(u:Unit)=>u.militia||!['worker','leader'].includes(u.type);
/** Armed adults of the player who could march (not prisoners, not dependents, not already on an errand). */
export const readyFighters=(g:Game)=>g.state.units.filter(u=>u.team===0&&u.hp>0&&!u.prisoner&&armed(u)&&!isDependent(g,u)&&!u.expedition&&!u.envoy&&!u.visit).length;
export function choiceLabels(g:Game,stage:'autonomous'|'breakaway'):{id:HallChoice;label:string}[]{
 const fight=readyFighters(g),t=g.tribe(0),pay=t.food>=R.concedeFood&&t.wood>=R.concedeWood;
 const concede={id:'concede' as const,label:`Concede: goods and a hearing (${R.concedeFood} food, ${R.concedeWood} wood)${pay?'':' - cannot pay now'}`};
 if(stage==='autonomous')return[concede,{id:'regrant',label:'Regrant as a chartered town (+10, levy at most light)'},{id:'wait',label:'Wait'}];
 return[{id:'recognise',label:'Recognise independence'},{id:'tribute',label:'Accept tribute'},
  {id:'coerce',label:`March ${R.coerceFighters} fighters${fight>=R.coerceFighters?'':' - not enough ready fighters'}`},concede];
}
/** Files the breakaway decision (once per breakaway). */
export function fileBreakawayDecision(g:Game,rec:HallRecord,hall:Building){
 if(rec.decision||rec.conflictUntil!==undefined)return;
 const now=g.state.time,expiresAt=now+DECISION_RULES.expirySeconds,name=hallName(g,rec.hall);
 const text=`${name} claims independence. ${grievance(rec)}`;
 const row=fileReport(g,{scope:{kind:'village',hallId:rec.hall},severity:'decision',cause:DECISION_RULES.cause,text,jump:{x:hall.x,z:hall.z},
  options:choiceLabels(g,'breakaway').map(o=>({id:optionId(rec.hall,o.id),label:o.label})),expiresAt});
 if(!row){g.banner(text,6);remember(g,0,'breakaway',`${name} broke away and awaits an answer`);}
 rec.decision={reportId:row?.id??0,expiresAt};
}
/** Files the autonomous notice (a report when the realm is on; a banner otherwise). */
export function fileAutonomousNotice(g:Game,rec:HallRecord,hall:Building){
 const name=hallName(g,rec.hall),text=`${name} is still within your realm, but withholds tribute. ${grievance(rec)}`;
 const row=fileReport(g,{scope:{kind:'village',hallId:rec.hall},severity:'alarm',cause:DECISION_RULES.noticeCause,text,jump:{x:hall.x,z:hall.z},
  options:choiceLabels(g,'autonomous').map(o=>({id:optionId(rec.hall,o.id),label:o.label}))});
 if(!row){g.banner(text,5);remember(g,0,'breakaway',`${name} acts on its own authority`);}
}
function notice(g:Game,hall:number){
 return g.state.realm?.reports.find(r=>r.cause===DECISION_RULES.noticeCause&&r.scope.kind==='village'&&r.scope.hallId===hall);
}
export function hallAnswerPending(g:Game,r:HallRecord){
 if(r.secede||r.conflictUntil!==undefined||r.intent==='daughter')return false;
 if(r.stage==='breakaway')return r.allegiance===0&&!!r.decision&&r.decision.expiresAt>g.state.time;
 return r.stage==='autonomous'&&r.resolution!=='tributary'&&(!g.state.realm||!!notice(g,r.hall));
}
function clearNotice(g:Game,hall:number){const row=notice(g,hall);if(row)dismissReport(g,row.id);}
export function clearDecision(g:Game,rec:HallRecord){clearNotice(g,rec.hall);if(rec.decision?.reportId)dismissReport(g,rec.decision.reportId);delete rec.decision;}
function takeFood(g:Game,n:number){const t=g.tribe(0),lots=foodInventory(t),total=Object.values(lots).reduce((a,b)=>a+(b||0),0);
 if(total<=0)return;const keep=Math.max(0,total-n)/total;for(const k of Object.keys(lots) as (keyof typeof lots)[])lots[k]*=keep;t.foodLots=lots;t.food=Math.max(0,t.food-n);}
/** The player's answer to a hall's decision. */
export function answerHallDecision(g:Game,hall:number,choice:HallChoice):DecisionResult{
 const st=g.state.settlements;if(!st)return{ok:false,reason:'Settlement records are off in this game'};
 const rec=st.halls.find(h=>h.hall===hall);if(!rec)return{ok:false,reason:'Not one of your tracked halls'};
 const name=hallName(g,hall),now=g.state.time;
 if(rec.stage==='breakaway'&&rec.allegiance>0&&choice!=='regrant')return{ok:false,reason:'The town no longer claims independence'};
 if(rec.secede||(rec.decision&&now>=rec.decision.expiresAt))return{ok:false,reason:'This hall is no longer waiting for an answer'};
 if(rec.conflictUntil!==undefined&&choice!=='wait')return{ok:false,reason:'Fighters are already contesting this hall'};
 switch(choice){
  case 'wait':return{ok:true,reason:rec.decision?'You wait; the decision still expires':'You wait'};
  case 'regrant':{const r=setHallCharter(g,hall,'town');if(r.ok)clearNotice(g,hall);if(r.ok)remember(g,0,'reintegration',`regranted ${name} as a chartered town`);return r;}
  case 'concede':{
   if(rec.stage!=='autonomous'&&rec.stage!=='breakaway')return{ok:false,reason:'There is nothing to concede yet'};
   const t=g.tribe(0);if(t.food<R.concedeFood||t.wood<R.concedeWood)return{ok:false,reason:`Conceding needs ${R.concedeFood} food and ${R.concedeWood} wood in the store`};
   takeFood(g,R.concedeFood);t.wood-=R.concedeWood;rec.stage='restive';delete rec.resolution;clearDecision(g,rec);
   remember(g,0,'reintegration',`conceded to ${name}: gifts and a hearing`);return{ok:true,reason:`${name} accepts the gifts and a hearing; it is restive again`};}
  case 'tribute':
   if(rec.stage!=='breakaway')return{ok:false,reason:'Tribute is offered only by a hall that has broken away'};
   rec.resolution='tributary';rec.stage='autonomous';clearDecision(g,rec);remember(g,0,'reintegration',`let ${name} govern itself for tribute`);
   return{ok:true,reason:`${name} governs itself and pays a light levy`};
  case 'coerce':{
   if(rec.stage!=='breakaway')return{ok:false,reason:'Force is a choice only once a hall has broken away'};
   if(readyFighters(g)<R.coerceFighters)return{ok:false,reason:`Coercion needs ${R.coerceFighters} ready fighters`};
   rec.conflictUntil=now+R.conflictSeconds;rec.coercedAt=now;clearDecision(g,rec);
   const r=ensureRulers(g);if(r)r.weary={...(r.weary??{}),'0':Math.min(100,(r.weary?.['0']??0)+10)};
   remember(g,0,'breakaway',`marched on ${name}`);return{ok:true,reason:`Fighters contest ${name}; the outcome is known in ${R.conflictSeconds} s`};}
  case 'recognise':{
   if(rec.stage!=='breakaway')return{ok:false,reason:'Only a hall that has broken away can be recognised'};
   clearDecision(g,rec);const r=secedeHall(g,hall,'recognised');
   if(r.ok){remember(g,0,'breakaway',`recognised ${name} as its own`);return{ok:true,reason:`${name} is recognised`,team:r.team};}
   rec.secede='recognised';return{ok:true,reason:`Recognised; ${r.reason}`};}
 }
 return{ok:false,reason:'Unknown choice'};
}
/** Answers a realm report option id of the form settlements:<hall>:<choice>. undefined when the id is not this package's. */
export function answerReportOption(g:Game,id:string):DecisionResult|undefined{
 const m=/^settlements:(\d+):([a-z]+)$/.exec(id);if(!m||!(HALL_CHOICES as readonly string[]).includes(m[2]))return undefined;
 return answerHallDecision(g,Number(m[1]),m[2] as HallChoice);
}
/** Review-side resolution: a finished coercion contest, an expired decision, or a parting the executor refused before. */
/** 'left': the hall is gone (state was replaced); 'stays': still pending; 'resolved': settled this review (no stage step); 'none': nothing pending. */
export function resolvePending(g:Game,rec:HallRecord,view:SettlementView):'left'|'stays'|'resolved'|'none'{
 const now=g.state.time,name=hallName(g,rec.hall);
 if(rec.secede){const how=rec.secede,r=secedeHall(g,rec.hall,how);return r.ok?'left':'stays';}
 if(rec.conflictUntil!==undefined){
  if(now<rec.conflictUntil)return'stays';
  const epoch=Math.floor(rec.conflictUntil/R.reviewSeconds),fighters=readyFighters(g),power=Math.max(1,fighters*(.5+.5));
  const res=coerceSucceeds(g.state.seed,rec.hall,epoch,power,view);delete rec.conflictUntil;
  const hb=g.state.buildings.find(b=>b.id===rec.hall);
  if(res.ok){rec.stage='loyal';delete rec.resolution;remember(g,0,'reintegration',`brought ${name} back under the hall by force`);lifeEvent(g,0,`${name} was brought back by force`,hb?.x,hb?.z);return'resolved';}
  remember(g,0,'breakaway',`failed to retake ${name}; it stands apart in anger`);
  const r=secedeHall(g,rec.hall,'coerceFailed');if(!r.ok)rec.secede='coerceFailed';return r.ok?'left':'stays';
 }
 if(rec.decision&&now>=rec.decision.expiresAt){
  clearDecision(g,rec);remember(g,0,'breakaway',`${name} left without an answer`);
  const r=secedeHall(g,rec.hall,'expired');if(!r.ok)rec.secede='expired';return r.ok?'left':'stays';
 }
 return'none';
}
