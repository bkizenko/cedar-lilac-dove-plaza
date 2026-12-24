/**
 * Player secession executor (DESIGN-languages-civs-settlements.md sections 5.4, 5.5, 14 "which executor").
 *
 * Executor decision. communityHandover.ts (prepareOwnedHandover) moves people and sites into a society that ALREADY EXISTS and, in
 * its local mode, settles split paid work by pausing it on the spot. It does not found a society (no tribe slot, rulers, identity,
 * relations or skin) and it requires an occupation record for local scope. societyBreakaway.ts (foundSocietyFromBreakaway) founds the
 * society and REFUSES whenever paid work or custody would be split, which is the rule the design asks for ("a hall that cannot be
 * handed over cleanly stays attached at breakaway and retries at the next review"). So foundSocietyFromBreakaway is the executor,
 * lifted for team 0 only when state.settlements exists (opts.player). From communityHandover we take its safety pattern: the whole
 * change runs on a structured-cloned draft, the draft must pass validateGameSave, and only then is it committed. A refusal or a failed
 * validation leaves the live game untouched.
 *
 * After the executor: the parting sets the new society's stance (recognised: trust high, truce; expired: wary; coerceFailed: hostile;
 * daughter: friendliest, truce, a standing trade route), its language becomes a daughter of the player's (state.languages), the hall's
 * governor seat, steward policy and region membership are cleared, and the hall record leaves state.settlements for `departed`.
 */
import type {Game} from '../sim';
import {foundSocietyFromBreakaway} from '../societyBreakaway';
import {gameSnapshot,validateGameSave} from '../persistence';
import {WorkBoard} from '../settlement';
import {nudgeSocietyRelation,declareSocietyHostility} from '../societyRelations';
import {addDaughter} from '../languages/drift';
import {lifeEvent} from '../communities';
import {fileReport} from '../realm/reports';
import {MAX_DEPARTED,type Parting} from './schema';

export const SECESSION_RULES={tradeRoute:{give:'wood',giveAmt:10,get:'food',getAmt:10,interval:90,firstDeparture:60}} as const;
export type SecessionResult={ok:true;team:number}|{ok:false;reason:string};

/** Stance and records applied to the draft after the executor founded society `team` from `hall`. */
function settleParting(g:Game,hall:number,team:number,how:Parting){
 const s=g.state,t=g.tribe(team),hb=s.buildings.find(b=>b.id===hall);
 if(how==='recognised'){nudgeSocietyRelation(g,0,team,{trust:.25,grievance:-.2});nudgeSocietyRelation(g,team,0,{trust:.25,grievance:-.2});t.tension=0;}
 else if(how==='daughter'){nudgeSocietyRelation(g,0,team,{trust:.35,grievance:-.2});nudgeSocietyRelation(g,team,0,{trust:.35,grievance:-.2});t.tension=0;
  const R=SECESSION_RULES.tradeRoute;
  if(!s.routes.some(r=>r.team===team))s.routes.push({id:g.id(),team,rival:t.name,give:R.give,giveAmt:R.giveAmt,get:R.get,getAmt:R.getAmt,interval:R.interval,t:R.firstDeparture});}
 else if(how==='expired'){nudgeSocietyRelation(g,team,0,{trust:-.1,grievance:.2});nudgeSocietyRelation(g,0,team,{trust:-.1});t.tension=Math.max(t.tension||0,.3);}
 else{declareSocietyHostility(g,team,0);nudgeSocietyRelation(g,team,0,{grievance:.4});t.compactUntil=0;t.tension=Math.max(t.tension||0,.6);}
 // the hall's offices end with it
 const gv=s.governance?.['0'];if(gv&&String(hall) in gv.governors)delete gv.governors[String(hall)];
 const realm=s.realm;
 if(realm){
  realm.policies=realm.policies.filter(p=>!(p.scope.kind==='village'&&p.scope.hallId===hall));
  realm.orders=realm.orders.filter(o=>!(o.scope.kind==='village'&&o.scope.hallId===hall));
  const gone=new Set(realm.regions.filter(r=>r.seatHallId===hall).map(r=>r.id));
  realm.regions=realm.regions.filter(r=>!gone.has(r.id)).map(r=>({...r,hallIds:r.hallIds.filter(h=>h!==hall)}));
  realm.policies=realm.policies.filter(p=>!(p.scope.kind==='region'&&gone.has(p.scope.regionId)));
  realm.orders=realm.orders.filter(o=>!(o.scope.kind==='region'&&gone.has(o.scope.regionId)));
 }
 // a daughter tongue of the player's (L1), starting equal and drifting from today
 const langs=s.languages,parentLang=langs?.byTeam['0'];
 if(langs&&parentLang!==undefined&&langs.byTeam[String(team)]===undefined){const id=addDaughter(langs,parentLang,s.time,t.name,hb?{x:hb.x,z:hb.z}:undefined);if(id!==undefined)langs.byTeam[String(team)]=id;}
 const st=s.settlements!;st.halls=st.halls.filter(h=>h.hall!==hall);if(st.nextReviewIndex>=Math.max(1,st.halls.length))st.nextReviewIndex=0;
 st.departed=[...(st.departed??[]),{hall,team,how,at:s.time}].slice(-MAX_DEPARTED);
 st.journeys=st.journeys?.filter(j=>j.hall!==hall);if(st.journeys&&!st.journeys.length)delete st.journeys;
 const text=how==='coerceFailed'?`${t.name} has broken away in anger and is now hostile`:how==='expired'?`${t.name} went its own way, wary of the capital`:how==='daughter'?`${t.name} is founded as a daughter city: it shares your speech and trades with you`:`${t.name} is recognised as a society of its own and stays friendly`;
 lifeEvent(g,0,text,hb?.x,hb?.z);g.banner(text,6);
 if(hb&&(how==='expired'||how==='coerceFailed'))fileReport(g,{scope:{kind:'realm'},severity:'alarm',cause:'settlements:lost:'+hall,text,jump:{x:hb.x,z:hb.z},announce:false});
}
/** Turns a player hall into its own society. Refuses (and changes nothing) when the hall is the capital or the only hall, when settlement
 * records are off, when any paid work or custody would be split, or when the result would not pass save validation. */
export function secedeHall(g:Game,hall:number,how:Parting):SecessionResult{
 const st=g.state.settlements;if(!st)return{ok:false,reason:'Settlement records are off in this game'};
 if(hall===st.capital)return{ok:false,reason:'The capital cannot leave'};
 const hb=g.state.buildings.find(b=>b.id===hall&&b.type==='townhall'&&b.team===0&&b.hp>0&&g.finished(b));if(!hb)return{ok:false,reason:'Not a standing hall of yours'};
 const draft=Object.assign(Object.create(Object.getPrototypeOf(g)),g) as Game;
 draft.state=structuredClone(g.state);draft.workBoard=new WorkBoard();draft.onSfx=()=>{};
 let team:number|null;
 try{team=foundSocietyFromBreakaway(draft,hall,{player:true});}catch(e){return{ok:false,reason:e instanceof Error?e.message:'The hall could not be handed over'};}
 if(team===null)return{ok:false,reason:'Paid work, custody or a busy resident would be split; the hall stays attached and asks again at the next review'};
 try{settleParting(draft,hall,team,how);validateGameSave(gameSnapshot(draft));}
 catch(e){return{ok:false,reason:`The new society would not save cleanly (${e instanceof Error?e.message.slice(0,160):'invalid'}); the hall stays attached`};}
 g.commitCommunityState(draft.state);
 return{ok:true,team};
}
