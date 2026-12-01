/**
 * Civ phases (design section 4.1): arriving, rising, settled, declining, collapsed.
 * One step per review, with hysteresis on every threshold (the same pattern as stageStep in breakaways.ts).
 * Pure: a record plus measured inputs in, a new record out. The runtime that applies the effects of a phase is package C2.
 */
import type {CivPhase,CivRecord,CivOrigin,CivsState} from './schema';
import {vigourOf,trendOf,type VigourInputs} from './vigour';

export const PHASE_RULES={version:1,
 /** seconds a new people stays 'arriving' before its first review decides rising or settled */arriveSeconds:300,
 /** settled -> declining below this; declining -> settled at or above downReturn (the gap is the hysteresis) */declineBelow:.45,recoverAt:.55,
 /** declining -> collapsed below this, or at once with no living people */collapseBelow:.12,
 /** settled -> rising at or above this with a non-negative trend; rising -> settled below fallBack */riseAt:.85,fallBack:.75,
} as const;
export const PHASE_LABEL:Record<CivPhase,string>={arriving:'newly arrived',rising:'rising',settled:'settled',declining:'declining',collapsed:'fallen'};

export type PhaseContext={sinceSeconds:number;dead?:boolean};
/** One step at most. 'collapsed' is terminal (a new people takes the slot; the record is replaced, not revived). */
export function stepPhase(cur:CivPhase,vigour:number,trend:number,ctx:PhaseContext):CivPhase{
 const R=PHASE_RULES;
 if(cur==='collapsed')return cur;
 if(ctx.dead)return cur==='declining'?'collapsed':'declining';
 switch(cur){
  case 'arriving':return ctx.sinceSeconds<R.arriveSeconds?cur:vigour>=R.riseAt&&trend>=0?'rising':'settled';
  case 'rising':return vigour<R.fallBack?'settled':cur;
  case 'settled':return vigour<R.declineBelow?'declining':vigour>=R.riseAt&&trend>=0?'rising':cur;
  case 'declining':return vigour<R.collapseBelow?'collapsed':vigour>=R.recoverAt?'settled':cur;
 }
}
/** Reviews one record against measured inputs. Never mutates; the caller stores the result. */
export function reviewCiv(rec:CivRecord,inputs:VigourInputs,time:number,dead=false):CivRecord{
 const r=vigourOf(inputs),since=rec.phaseSince??rec.since;
 const trend=trendOf(rec.trend,rec.vigour,r.vigour);
 const phase=stepPhase(rec.phase,r.vigour,trend,{sinceSeconds:Math.max(0,time-since),dead:dead||inputs.pop<=0});
 const peak=Math.max(rec.peakHalls??0,inputs.halls,inputs.peakHalls);
 return {...rec,phase,vigour:r.vigour,trend,causes:r.causes,halls:inputs.halls,peakHalls:peak,phaseSince:phase===rec.phase?rec.phaseSince:time};
}
/** Finds or opens the record for a society. Mutates civs (the caller owns the state). */
export function ensureRecord(civs:CivsState,team:number,time:number,origin:CivOrigin='native',arrivalId?:number):CivRecord{
 let rec=civs.records.find(r=>r.team===team);
 if(rec)return rec;
 rec={team,phase:origin==='outland'?'arriving':'settled',vigour:.7,trend:0,causes:[],since:time,origin,phaseSince:time};
 if(arrivalId!==undefined)rec.arrivalId=arrivalId;
 civs.records.push(rec);return rec;
}
/** Section 4.2: a badly ruled people fails to pull out. Weight on the 'recover' plan, 0.25..1, from legitimacy 0..100. */
export const recoverWeight=(legitimacy:number)=>Math.max(.25,Math.min(1,.25+.75*Math.max(0,Math.min(100,legitimacy))/70));
/** The council sheet line: a coarse label and the leading causes. */
export function civLine(name:string,rec:Pick<CivRecord,'phase'|'causes'>){
 const head=`${name} are ${PHASE_LABEL[rec.phase]}`;
 return rec.phase==='declining'||rec.phase==='collapsed'?(rec.causes.length?`${head}: ${rec.causes.join(', ')}`:head):head;
}
