import {AGE_CHOICES} from './constants';
import {hash32} from './rulerCore';
import {INDUSTRIAL_AGE_CHOICE} from './ladder/industry';
import {ELECTRIC_AGE_CHOICE} from './ladder/electric';
import {FUTURE_CHOICES} from './eras/ages';

/** Seeded age benefits. The five economic and five military age benefits are the same set of effects every game, but each new game deals them to the ages in its own
 * order: which age brings granaries, which brings timber rights, and so on, is rolled from the world seed (separately for the economic and the military path).
 * `state.ageBenefits` holds the two orders for games started after this was added; a save without it keeps the original fixed order (identity), so old saves never change. */
export type AgeBenefitOrder={econ:number[];army:number[]};
export type AgeBenefitState={seed:number;agePicks:('econ'|'army')[];ageBenefits?:AgeBenefitOrder};
const N=AGE_CHOICES.length;
const identity=()=>Array.from({length:N},(_,i)=>i);
/** Deterministic Fisher-Yates over 0..N-1 from the seed and a label. */
function deal(seed:number,label:string):number[]{
 const a=identity();
 for(let i=N-1;i>0;i--){const j=hash32('age-benefit',seed,label,i)%(i+1);[a[i],a[j]]=[a[j],a[i]];}
 return a;
}
export function rollAgeBenefits(seed:number):AgeBenefitOrder{return{econ:deal(seed,'econ'),army:deal(seed,'army')};}
export function validAgeBenefits(v:unknown):boolean{
 if(v===undefined)return true;
 const o=v as AgeBenefitOrder;if(!o||typeof o!=='object')return false;
 const ok=(a:unknown)=>Array.isArray(a)&&a.length===N&&[...a].sort((x:number,y:number)=>x-y).every((x,i)=>x===i);
 return ok(o.econ)&&ok(o.army);
}
/** The effect slot (0..4, the index into AGE_CHOICES) that going into age `ageIndex+1` with `pick` grants in this game. */
export const ageSlotFor=(s:Pick<AgeBenefitState,'ageBenefits'>,ageIndex:number,pick:'econ'|'army')=>s.ageBenefits?.[pick][ageIndex]??ageIndex;
/** True when this game's player holds the benefit with effect slot `slot` on the given path. */
export const ageHas=(s:Pick<AgeBenefitState,'agePicks'|'ageBenefits'>,slot:number,pick:'econ'|'army')=>s.agePicks.some((p,i)=>p===pick&&ageSlotFor(s,i,pick)===slot);
/** Name and hint of the benefit offered for the step into age `ageIndex+1`. */
/** The step into the Industrial Age (ladder E worlds, ageIndex 5) has its own fixed pair: AGE_CHOICES keeps its five seeded slots. */
export const ageChoiceFor=(s:Pick<AgeBenefitState,'ageBenefits'>,ageIndex:number)=>ageIndex>=N+2?FUTURE_CHOICES[Math.min(ageIndex-N-2,FUTURE_CHOICES.length-1)]:ageIndex>=N+1?ELECTRIC_AGE_CHOICE:ageIndex>=N?INDUSTRIAL_AGE_CHOICE:({econ:AGE_CHOICES[ageSlotFor(s,ageIndex,'econ')].econ,army:AGE_CHOICES[ageSlotFor(s,ageIndex,'army')].army});
