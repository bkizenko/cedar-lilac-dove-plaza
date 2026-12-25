/**
 * Civs save schema (claude/DESIGN-languages-civs-settlements.md section 4.1: civ life cycle, rumours and arrivals from beyond the map).
 * Package C1: the full record and its repair rules. No runtime behaviour lives here.
 *
 * state.civs is optional: absent means the feature is off and today's behaviour applies.
 * The sanitizer repairs or drops; it never rejects a save.
 */
import type {GameState} from '../types';
import {repairAbroad} from './abroad';
import {MOTIVE_IDS,type MotiveId} from '../motives/index';

export const CIV_PHASES=['arriving','rising','settled','declining','collapsed'] as const;
export type CivPhase=typeof CIV_PHASES[number];
export const CIV_ORIGINS=['native','breakaway','successor','outland'] as const;
export type CivOrigin=typeof CIV_ORIGINS[number];
/** Section 4.4 arrival table: who comes from beyond the edge. */
export const ARRIVAL_KINDS=['landSeekers','tradersPost','exiles','seaRaiders','veteransColony'] as const;
export type ArrivalKind=typeof ARRIVAL_KINDS[number];
export const RUMOUR_SIDES=['n','e','s','w'] as const;
export type RumourSide=typeof RUMOUR_SIDES[number];

export type CivRecord={team:number;phase:CivPhase;vigour:number;trend:number;
 /** top three measured terms behind the current vigour, each a short sentence */
 causes:string[];
 since:number;origin:CivOrigin;arrivalId?:number;motive?:MotiveId;
 /** C1 additions (optional): when the current phase began, and the hall counts the vigour term "halls lost" reads */
 phaseSince?:number;halls?:number;peakHalls?:number;
 /** C2 additions (optional): the arrival kind of an outland people, and the player's open or answered offer for it */
 kind?:ArrivalKind;offer?:CivOffer};
/** C2: the decision put to the player when a people lands. until = when it lapses unanswered; answer = the option taken
 * ('none' when it lapsed); claim = for exiles, the society they hold a claim against. */
export type CivOffer={until:number;answer?:string;claim?:number};
export type Rumour={id:number;at:number;side:RumourSide;kind:ArrivalKind;
 /** game time the people land; always at least one season after the rumour was written */
 lands:number;heardFrom?:number;/** how many set out, and what drove them (abroad.ts) */people?:number;why?:'hunger'|'war'|'crowding'|'riches'};
export type CivsState={version:1;records:CivRecord[];rumours:Rumour[];arrivals:number;nextId:number;
 /** C2 (optional): society slots whose reset could not be proven clean (decision D5 fallback b): never reused */
 noReuse?:number[];
 /** the countries past the edge of the map (abroad.ts) */abroad?:import('./abroad').Abroad};

export const CIVS_LIMITS={records:64,rumours:8,causes:3,causeChars:140} as const;
export function emptyCivsState():CivsState{return{version:1,records:[],rumours:[],arrivals:0,nextId:1};}

const fin=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
const c01=(v:number)=>Math.max(0,Math.min(1,v));
const isObj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const nat=(v:unknown,max=1e9):number|undefined=>fin(v)&&v>=0?Math.min(max,Math.floor(v)):undefined;

