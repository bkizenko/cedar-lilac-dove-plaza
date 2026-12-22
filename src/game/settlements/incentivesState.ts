/**
 * Package S3 save fields (DESIGN-languages-civs-settlements.md sections 6.1-6.4). A leaf module: types, the sanitizer and the one read that
 * communities.ts needs (claimBlocksSettlement). Every field is optional on SettlementsState, so S1/S2 saves load unchanged; SAVE_VERSION stays.
 */
import type {GameState} from '../types';
import type {UnrestShift} from '../unrest';
import type {Charter} from './schema';

/** Households that asked leave to found a hearth: land hunger (M3, a crowded hall) or exile (M4, unrest at agitation or worse). */
export type VolunteerParty={id:number;hall:number;motive:'land'|'exile';members:number[];leader:number;reason:string;at:number;expiresAt:number;reportId:number;
 /** A chosen charter waiting for a reachable site or the original settlers. */
 survey?:true;direct?:true;scoutId?:number;attempts?:number;
 approved?:'town'|'colony'|'daughter';manualSite?:boolean;waitingFor?:string;retryAt?:number;
 /** exile: the faction's share of the adults when it asked */share?:number;/** a suggested site for the new hearth */site?:{x:number;z:number}};
/** A player hall or post that stands on a rival frontier (frontiers.ts thresholds). `first`: ours was raised before the rival's. */
export type FrontierClaim={site:number;kind:'hall'|'post';rival:number;x:number;z:number;since:number;strength:number;guards:number;needed:number;
 first:boolean;holds:boolean;thinSince?:number;/** set once the thin claim was pressed (the visible cost) */pressedAt?:number;heldAt?:number;toll?:number;tollAt?:number};
/** Where a caravan carrier turned back for want of shelter (the red gap on the map), and when shelter closed it. */
export type RouteGapMark={key:string;team:number;x:number;z:number;gap:number;at:number;turnedBack:number;closedAt?:number;completed?:number};
export type HearthOffer={hall:number;at:number};
export type IncentiveFields={parties?:VolunteerParty[];nextPartyId?:number;unrestShifts?:UnrestShift[];claims?:FrontierClaim[];gaps?:RouteGapMark[];offers?:HearthOffer[]};
export const INCENTIVE_LIMITS={parties:8,shifts:8,claims:32,gaps:16,offers:16,members:16} as const;
/** A backed claim keeps rivals from founding a hall or post this close to it. */
export const CLAIM_BLOCK_METERS=140;

const fin=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x);
const int=(x:unknown):x is number=>typeof x==='number'&&Number.isInteger(x);
const obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const site=(x:unknown)=>obj(x)&&fin(x.x)&&fin(x.z)?{x:x.x,z:x.z}:undefined;

