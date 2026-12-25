import {tickCivicGatherings} from './civicLife';
import {hearthLedger} from './hearthCap';
import {fileReport} from '../realm/reports';
import {localAuto} from './localPolicy';
/**
 * Settlement strain runtime, package S2 (DESIGN-languages-civs-settlements.md sections 5.4, 5.5, 6.3, 7, 9).
 *
 * Registered hooks (all return at once when state.settlements is absent, so default games and old saves are unchanged):
 *  - tick 'settlements:review': carriers checked once per second (levy.ts), the leader's visits noted once per second, and at most ONE
 *    hall reviewed per step in rotation, each at most once per BREAKAWAY_RULES.reviewSeconds. No path search runs in the tick: route
 *    metres are cached on the record (routes.ts) and refreshed only when routeRevision changes.
 *  - society event 'settlements:halls': a finished player town hall gets a HallRecord, or becomes the capital when there is none.
 *  - invasion modifier: a rival sees the player as a softer target while one of the player's halls is autonomous or broken away.
 * A review builds a HallView from live state (or from a VillageLedger when the hall is held as one), evaluates the S1 ledger,
 * moves one warned stage (stageStep), applies the stage's effects, files decisions and sends the levy.
 */
import type {Game} from '../sim';
import type {Building} from '../types';
import {registerTickHook,registerSocietyEventHook} from '../extensions';
import {registerInvasionModifier} from '../invasionModifiers';
import {BREAKAWAY_RULES,type SettlementView,type Stage} from '../breakaways';
import {clamp01} from '../rulerCore';
import {lifeEvent} from '../communities';
import {ensurePolicy} from '../realm/policy';
import type {VillageLedger} from '../realm/schema';
import {PLAYER_STAGE_RULES,evaluateHall,stageFor,independenceReady,toTermValues,type HallEvaluation,type HallView} from './terms';
import {keepBond,realmOf,viewTown} from './bonds';
import {unheard} from './answers';
import {yearSecondsOf} from '../calendarPacing';
import type {HallRecord,SettlementsState} from './schema';
import {hallRouteMetres} from './routes';
import {dispatchLevy,tickJourneys} from './levy';
import {clearDecision,fileAutonomousNotice,fileBreakawayDecision,resolvePending} from './decisions';
import {daughterReady,foundDaughterCity,newHallRecord} from './daughter';

export const RUNTIME_RULES={reviewSeconds:BREAKAWAY_RULES.reviewSeconds,presenceSeconds:1,leaderReachMeters:34*1.45,
 softTarget:{autonomous:.25,breakaway:.45}} as const;

const finishedHall=(g:Game,id:number):Building|undefined=>g.state.buildings.find(b=>b.id===id&&b.type==='townhall'&&b.team===0&&b.hp>0&&g.finished(b));
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
/** Residents per hall in one pass over units (team 0, alive, not a prisoner). */
export function residentCounts(g:Game):Map<number,number>{
 const m=new Map<number,number>();for(const u of g.state.units)if(u.team===0&&u.hp>0&&!u.prisoner&&u.homeHall!==undefined)m.set(u.homeHall,(m.get(u.homeHall)??0)+1);return m;
}
/** The capital: the recorded one while it stands; otherwise the oldest standing player hall (its record, if any, is dropped). */
export function ensureCapital(g:Game,st:SettlementsState):Building|undefined{
 const cur=finishedHall(g,st.capital);if(cur)return cur;
 const recs=g.state.communities??[],age=(b:Building)=>recs.find(c=>c.hall===b.id)?.founded??Infinity;
 const halls=g.state.buildings.filter(b=>b.type==='townhall'&&b.team===0&&b.hp>0&&g.finished(b)).sort((a,b)=>age(a)-age(b)||a.id-b.id);
 const next=halls.find(b=>!st.halls.some(h=>h.hall===b.id&&h.intent==='daughter'))??halls[0];if(!next)return undefined;
 const had=st.capital>=0;st.capital=next.id;st.halls=st.halls.filter(h=>h.hall!==next.id);if(st.nextReviewIndex>=Math.max(1,st.halls.length))st.nextReviewIndex=0;
 for(const h of st.halls)h.routeRev=-1;
 if(had)lifeEvent(g,0,`${recs.find(c=>c.hall===next.id)?.name??'A hall'} is now the capital`,next.x,next.z);
 return next;
}
/** Every standing player hall other than the capital has a record (catches halls finished before the hook, captured or loaded). */
export function adoptHalls(g:Game,st:SettlementsState){
 for(const b of g.state.buildings){
  if(b.type!=='townhall'||b.team!==0||b.hp<=0||!g.finished(b)||b.id===st.capital||st.halls.some(h=>h.hall===b.id))continue;
  const founded=g.state.communities?.find(c=>c.hall===b.id)?.founded;st.halls.push(newHallRecord(b.id,'town',founded??g.state.time));
 }
}
function onHallFounded(g:Game,hallId:number){
 const st=g.state.settlements;if(!st)return;
 const cap=finishedHall(g,st.capital);
 if(!cap){st.capital=hallId;st.halls=st.halls.filter(h=>h.hall!==hallId);return;}
 if(hallId===st.capital)return;
 let rec=st.halls.find(h=>h.hall===hallId);
 if(!rec){rec=newHallRecord(hallId,'town',g.state.time);st.halls.push(rec);}else rec.foundedAt=g.state.time;
 const hb=finishedHall(g,hallId);if(hb&&!rec.intent)hallRouteMetres(g,rec,hb,cap);
 if(rec.charter==='town'&&g.state.realm)ensurePolicy(g.state.realm,{kind:'village',hallId});
 if(hb&&!rec.intent){
  const name=hearthLedger(g).find(h=>h.hall===hallId)?.name??'New town';
  const text=name+' founded · Auto Work '+(localAuto(g,hallId)?'on':'off');
  fileReport(g,{scope:{kind:'village',hallId},severity:'notice',cause:'settlements:built',text,jump:{x:hb.x,z:hb.z}});
  g.banner(text,8);
 }
}

