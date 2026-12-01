/**
 * Stage effects (DESIGN-languages-civs-settlements.md section 5.4). Every effect is shown on the hall panel through stageEffects().
 *   loyal       none
 *   restive     levy deliveries go one step lighter; residents refuse a call-up away from home (refusesCallUp)
 *   autonomous  runs itself under its own steward (realm policy, when state.realm exists); new building orders from the player
 *               inside its reach are refused with the stated reason (settlementsBuildRefusal); the levy stops (a tributary pays light)
 *   breakaway   a decision report with an expiry (decisions.ts)
 * Inert when state.settlements is absent.
 */
import type {Game} from '../sim';
import type {Unit} from '../types';
import type {Stage} from '../breakaways';
import {effectiveLevy} from './charters';
import {PROJECT_RULES} from './project';
import type {HallRecord} from './schema';

export const EFFECT_RULES={reachMeters:PROJECT_RULES.claimReachMeters,callUpHomeMeters:90} as const;
const LEVY_NAMES=['no','light','normal','heavy'] as const;

/** The levy step that actually goes out: the charter-limited setting, one step lighter when restive, none at autonomous or worse
 * (a hall that accepted tribute pays a light levy while autonomous), none while it is becoming a daughter city. */
export function levyStep(rec:HallRecord):0|1|2|3{
 if(rec.intent==='daughter')return 0;
 const base=effectiveLevy(rec.charter,rec.levy);
 if(rec.stage==='loyal')return base;
 if(rec.stage==='restive')return Math.max(0,base-1) as 0|1|2;
 if(rec.stage==='autonomous'&&rec.resolution==='tributary')return Math.min(1,Math.max(1,base)) as 1;
 return 0;
}
/** Lines for the hall panel: what the current stage does. */
export function stageEffects(rec:HallRecord):string[]{
 const set=effectiveLevy(rec.charter,rec.levy),out=levyStep(rec);
 switch(rec.stage as Stage){
  case 'loyal':return [];
  case 'restive':return [set>0?`Levy deliveries go one step lighter (${LEVY_NAMES[out]} instead of ${LEVY_NAMES[set]})`:'Levy deliveries would go one step lighter','Residents refuse a call-up away from home'];
  case 'autonomous':return ['Runs itself under its own steward','New building orders from you here are refused',rec.resolution==='tributary'?'Pays a light levy as tribute':'The levy has stopped'];
  case 'breakaway':return ['Has broken away: answer the decision before it expires','The levy has stopped','New building orders from you here are refused'];
 }
 return [];
}
const finishedHall=(g:Game,id:number)=>g.state.buildings.find(b=>b.id===id&&b.type==='townhall'&&b.team===0&&b.hp>0&&g.finished(b));
/** Placement guard: a player building inside the reach of an autonomous or broken-away hall is refused with the reason. Cheap (a loop over records). */
export function settlementsBuildRefusal(g:Game,x:number,z:number):string|null{
 const st=g.state.settlements;if(!st)return null;
 for(const r of st.halls){
  if(r.stage!=='autonomous'&&r.stage!=='breakaway')continue;
  const h=finishedHall(g,r.hall);if(!h||Math.hypot(h.x-x,h.z-z)>EFFECT_RULES.reachMeters)continue;
  const name=g.state.communities?.find(c=>c.hall===r.hall)?.name??'This hall';
  return r.stage==='autonomous'?`${name} acts on its own authority and refuses new building orders from the capital`:`${name} has broken away; it takes no orders until you answer it`;
 }
 return null;
}
/** A resident of a restive (or worse) hall refuses a call-up that would take them away from home (beyond callUpHomeMeters of their hall).
 * Exported for the call-up paths; returns the reason, or null when the call-up stands. */
export function refusesCallUp(g:Game,u:Unit,destination?:{x:number;z:number}):string|null{
 const st=g.state.settlements;if(!st||u.team!==0||u.homeHall===undefined)return null;
 const r=st.halls.find(h=>h.hall===u.homeHall);if(!r||r.stage==='loyal')return null;
 const h=finishedHall(g,r.hall);if(!h)return null;
 if(destination&&Math.hypot(destination.x-h.x,destination.z-h.z)<=EFFECT_RULES.callUpHomeMeters)return null;
 return 'This hall is restive: its people will not answer a call-up away from home';
}