/** Copies the S3 fields from a raw settlements record into the sanitized one, repairing or dropping each entry. */
export function sanitizeIncentives(r:Record<string,unknown>,out:IncentiveFields){
 if(Array.isArray(r.parties)){const ps:VolunteerParty[]=[],ids=new Set<number>();
  for(const p of r.parties){if(ps.length>=INCENTIVE_LIMITS.parties)break;if(!obj(p)||!int(p.id)||ids.has(p.id)||!int(p.hall)||(p.motive!=='land'&&p.motive!=='exile')||!Array.isArray(p.members)||!int(p.leader)||!fin(p.at)||!fin(p.expiresAt))continue;
   const members=[...new Set(p.members.filter(int))].slice(0,INCENTIVE_LIMITS.members);if(!members.length)continue;ids.add(p.id);
   const q:VolunteerParty={id:p.id,hall:p.hall,motive:p.motive,members,leader:members.includes(p.leader)?p.leader:members[0],reason:typeof p.reason==='string'?p.reason.slice(0,400):'',at:p.at,expiresAt:p.expiresAt,reportId:int(p.reportId)?p.reportId:0};
   if(p.approved==='town'||p.approved==='colony'||p.approved==='daughter'){
    q.approved=p.approved;
    if(p.survey===true&&(p.motive==='land'||p.motive==='exile')&&q.approved==='town'){
     q.survey=true;if(p.direct===true)q.direct=true;
     if(int(p.scoutId)&&members.includes(p.scoutId))q.scoutId=p.scoutId;
     if(int(p.attempts))q.attempts=Math.max(0,Math.min(8,p.attempts));
    }
    if(p.manualSite===true&&site(p.site))q.manualSite=true;
    if(typeof p.waitingFor==='string')q.waitingFor=p.waitingFor.slice(0,240);
    if(fin(p.retryAt))q.retryAt=p.retryAt;
   }
   if(fin(p.share))q.share=Math.max(0,Math.min(1,p.share));const s=site(p.site);if(s)q.site=s;ps.push(q);}
  if(ps.length)out.parties=ps;}
 if(int(r.nextPartyId)&&r.nextPartyId>0)out.nextPartyId=r.nextPartyId;
 if(Array.isArray(r.unrestShifts)){const ss:UnrestShift[]=[];for(const x of r.unrestShifts.slice(-INCENTIVE_LIMITS.shifts))
  if(obj(x)&&int(x.team)&&fin(x.value)&&fin(x.at)&&fin(x.fade)&&x.fade>0)ss.push({team:x.team,value:Math.max(-100,Math.min(100,x.value)),at:x.at,fade:Math.min(36000,x.fade),cause:typeof x.cause==='string'?x.cause.slice(0,80):''});
  if(ss.length)out.unrestShifts=ss;}
 if(Array.isArray(r.claims)){const cs:FrontierClaim[]=[],seen=new Set<number>();for(const x of r.claims){if(cs.length>=INCENTIVE_LIMITS.claims)break;
  if(!obj(x)||!int(x.site)||seen.has(x.site)||(x.kind!=='hall'&&x.kind!=='post')||!int(x.rival)||!fin(x.x)||!fin(x.z)||!fin(x.since))continue;seen.add(x.site);
  const c:FrontierClaim={site:x.site,kind:x.kind,rival:x.rival,x:x.x,z:x.z,since:x.since,strength:fin(x.strength)?Math.max(0,Math.min(1,x.strength)):.25,guards:int(x.guards)&&x.guards>=0?x.guards:0,needed:int(x.needed)&&x.needed>0?x.needed:1,first:x.first===true,holds:x.holds===true};
  for(const k of ['thinSince','pressedAt','heldAt','tollAt'] as const)if(fin(x[k]))c[k]=x[k] as number;if(fin(x.toll)&&x.toll>0)c.toll=x.toll;cs.push(c);}
  if(cs.length)out.claims=cs;}
 if(Array.isArray(r.gaps)){const gs:RouteGapMark[]=[];for(const x of r.gaps.slice(-INCENTIVE_LIMITS.gaps)){
  if(!obj(x)||typeof x.key!=='string'||x.key.length>64||!int(x.team)||!fin(x.x)||!fin(x.z)||!fin(x.gap)||!fin(x.at)||!int(x.turnedBack))continue;
  const m:RouteGapMark={key:x.key,team:x.team,x:x.x,z:x.z,gap:Math.max(0,x.gap),at:x.at,turnedBack:Math.max(0,x.turnedBack)};if(fin(x.closedAt))m.closedAt=x.closedAt;if(int(x.completed)&&x.completed>0)m.completed=x.completed;gs.push(m);}
  if(gs.length)out.gaps=gs;}
 if(Array.isArray(r.offers)){const os:HearthOffer[]=[],seen=new Set<number>();for(const x of r.offers.slice(-INCENTIVE_LIMITS.offers))if(obj(x)&&int(x.hall)&&fin(x.at)&&!seen.has(x.hall)){seen.add(x.hall);os.push({hall:x.hall,at:x.at});}
  if(os.length)out.offers=os;}
}
/** A charter id the volunteer and founding commands accept. */
export const isCharter=(c:unknown):c is Charter=>c==='colony'||c==='town'||c==='outpost'||c==='daughter';

/** The player's claim that keeps `team` from founding a hall or post at x,z, or undefined. Reads only the stored claims (written by the
 * incentives review), so it is cheap and safe to call from site searches. Inert when state.settlements is absent. */
export function claimBlocksSettlement(s:Pick<GameState,'settlements'>,team:number,x:number,z:number):FrontierClaim|undefined{
 const cs=s.settlements?.claims;if(!cs||team===0||team===3)return undefined;
 for(const c of cs)if(c.holds&&c.rival===team&&Math.hypot(c.x-x,c.z-z)<CLAIM_BLOCK_METERS)return c;
 return undefined;
}
