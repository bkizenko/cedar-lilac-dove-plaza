/**
 * Settlements save schema (claude/DESIGN-languages-civs-settlements.md section 5.1: per-hall Allegiance, charters, terms).
 *
 * state.settlements is optional: absent means the feature is off and today's behaviour applies.
 * The sanitizer repairs or drops; it never rejects a save. Daughter-city halls are never tracked, so they are dropped.
 */
import type {GameState} from '../types';
import {STAGES,type Stage} from '../breakaways';
import {MOTIVE_IDS,type MotiveId} from '../motives/index';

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
 decision?:{reportId:number;expiresAt:number}};
export type SettlementsState={version:1;capital:number;halls:HallRecord[];nextReviewIndex:number};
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
 return out;
}

/** Repairs state.settlements in a decoded save. A record that is not a version-1 object is dropped (feature off); fields inside are repaired. */
export function sanitizeSettlementsState(s:GameState){
 const raw=(s as {settlements?:unknown}).settlements;if(raw===undefined)return;
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||(raw as {version?:unknown}).version!==1){delete (s as {settlements?:unknown}).settlements;return;}
 const r=raw as Record<string,unknown>,halls:HallRecord[]=[],seen=new Set<number>();
 if(Array.isArray(r.halls))for(const h of r.halls){if(halls.length>=MAX_HALL_RECORDS)break;const x=sanitizeHallRecord(h);if(x&&!seen.has(x.hall)){seen.add(x.hall);halls.push(x);}}
 const capital=int(r.capital)&&r.capital>=0?r.capital:-1;
 const next=int(r.nextReviewIndex)&&r.nextReviewIndex>=0&&r.nextReviewIndex<Math.max(1,halls.length)?r.nextReviewIndex:0;
 (s as {settlements?:SettlementsState}).settlements={version:1,capital,halls,nextReviewIndex:next};
}
