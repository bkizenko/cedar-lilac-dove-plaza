/**
 * Arrivals from beyond the edge (design section 4.4): scheduling and kinds. Pure; no Game, no clock, no Math.random.
 * A check runs once per season. An arrival needs a free society slot AND open land, a seeded roll passes, and the people
 * land at least one season after a rumour is written (rumours.ts). The roll weight rises with open land, so empty
 * country draws newcomers. All numbers are tuning starting values.
 */
import {hash32,makeRng,weighted,pick,clamp01} from '../rulerCore';
import type {MotiveId} from '../motives/index';
import {ARRIVAL_KINDS,RUMOUR_SIDES,CIVS_LIMITS,type ArrivalKind,type CivsState,type Rumour,type RumourSide} from './schema';

export const ARRIVAL_RULES={version:1,
 /** seconds per season (a game year is 1800 s: four seasons) */seasonSeconds:450,
 /** society slots, as factions.ts and societyBreakaway.ts (maxSocieties) */slotCap:8,/** a map can hold this many peoples when the player lands them by hand (land is marked with one byte a cell) */handCap:200,
 /** a dead society's slot is free only after this long */graceSeconds:1800,
 /** open land (0..1) below which nobody comes */minOpenLand:.2,
 baseChance:.04,landChance:.4,
 /** pending rumours at once */maxPending:1} as const;

export type ArrivalInputs={seed:number;time:number;
 /** society slots free right now: use freeSlots() */freeSlots:number;
 /** unclaimed room that passes the real hall placement test, 0..1 */openLand:number;
 coastal?:boolean;
 /** 0..1: a rival frontier is contested or thinly held */frontierContest?:number;
 /** 0..1: bad years on the land (drives land seekers) */famine?:number;
 /** a society with a known claim against a known rival exists (exiles) */exileClaim?:boolean};

/** Free slots: unfilled indices up to the cap, plus dead societies past their grace window. */
export const freeSlots=(societies:number,deadPastGrace:number,cap:number=ARRIVAL_RULES.slotCap)=>Math.max(0,cap-societies)+Math.max(0,deadPastGrace);
export const seasonOf=(time:number)=>Math.floor(Math.max(0,time)/ARRIVAL_RULES.seasonSeconds);
/** Probability a given season check passes. 0 with no free slot or too little open land. */
export function arrivalChance(i:Pick<ArrivalInputs,'freeSlots'|'openLand'>):number{
 const R=ARRIVAL_RULES;if(i.freeSlots<=0||i.openLand<R.minOpenLand)return 0;
 return clamp01(R.baseChance+R.landChance*clamp01(i.openLand));
}
/** The deterministic roll for (seed, arrivals so far, season): same inputs, same schedule. */
export const arrivalRoll=(seed:number,count:number,season:number)=>makeRng(hash32(seed,'civs:arrival',count,season))();

export type ArrivalDef={kind:ArrivalKind;label:string;motives:readonly MotiveId[];behaviour:string;options:string};
export const ARRIVAL_DEFS:Readonly<Record<ArrivalKind,ArrivalDef>>={
 landSeekers:{kind:'landSeekers',label:'Land seekers',motives:['land','famine'],behaviour:'families who ask for or take open land; peaceful if received',options:'grant land, host them, or refuse'},
 tradersPost:{kind:'tradersPost',label:'Traders\' post',motives:['metal','port'],behaviour:'a small post at a harbour or on a route; wants a specific good',options:'grant a quarter beside your hall, tax it, or refuse'},
 exiles:{kind:'exiles',label:'Exiles',motives:['exile'],behaviour:'a defeated house with a claim against a known rival',options:'shelter them, or send them on'},
 seaRaiders:{kind:'seaRaiders',label:'Raiders by sea',motives:['prestige'],behaviour:'hit the richest undefended coast, then may settle',options:'fight, pay off, or hire'},
 veteransColony:{kind:'veteransColony',label:'Veterans\' colony',motives:['defence'],behaviour:'plant a fortified hall on a contested frontier',options:'dispute the claim through the frontier messages'},
};
/** Relative weights of each kind for this world right now (never negative; zero where the kind cannot happen). */
export function kindWeights(i:ArrivalInputs):[ArrivalKind,number][]{
 const land=clamp01(i.openLand),contest=clamp01(i.frontierContest??0),famine=clamp01(i.famine??0);
 return [
  ['landSeekers',.5+.8*land+.6*famine],
  ['tradersPost',i.coastal?.5+.3*land:.15],
  ['exiles',i.exileClaim?.6:0],
  ['seaRaiders',i.coastal?.35:0],
  ['veteransColony',.15+1.2*contest],
 ];
}
export type ArrivalPlan={kind:ArrivalKind;motive:MotiveId;side:RumourSide;/** landing is this long after the rumour */leadSeconds:number};
/** Chooses who comes, from which side, and why. Pure function of seed, the arrival id and the inputs. */
export function planArrival(i:ArrivalInputs,id:number):ArrivalPlan{
 const r=makeRng(hash32(i.seed,'civs:plan',id)),kind=weighted(r,kindWeights(i).filter(([,w])=>w>0) as [ArrivalKind,number][]);
 const def=ARRIVAL_DEFS[kind];
 const motive=kind==='landSeekers'&&(i.famine??0)>.5?'famine':pick(r,def.motives);
 return {kind,motive,side:pick(r,RUMOUR_SIDES),leadSeconds:ARRIVAL_RULES.seasonSeconds*(1+Math.floor(r()*2))};
}
/** Landed or long-stale rumours leave the record (cap CIVS_LIMITS.rumours). */
export function pendingRumours(civs:CivsState,time:number){return civs.rumours.filter(r=>r.lands>=time);}

/**
 * The season check. Mutates civs (the caller owns it): on success writes ONE rumour and returns it.
 * Returns null when a rumour is already pending, nothing can come (no free slot / too little open land), or the roll fails.
 * The roll is a pure function of (seed, arrivals so far, season), so calling again within a season with the same inputs
 * gives the same answer; the runtime (C2) calls it once per season and a pending rumour blocks a second.
 */
export function scheduleArrival(civs:CivsState,i:ArrivalInputs,heardFrom?:number):Rumour|null{
 const R=ARRIVAL_RULES;
 if(pendingRumours(civs,i.time).length>=R.maxPending||civs.rumours.length>=CIVS_LIMITS.rumours)return null;
 const chance=arrivalChance(i);if(chance<=0)return null;
 if(arrivalRoll(i.seed,civs.arrivals+civs.rumours.length,seasonOf(i.time))>=chance)return null;
 const id=civs.nextId++,plan=planArrival(i,id);
 const rumour:Rumour={id,at:i.time,side:plan.side,kind:plan.kind,lands:i.time+Math.max(R.seasonSeconds,plan.leadSeconds)};
 if(heardFrom!==undefined)rumour.heardFrom=heardFrom;
 civs.rumours.push(rumour);return rumour;
}
/** Rumours whose landing time has come. A landing is only ever one of these: nothing lands without its rumour. */
export const dueLandings=(civs:CivsState,time:number)=>civs.rumours.filter(r=>r.lands<=time).sort((a,b)=>a.lands-b.lands||a.id-b.id);
/** Removes the rumour and counts the arrival. Returns the arrival id (the rumour id), or null if it was not pending. */
export function consumeArrival(civs:CivsState,rumourId:number):number|null{
 const at=civs.rumours.findIndex(r=>r.id===rumourId);if(at<0)return null;
 civs.rumours.splice(at,1);civs.arrivals++;return rumourId;
}
