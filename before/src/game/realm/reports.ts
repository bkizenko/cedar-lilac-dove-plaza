/**
 * Realm reports (DESIGN-discovery-and-empire-abstraction.md 4.5). A ring of at most 256 in state.realm.reports.
 * Same scope + same cause merge into one row (latest text, highest severity). Only 'decision' and 'alarm'
 * interrupt the player (a banner), capped per season; extra ones wait in the list. Every report carries a
 * camera jump inside the map and, where a standing order caused it, that order's id.
 */
import type {Game} from '../sim';
import {holdNews,newsArrived,newsDelay} from '../eras/writing/index';
import {seasonSecondsOf} from '../calendarPacing';
import {REALM_RULES,SEVERITIES,type RealmState,type Report,type Scope,type Severity} from './schema';

export const REPORT_RULES={version:1,mergeWindowSeconds:600,interruptsPerSeason:3,bannerSeconds:4} as const;
export const severityRank=(s:Severity)=>SEVERITIES.indexOf(s);
export const interrupts=(s:Severity)=>s==='decision'||s==='alarm';
export const scopeKey=(s:Scope)=>s.kind==='realm'?'realm':s.kind==='village'?'v'+s.hallId:'r'+s.regionId;

export type ReportInput={/** Set false when the decision has a dedicated on-screen prompt. */announce?:boolean;scope:Scope;severity:Severity;cause:string;text:string;jump:{x:number;z:number};orderId?:number;options?:{id:string;label:string}[];expiresAt?:number};
/** Small news from a far town, held until a walker could bring it (eras/writing.ts). */
export function deliverNews(g:Game){for(const input of newsArrived(g))fileReport(g,input,true);}
const interruptCount=new WeakMap<Game,{season:number;n:number}>();

/** Files (or merges) one report. Returns the stored row. Never throws; no-op returning undefined when realm is off. */
export function fileReport(g:Game,input:ReportInput,arrived=false):Report|undefined{
 const realm=g.state.realm;if(!realm)return undefined;
 if(!arrived){const late=newsDelay(g,input);if(late>0){holdNews(g,input,late);return undefined;}}
 const now=g.state.time,key=scopeKey(input.scope),cause=input.cause.slice(0,80),text=input.text.slice(0,REALM_RULES.maxText);
 const half=Math.max(1,(g.state.worldOptions?.size||1040)/2-1),jump={x:Math.max(-half,Math.min(half,input.jump.x)),z:Math.max(-half,Math.min(half,input.jump.z))};
 const i=realm.reports.findIndex(r=>r.cause===cause&&scopeKey(r.scope)===key&&(!input.options||input.options[0]?.id===r.options?.[0]?.id)&&(now-r.at<=REPORT_RULES.mergeWindowSeconds||r.text===text&&r.orderId!==undefined&&r.orderId===input.orderId));
 let row:Report;
 if(i>=0){
  const old=realm.reports[i];realm.reports.splice(i,1);
  row={...old,at:now,text,jump,severity:severityRank(input.severity)>severityRank(old.severity)?input.severity:old.severity};
  if(input.orderId!==undefined)row.orderId=input.orderId;if(input.options)row.options=input.options.slice(0,6);if(input.expiresAt!==undefined)row.expiresAt=input.expiresAt;
 }else{
  row={id:realm.nextId++,at:now,scope:input.scope,severity:input.severity,cause,text,jump};
  if(input.orderId!==undefined)row.orderId=input.orderId;if(input.options)row.options=input.options.slice(0,6);if(input.expiresAt!==undefined)row.expiresAt=input.expiresAt;
 }
 realm.reports.push(row);
 while(realm.reports.length>REALM_RULES.maxReports){
  // drop the oldest non-interrupting row first, then the oldest of any kind
  const k=realm.reports.findIndex(r=>!interrupts(r.severity));realm.reports.splice(k>=0?k:0,1);
 }
 // Even urgent reports leave pause and playback speed under player control.
 if(input.announce!==false&&interrupts(row.severity)&&i<0){
  const season=Math.floor(now/Math.max(1,seasonSecondsOf(g.state))),c=interruptCount.get(g);
  const n=c&&c.season===season?c.n:0;
  if(n<REPORT_RULES.interruptsPerSeason){interruptCount.set(g,{season,n:n+1});g.banner(row.text,REPORT_RULES.bannerSeconds);}
 }
 return row;
}
/** Reports for the player, most severe first, then newest. Expired rows are left out. */
export function rankedReports(realm:RealmState|undefined,now=Infinity,limit:number=REALM_RULES.maxReports):Report[]{
 if(!realm)return [];
 return realm.reports.filter(r=>r.expiresAt===undefined||r.expiresAt>now)
  .sort((a,b)=>severityRank(b.severity)-severityRank(a.severity)||b.at-a.at||b.id-a.id).slice(0,limit);
}
export function dismissReport(g:Game,id:number){const r=g.state.realm;if(!r)return false;const i=r.reports.findIndex(x=>x.id===id);if(i<0)return false;r.reports.splice(i,1);return true;}
