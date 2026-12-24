/**
 * Civ vigour (design section 4.1): a 0..1 blend of measures the society review already takes
 * (food seconds, people against housing, unrest, war weariness, legitimacy, halls lost). Pure: the
 * inputs are plain numbers (civs/measure.ts reads them from a live Game); nothing new is simulated.
 * Each term is a named stress with a weight, so every cause line maps to one measured input.
 */
const c01=(v:number)=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));

export type VigourInputs={
 /** seconds the food reserve lasts (settlement.ts reserveSeconds) */foodSeconds:number;
 /** residents / housing cap */housing:number;
 /** unrest 0..100 (rulersRuntime unrestOf) */unrest:number;
 /** war weariness 0..100 */weariness:number;
 /** legitimacy 0..100 (societyRuntime legitimacyOf) */legitimacy:number;
 /** finished halls now, and the most it ever held */halls:number;peakHalls:number;
 /** living people */pop:number};
export const VIGOUR_TERMS=['food','housing','unrest','weariness','legitimacy','halls'] as const;
export type VigourTerm=typeof VIGOUR_TERMS[number];
export const VIGOUR_RULES={version:1,
 weights:{food:.24,housing:.08,unrest:.2,weariness:.14,legitimacy:.14,halls:.2} as Record<VigourTerm,number>,
 /** stress is amplified before it is taken from 1, so two serious troubles together are enough to fail */gain:1.8,
 foodFloorSeconds:600,legitimacyFloor:60,minimumCauseShare:.04,trendScale:4} as const;

export type VigourTermReading={term:VigourTerm;/** 0..1 stress */stress:number;/** weight * stress * gain: points of vigour lost */cost:number;text:string};
export type VigourReading={vigour:number;terms:VigourTermReading[];/** top three, largest cost first, only those that matter */causes:string[]};

/** Stress 0..1 for each term, from plain numbers. */
export function stressOf(i:VigourInputs):Record<VigourTerm,number>{
 const R=VIGOUR_RULES,lost=Math.max(0,i.peakHalls-i.halls);
 return {
  food:c01(1-i.foodSeconds/R.foodFloorSeconds),
  housing:c01((i.housing-.85)/.3),
  unrest:c01((i.unrest-15)/70),
  weariness:c01(i.weariness/100),
  legitimacy:c01((R.legitimacyFloor-i.legitimacy)/50),
  halls:c01(1.5*lost/Math.max(1,i.peakHalls)),
 };
}
const TEXT:Record<VigourTerm,(i:VigourInputs)=>string>={
 food:i=>`food reserve of ${Math.max(0,Math.round(i.foodSeconds))} s`,
 housing:i=>`${Math.round(i.housing*100)}% of housing filled`,
 unrest:i=>`unrest at ${Math.round(i.unrest)}`,
 weariness:i=>`war weariness at ${Math.round(i.weariness)}`,
 legitimacy:i=>`legitimacy at ${Math.round(i.legitimacy)}`,
 halls:i=>`${Math.max(0,i.peakHalls-i.halls)} of ${i.peakHalls} halls lost`,
};
export function vigourOf(i:VigourInputs):VigourReading{
 const R=VIGOUR_RULES,s=stressOf(i);
 const terms:VigourTermReading[]=VIGOUR_TERMS.map(t=>({term:t,stress:s[t],cost:R.weights[t]*s[t]*R.gain,text:TEXT[t](i)}));
 const vigour=i.pop<=0?0:c01(1-terms.reduce((n,t)=>n+t.cost,0));
 const causes=terms.filter(t=>t.cost>=R.minimumCauseShare).sort((a,b)=>b.cost-a.cost||VIGOUR_TERMS.indexOf(a.term)-VIGOUR_TERMS.indexOf(b.term)).slice(0,3).map(t=>t.text);
 if(i.pop<=0)causes.unshift('no living people');
 return {vigour,terms,causes:causes.slice(0,3)};
}
/** Smoothed change per review, -1..1: half the old trend plus half the scaled latest move. */
export const trendOf=(old:number,prev:number,next:number)=>Math.max(-1,Math.min(1,.5*old+.5*(next-prev)*VIGOUR_RULES.trendScale));