/** A hall held as a ledger village (realm P8): the same view with people and strangers read from the ledger's counts. */
export function ledgerHallView(base:HallView,ledger:VillageLedger):HallView{
 const residents=ledger.people.bands.reduce((n,b)=>n+(b||0),0),foreign=ledger.people.roles.foreign??0;
 return{...base,residents,own:residents>0?1-clamp01(foreign/residents):base.own,alone:clamp01(residents*.7/6)*(base.bread||.7)*(1-.6*base.threat)};
}
const STAGE_TEXT:Record<Stage,string>={loyal:'is loyal again',restive:'grows restive',autonomous:'acts on its own authority',breakaway:'has broken away'};
export type ReviewOutcome={hall:number;evaluation?:HallEvaluation;from?:Stage;to?:Stage;left?:boolean;skipped?:string};
/** One full review of one hall. Exported for tests and the hall panel's "review now" diagnostics. */
export function reviewHall(g:Game,rec:HallRecord,counts=residentCounts(g)):ReviewOutcome{
 const st=g.state.settlements!,now=g.state.time;rec.reviewedAt=now;
 const hall=g.state.buildings.find(b=>b.id===rec.hall&&b.type==='townhall');
 if(!hall||hall.hp<=0||hall.team!==0){clearDecision(g,rec);st.halls=st.halls.filter(h=>h!==rec);if(st.nextReviewIndex>=Math.max(1,st.halls.length))st.nextReviewIndex=0;return{hall:rec.hall,skipped:'lost'};}
 if(!g.finished(hall))return{hall:rec.hall,skipped:'unfinished'};
 const capital=ensureCapital(g,st);if(!capital||capital.id===rec.hall)return{hall:rec.hall,skipped:'no capital'};
 if(rec.intent==='daughter'){
  if(daughterReady(g,rec.hall)){const r=foundDaughterCity(g,rec.hall);if(r.ok)return{hall:rec.hall,left:true};}
  return{hall:rec.hall,skipped:'daughter pending'};
 }
 keepBond(g,hall,capital);
 let view=viewTown(g,hall,capital);rec.routeMetres=hallRouteMetres(g,rec,hall,capital);
 const ledger=g.state.realm?.ledgers.find(l=>l.hallId===rec.hall&&l.team===0);if(ledger)view=ledgerHallView(view,ledger);
 const ev=evaluateHall(view,realmOf(g,0,capital));
 rec.terms=toTermValues(ev.terms);rec.allegiance=ev.allegiance;
 const sv:SettlementView={hall:rec.hall,parent:0,distance:rec.routeMetres,ageSeconds:Math.max(0,now-rec.foundedAt),residents:view.residents,selfSufficiency:view.bread,localGrievance:clamp01(view.wrongs)};
 // A legacy warning at positive allegiance or a recovered town must never expire into a split.
 // Preserve a consciously chosen recognition/coercion already under way.
 if(ev.allegiance===0){if(rec.zeroSince===undefined||rec.zeroSince>now)rec.zeroSince=now;}else delete rec.zeroSince;
 const ready=ev.tracked&&ev.allegiance===0&&independenceReady(view,now-(rec.zeroSince??now));
 if(!ready&&rec.stage==='breakaway'&&!rec.secede&&rec.conflictUntil===undefined){
  clearDecision(g,rec);rec.stage='autonomous';
 }
 const pending=resolvePending(g,rec,sv);
 if(pending==='left')return{hall:rec.hall,evaluation:ev,left:true};
 if(pending==='resolved'||pending==='stays')return{hall:rec.hall,evaluation:ev};
 const from=rec.stage;let to=ev.tracked?stageFor(from,ev.allegiance):stageFor(from,100);
 if(!ready&&to==='breakaway')to='autonomous';
 rec.stage=to;
 if(to!==from){
  const up=['loyal','restive','autonomous','breakaway'].indexOf(to)>['loyal','restive','autonomous','breakaway'].indexOf(from),name=g.state.communities?.find(c=>c.hall===rec.hall)?.name??'A hall';
  lifeEvent(g,0,`${name} ${STAGE_TEXT[to]}`,hall.x,hall.z);
  if(from==='autonomous'||from==='breakaway')clearDecision(g,rec);
  if(to==='breakaway'&&rec.resolution==='tributary')delete rec.resolution;
  if(up&&to==='autonomous'){rec.askedAt=now;fileAutonomousNotice(g,rec,hall);if(g.state.realm){const p=ensurePolicy(g.state.realm,{kind:'village',hallId:rec.hall});p.paused=false;p.allow={...p.allow,levy:false};}}
 }
 // it asked, and a season went by without a word
 if(rec.stage!=='autonomous')delete rec.askedAt;else if(rec.askedAt!==undefined&&now-rec.askedAt>yearSecondsOf(g.state)/4){unheard(g,hall);delete rec.askedAt;}
 if(rec.stage==='breakaway'){fileBreakawayDecision(g,rec,hall);
  // a town seldom goes alone: those beside it who feel the same take heart
  for(const o of st.halls){const h=o!==rec&&o.stage==='autonomous'&&o.allegiance<10&&!o.decision?finishedHall(g,o.hall):undefined;if(h&&dist(h,hall)<=360){o.stage='breakaway';o.allegiance=0;o.zeroSince=now-PLAYER_STAGE_RULES.zeroSeconds;fileBreakawayDecision(g,o,h);}}}
 dispatchLevy(g,rec,hall,capital);
 return{hall:rec.hall,evaluation:ev,from,to};
}
const lastPresence=new WeakMap<Game,number>(),lastAdopt=new WeakMap<Game,number>();
/** The leader stood within a hall's reach: note it (the 'The leader came' term). Once per second; a loop over leaders and records. */
function notePresence(g:Game,st:SettlementsState){
 const now=g.state.time,last=lastPresence.get(g);if(last!==undefined&&now>=last&&now-last<RUNTIME_RULES.presenceSeconds)return;lastPresence.set(g,now);
 if(!st.halls.length)return;const leaders=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='leader');if(!leaders.length)return;
 for(const r of st.halls){const h=g.state.buildings.find(b=>b.id===r.hall);if(h&&leaders.some(u=>dist(u,h)<=RUNTIME_RULES.leaderReachMeters))r.visitAt=now;}
}
/** Per-step work. Returns at once when state.settlements is absent. */
export function tickSettlements(g:Game){
 const st=g.state.settlements;if(!st)return;
 tickJourneys(g);notePresence(g,st);
 const now=g.state.time,la=lastAdopt.get(g);
 if(la===undefined||now<la||now-la>=RUNTIME_RULES.reviewSeconds){
  lastAdopt.set(g,now);ensureCapital(g,st);adoptHalls(g,st);tickCivicGatherings(g);
  for(const row of hearthLedger(g))if(row.civic.rank==='City'){
   const hall=finishedHall(g,row.hall);
   if(hall&&hall.citySince===undefined){hall.citySince=now;lifeEvent(g,0,row.name+' has become a city.',hall.x,hall.z);}
  }
 }
 const n=st.halls.length;if(!n)return;
 const i=st.nextReviewIndex%n,rec=st.halls[i];st.nextReviewIndex=(i+1)%n;
 if(rec.reviewedAt!==undefined&&now>=rec.reviewedAt&&now-rec.reviewedAt<RUNTIME_RULES.reviewSeconds)return;
 reviewHall(g,rec);
}
/** Invasion appetite: a hall at autonomous or breakaway is a softer target (weaker loyalty, nobody marches to its aid). 0 when off. */
export function softTargetModifier(g:Game,_from:number,to:number):number{
 const st=g.state.settlements;if(to!==0||!st)return 0;
 let v=0;for(const h of st.halls)v=Math.max(v,h.stage==='breakaway'?RUNTIME_RULES.softTarget.breakaway:h.stage==='autonomous'?RUNTIME_RULES.softTarget.autonomous:0);return v;
}

registerTickHook('settlements:review',g=>tickSettlements(g));
registerSocietyEventHook('settlements:halls',(g,ev)=>{if(ev.kind==='hallFounded'&&ev.team===0&&g.state.settlements)onHallFounded(g,ev.hallId);});
registerInvasionModifier(softTargetModifier);