function repairRecord(raw:unknown,teams:number,time:number):CivRecord|null{
 if(!isObj(raw))return null;
 const team=raw.team;if(!Number.isInteger(team)||(team as number)<0||(team as number)>=teams||team===3)return null;
 const phase=(CIV_PHASES as readonly unknown[]).includes(raw.phase)?raw.phase as CivPhase:'settled';
 const origin=(CIV_ORIGINS as readonly unknown[]).includes(raw.origin)?raw.origin as CivOrigin:'native';
 const causes=Array.isArray(raw.causes)?raw.causes.filter((c):c is string=>typeof c==='string'&&c.length>0).slice(0,CIVS_LIMITS.causes).map(c=>c.slice(0,CIVS_LIMITS.causeChars)):[];
 const rec:CivRecord={team:team as number,phase,vigour:fin(raw.vigour)?c01(raw.vigour):.5,trend:fin(raw.trend)?Math.max(-1,Math.min(1,raw.trend)):0,causes,
  since:fin(raw.since)?Math.max(0,Math.min(time,raw.since)):0,origin};
 const arr=nat(raw.arrivalId);if(arr!==undefined)rec.arrivalId=arr;
 if((MOTIVE_IDS as readonly unknown[]).includes(raw.motive))rec.motive=raw.motive as MotiveId;
 if(fin(raw.phaseSince))rec.phaseSince=Math.max(0,Math.min(time,raw.phaseSince));
 const h=nat(raw.halls,64),p=nat(raw.peakHalls,64);if(h!==undefined)rec.halls=h;if(p!==undefined)rec.peakHalls=Math.max(p,h??0);
 if((ARRIVAL_KINDS as readonly unknown[]).includes(raw.kind))rec.kind=raw.kind as ArrivalKind;
 if(isObj(raw.offer)&&fin(raw.offer.until)){const o:CivOffer={until:Math.max(0,raw.offer.until)};
  if(typeof raw.offer.answer==='string'&&raw.offer.answer.length>0)o.answer=raw.offer.answer.slice(0,24);
  const c=nat(raw.offer.claim,200);if(c!==undefined&&c<teams&&c!==3)o.claim=c;rec.offer=o;}
 return rec;
}
function repairRumour(raw:unknown):Rumour|null{
 if(!isObj(raw)||!Number.isInteger(raw.id)||(raw.id as number)<1||!fin(raw.at)||!fin(raw.lands)||raw.at<0)return null;
 if(!(RUMOUR_SIDES as readonly unknown[]).includes(raw.side)||!(ARRIVAL_KINDS as readonly unknown[]).includes(raw.kind))return null;
 const r:Rumour={id:raw.id as number,at:raw.at,side:raw.side as RumourSide,kind:raw.kind as ArrivalKind,lands:Math.max(raw.at,raw.lands)};
 const h=nat(raw.heardFrom,200);if(h!==undefined)r.heardFrom=h;
 const n=nat(raw.people,200);if(n)r.people=n;if(raw.why==='hunger'||raw.why==='war'||raw.why==='crowding'||raw.why==='riches')r.why=raw.why;
 return r;
}

/** Repairs state.civs in a decoded save. A record that is not a version-1 object is dropped (feature off). */
export function sanitizeCivsState(s:GameState){
 const raw=(s as {civs?:unknown}).civs;if(raw===undefined)return;
 if(!isObj(raw)||raw.version!==1){delete (s as {civs?:unknown}).civs;return;}
 const teams=Array.isArray(s.tribes)?s.tribes.length:0,time=fin(s.time)?s.time:0;
 const records:CivRecord[]=[],seen=new Set<number>();
 if(Array.isArray(raw.records))for(const r of raw.records){
  const rec=repairRecord(r,teams,time);if(!rec||seen.has(rec.team)||records.length>=CIVS_LIMITS.records)continue;
  seen.add(rec.team);records.push(rec);
 }
 const rumours:Rumour[]=[],ids=new Set<number>();
 if(Array.isArray(raw.rumours))for(const r of raw.rumours){
  const m=repairRumour(r);if(!m||ids.has(m.id)||rumours.length>=CIVS_LIMITS.rumours)continue;
  ids.add(m.id);rumours.push(m);
 }
 let maxId=0;for(const m of rumours)maxId=Math.max(maxId,m.id);
 for(const r of records)if(r.arrivalId!==undefined)maxId=Math.max(maxId,r.arrivalId);
 const arrivals=nat(raw.arrivals)??0,nextId=Math.max(nat(raw.nextId)??1,maxId+1,1);
 const out:CivsState={version:1,records,rumours,arrivals,nextId};
 if(Array.isArray(raw.noReuse)){const nr=[...new Set(raw.noReuse.filter((t):t is number=>Number.isInteger(t)&&(t as number)>0&&(t as number)<200&&t!==3))].slice(0,64);if(nr.length)out.noReuse=nr;}
 const ab=repairAbroad(raw.abroad);if(ab)out.abroad=ab;
 (s as {civs?:CivsState}).civs=out;
}
