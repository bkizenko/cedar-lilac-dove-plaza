/**
 * Administrative capacity and hearth capacity (DESIGN-languages-civs-settlements.md sections 5.2 overstretch and 6.3). Pure.
 * Administrative capacity = 2 + seated governors + 1 with the law code policy. Every tracked hall beyond it costs EVERY hall 6 points, to -24.
 */
import {CHARTER_DEFS,isTracked} from './charters';
import type {Charter} from './schema';

export const OVERSTRETCH_RULES={base:2,perHall:6,cap:24} as const;
export const adminCapacity=(seatedGovernors:number,lawCode:boolean):number=>OVERSTRETCH_RULES.base+Math.max(0,Math.floor(seatedGovernors))+(lawCode?1:0);
export type HallCount={charter:Charter;residents:number};
/** How many halls the realm's administration has to carry: tracked halls weighted by charter (a chartered town counts half). Capital excluded by the caller. */
export function hallLoad(halls:readonly HallCount[]):number{
 let n=0;for(const h of halls)if(isTracked(h.charter,h.residents))n+=CHARTER_DEFS[h.charter].overstretchWeight;return n;
}
/** Halls beyond capacity, in whole halls rounded up so half a hall of load past the line still counts as a step. */
export const hallsBeyond=(load:number,capacity:number):number=>Math.max(0,Math.ceil(load-capacity-1e-9));
/** The pull (0 to -24) every full-weight hall feels. A chartered town feels half of it. */
export function overstretchPull(load:number,capacity:number,charter:Charter):number{
 const full=Math.min(OVERSTRETCH_RULES.cap,OVERSTRETCH_RULES.perHall*hallsBeyond(load,capacity));
 return 0-Math.round(full*CHARTER_DEFS[charter].overstretchWeight*10)/10;
}

/** Hearth capacity (6.3): a hall's residents are capped by the housing in its territory up to a ceiling that starts at 24. [UNVERIFIED tuning] */
export const HEARTH_RULES={baseCeiling:24,perImprovement:2,perGovernmentTier:2,maxCeiling:48} as const;
export const hearthCeiling=(improvements:number,governmentTier:number):number=>
 Math.min(HEARTH_RULES.maxCeiling,HEARTH_RULES.baseCeiling+HEARTH_RULES.perImprovement*Math.max(0,improvements)+HEARTH_RULES.perGovernmentTier*Math.max(0,governmentTier));
export const hearthCapacity=(housing:number,ceiling:number):number=>Math.max(0,Math.min(Math.floor(housing),Math.floor(ceiling)));
export const isCrowded=(residents:number,capacity:number):boolean=>residents>=capacity&&capacity>0;
