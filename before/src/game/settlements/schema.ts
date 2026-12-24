import {xpCap} from '../skills';
import {cleanHallFoodFlow} from './economy';
/**
 * Settlements save schema (claude/DESIGN-languages-civs-settlements.md section 5.1: per-hall Allegiance, charters, terms).
 *
 * state.settlements is optional: absent means the feature is off and today's behaviour applies.
 * The sanitizer repairs or drops; it never rejects a save. Daughter-city halls are never tracked, so they are dropped.
 */
import type {GameState} from '../types';
import {STAGES,type Stage} from '../breakaways';
import {MOTIVE_IDS,type MotiveId} from '../motives/index';
import {sanitizeIncentives,type IncentiveFields} from './incentivesState';

export const CHARTERS=['colony','town','outpost','daughter'] as const;
export type Charter=typeof CHARTERS[number];
/** Pulls first (section 5.2 table one), then holds (table two), then the frontier term (Boris 21:57). */
export const TERM_IDS=['distance','overstretch','size','feedsItself','levy','neglect','strangers','ambitiousGovernor','courted','oldQuarrel',
 'governor','garrison','link','kinSeat','aid','leaderCame','sharedWorks','commonThreat','legitimacy','charter','frontier'] as const;
export type TermId=typeof TERM_IDS[number];
/** Inclusive [min,max] in allegiance points for every term. Negative = pulls away, positive = holds. */
export const TERM_RANGES:Record<TermId,readonly [number,number]>={
 distance:[-20,0],overstretch:[-24,0],size:[-12,0],feedsItself:[-8,0],levy:[-18,0],neglect:[-15,0],strangers:[-12,0],ambitiousGovernor:[-10,0],courted:[-10,0],oldQuarrel:[-10,0],
 governor:[0,15],garrison:[0,10],link:[0,12],kinSeat:[0,8],aid:[0,10],leaderCame:[0,6],sharedWorks:[0,8],commonThreat:[0,8],legitimacy:[0,12],charter:[0,10],
 frontier:[-6,6]};
export type TermValue={id:TermId;value:number};
export type HallRecord={hall:number;charter:Charter;foundedAt:number;motive:MotiveId;
 levy:0|1|2|3;                       // none, light, normal, heavy
 allegiance:number;stage:Stage;      // Stage from breakaways.ts
 terms:TermValue[];                  // last computed, for the UI
 routeMetres:number;routeRev:number; // walking-cost distance to the capital, cached
 aidAt?:number;visitAt?:number;coercedAt?:number;kinSeat?:number;speciality?:string;
 decision?:{reportId:number;expiresAt:number};
 /** S2 runtime fields, all optional (absent on S1 records and old saves). */
 reviewedAt?:number;levyAt?:number;aidGoods?:number;
 /** Start of a continuous period at zero allegiance, saved across reloads. */zeroSince?:number;
 taxGood?:'wood'|'stone';musterAt?:number;musterCount?:number;
 /** 'tributary': the hall governs itself and pays a light levy (accepted tribute) */resolution?:'tributary';
 /** the coercion contest resolves at the first review after this time */conflictUntil?:number;
 /** the hall is leaving; the executor refused (split custody) and retries at the next review */secede?:Parting;
 /** founded to become a daughter city once enough free residents live there: not tracked, not counted */intent?:'daughter'};
/** How a hall parted from the player: recognised (friendly), expired (wary), coerceFailed (hostile), daughter (a daughter city, friendliest). */
export const PARTINGS=['recognised','expired','coerceFailed','daughter'] as const;
export type Parting=typeof PARTINGS[number];
/** A real carrier on the road with levy (hall -> capital) or aid (capital -> hall). Goods ride on the unit (carry/carryType). */
export type HallJourney={id:number;kind:'levy'|'aid';hall:number;unitId:number;good:'wood'|'stone';amount:number;to:number;at:number;nodeId?:number};
export type DepartedHall={hall:number;team:number;how:Parting;at:number};
export type SettlementsState={version:1;capital:number;halls:HallRecord[];nextReviewIndex:number;
 /** Bounded unsolicited household recovery; old saves may omit this. */nextRepopulationAt?:number;
 /** S2: carriers on the road (at most MAX_JOURNEYS) */journeys?:HallJourney[];
 /** S2: halls that left and the society each became (last MAX_DEPARTED) */departed?:DepartedHall[]}&IncentiveFields;
export const MAX_JOURNEYS=32,MAX_DEPARTED=32;
export const MAX_HALL_RECORDS=64;

export function emptySettlementsState():SettlementsState{return{version:1,capital:-1,halls:[],nextReviewIndex:0};}

const fin=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x);
const int=(x:unknown):x is number=>typeof x==='number'&&Number.isInteger(x);
const clampTo=(x:number,lo:number,hi:number)=>x<lo?lo:x>hi?hi:x;

/** One raw hall record repaired, or null when it cannot be trusted (not an object, no integer hall id, a daughter city). */
export function sanitizeHallRecord(raw:unknown):HallRecord|null{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const r=raw as Record<string,unknown>;if(!int(r.hall)||r.hall<0)return null;
 if(!(CHARTERS as readonly string[]).includes(r.charter as string)||r.charter==='daughter')return null;
 const levy=int(r.levy)?clampTo(r.levy,0,3) as 0|1|2|3:0;
 const out:HallRecord={hall:r.hall,charter:r.charter as Charter,foundedAt:fin(r.foundedAt)?Math.max(0,r.foundedAt):0,
  motive:(MOTIVE_IDS as readonly string[]).includes(r.motive as string)?r.motive as MotiveId:'land',levy,
  allegiance:fin(r.allegiance)?clampTo(r.allegiance,0,100):60,stage:(STAGES as readonly string[]).includes(r.stage as string)?r.stage as Stage:'loyal',
  terms:[],routeMetres:fin(r.routeMetres)?Math.max(0,r.routeMetres):0,routeRev:int(r.routeRev)&&r.routeRev>=0?r.routeRev:0};
 if(Array.isArray(r.terms)){const seen=new Set<string>();
  for(const t of r.terms){const x=t as Record<string,unknown>;if(!x||typeof x!=='object'||!(TERM_IDS as readonly string[]).includes(x.id as string)||!fin(x.value)||seen.has(x.id as string))continue;
   seen.add(x.id as string);const [lo,hi]=TERM_RANGES[x.id as TermId];out.terms.push({id:x.id as TermId,value:clampTo(x.value,lo,hi)});}}
 for(const k of ['aidAt','visitAt','coercedAt'] as const)if(fin(r[k]))out[k]=r[k] as number;
 if(int(r.kinSeat)&&r.kinSeat>=0)out.kinSeat=r.kinSeat;
 if(typeof r.speciality==='string'&&r.speciality.length>0&&r.speciality.length<=32)out.speciality=r.speciality;
 const d=r.decision as Record<string,unknown>|undefined;if(d&&typeof d==='object'&&int(d.reportId)&&fin(d.expiresAt))out.decision={reportId:d.reportId,expiresAt:d.expiresAt};
 for(const k of ['reviewedAt','levyAt','conflictUntil','zeroSince'] as const)if(fin(r[k]))out[k]=r[k] as number;
 if(r.taxGood==='wood'||r.taxGood==='stone')out.taxGood=r.taxGood;
 if(fin(r.musterAt)&&r.musterAt>=0&&int(r.musterCount)&&r.musterCount>=1&&r.musterCount<=3){out.musterAt=r.musterAt;out.musterCount=r.musterCount;}
 if(fin(r.aidGoods)&&r.aidGoods>0)out.aidGoods=Math.min(1000,r.aidGoods);
 if(r.resolution==='tributary')out.resolution='tributary';
 if((PARTINGS as readonly string[]).includes(r.secede as string))out.secede=r.secede as Parting;
 if(r.intent==='daughter')out.intent='daughter';
 return out;
}

/** Repairs state.settlements in a decoded save. A record that is not a version-1 object is dropped (feature off); fields inside are repaired. */
/** Halls also exist in villages founded before settlement politics. Clean
 * optional local practice there too, without creating records or ranks. */
export const SETTLEMENT_CRAFTS=['pottery','weaving','smithing','tanning','toolmaking','cooking','building'] as const;
export type SettlementPractice=Partial<Record<typeof SETTLEMENT_CRAFTS[number],{xp:number;batches:number}>>;
export function sanitizeSettlementsState(s:GameState){
 for(const b of s.buildings??[]){
  if(!b)continue;
  if(b.localFoodFlow!==undefined){const flow=b.type==='townhall'?cleanHallFoodFlow(b.localFoodFlow,b.team,s.time):undefined;if(flow)b.localFoodFlow=flow;else delete b.localFoodFlow;}
  if(b.localPractice===undefined)continue;
  const clean:SettlementPractice={};
  if(b.type==='townhall')for(const id of SETTLEMENT_CRAFTS){
   const entry=b.localPractice?.[id];
   if(entry&&fin(entry.xp)&&entry.xp>0&&int(entry.batches)&&entry.batches>0)
    clean[id]={xp:Math.min(xpCap(id),entry.xp),batches:Math.min(1e9,entry.batches)};
  }
  if(Object.keys(clean).length)b.localPractice=clean;else delete b.localPractice;
 }
 const raw=(s as {settlements?:unknown}).settlements;if(raw===undefined)return;
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||(raw as {version?:unknown}).version!==1){delete (s as {settlements?:unknown}).settlements;return;}
 const r=raw as Record<string,unknown>,halls:HallRecord[]=[],seen=new Set<number>();
 if(Array.isArray(r.halls))for(const h of r.halls){if(halls.length>=MAX_HALL_RECORDS)break;const x=sanitizeHallRecord(h);if(x&&!seen.has(x.hall)){seen.add(x.hall);halls.push(x);}}
 const capital=int(r.capital)&&r.capital>=0?r.capital:-1;
 const next=int(r.nextReviewIndex)&&r.nextReviewIndex>=0&&r.nextReviewIndex<Math.max(1,halls.length)?r.nextReviewIndex:0;
 const out:SettlementsState={version:1,capital,halls,nextReviewIndex:next};
 if(fin(r.nextRepopulationAt)&&r.nextRepopulationAt>=0)out.nextRepopulationAt=Math.min(s.time+60,r.nextRepopulationAt);
 if(Array.isArray(r.journeys)){const js:HallJourney[]=[],ids=new Set<number>();for(const j of r.journeys){const x=j as Record<string,unknown>;
  if(js.length>=MAX_JOURNEYS)break;if(!x||typeof x!=='object'||!int(x.id)||ids.has(x.id)||(x.kind!=='levy'&&x.kind!=='aid')||!int(x.hall)||!int(x.unitId)||(x.good!=='wood'&&x.good!=='stone')||!fin(x.amount)||x.amount<0||!int(x.to)||!fin(x.at))continue;
  ids.add(x.id);js.push({id:x.id,kind:x.kind,hall:x.hall,unitId:x.unitId,good:x.good,amount:x.amount,to:x.to,at:x.at,...(x.kind==='levy'&&int(x.nodeId)&&x.nodeId>0?{nodeId:x.nodeId}:{})});}
  if(js.length)out.journeys=js;}
 if(Array.isArray(r.departed)){const ds:DepartedHall[]=[];for(const d of r.departed.slice(-MAX_DEPARTED)){const x=d as Record<string,unknown>;
  if(x&&typeof x==='object'&&int(x.hall)&&int(x.team)&&(PARTINGS as readonly string[]).includes(x.how as string)&&fin(x.at))ds.push({hall:x.hall,team:x.team,how:x.how as Parting,at:x.at});}
  if(ds.length)out.departed=ds;}
 sanitizeIncentives(r,out); // S3: parties, unrest shifts, frontier claims, route gaps, hearth offers
 (s as {settlements?:SettlementsState}).settlements=out;
}
