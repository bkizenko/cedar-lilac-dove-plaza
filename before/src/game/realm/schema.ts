/**
 * Realm (village, region, realm abstraction) save schema and validator. P0 seam;
 * see claude/DESIGN-discovery-and-empire-abstraction.md sections 4.4, 4.7 and 4.10.
 *
 * state.realm is optional: absent means stewards, orders and reports are off.
 * validRealm-style repair: records that point at missing halls are dropped, numbers clamped,
 * lists capped. The save is never rejected. state.governance is untouched; a region's governor
 * is read from it by seat hall id.
 */
import type {GameState,BldType,ResKind,FoodKind} from '../types';
import type {ItemKind,ItemStock,ProductionRecipe} from '../production';
import type {SkillId} from '../skills';
import type {FocusMode} from '../focusModes';
import type {MethodFamily} from '../methods/schema';

export type Scope={kind:'village';hallId:number}|{kind:'region';regionId:number}|{kind:'realm'};
export type Good=ResKind|ItemKind;
export const STEWARD_STANCES=['grow','hold','fortify','specialise'] as const;
export const POLICY_WEIGHT_KEYS=['food','build','defence','trade','craft','learn'] as const;
export const THREAT_RESPONSES=['fortify','levy','evacuate','ask'] as const;
export type StewardPolicy={
 v:1;scope:Scope;/** paused while the player takes over */paused:boolean;
 stance:typeof STEWARD_STANCES[number];
 /** sum 1 */weights:Record<typeof POLICY_WEIGHT_KEYS[number],number>;
 /** keep at least this much */reserves:Partial<Record<Good,number>>;
 /** keep this many seasons of food */foodSeasons:number;
 exports:{good:Good;above:number;to:'seat'|'realm'|number}[];
 speciality?:SkillId|MethodFamily;
 /** per season */spendCap:Partial<Record<ResKind,number>>;
 allow:{build:boolean;levy:boolean;foreignTrade:boolean;trials:boolean};
 threat:typeof THREAT_RESPONSES[number];
 /** P6: the named person appointed steward for this scope (a hall's governor takes precedence for a village scope) */stewardId?:number;
 /** P6: goods the steward spent in the current season, against spendCap */spent?:{season:number;res:Partial<Record<ResKind,number>>};
 /** P6: next steward review time (sim seconds) */nextReviewAt?:number;
};
export const CONDITION_KINDS=['stockBelow','foodSeasonsBelow','threatAbove','idleAdultsAbove','season','buildingDamaged','methodLapsing','all'] as const;
export type Condition=
 {k:'stockBelow';good:Good;amount:number}|{k:'foodSeasonsBelow';n:number}|{k:'threatAbove';level:number}|
 {k:'idleAdultsAbove';n:number}|{k:'season';is:0|1|2|3}|{k:'buildingDamaged'}|{k:'methodLapsing';family:MethodFamily}|
 {k:'all';of:Condition[]};
export const SEVERITIES=['info','notice','decision','alarm'] as const;
export type Severity=typeof SEVERITIES[number];
export const ACTION_KINDS=['requestCaravan','build','setFocus','callLevy','holdTrial','assignApprentices','alert'] as const;
export type Action=
 {k:'requestCaravan';good:Good;amount:number;from:'nearestSurplus'|number}|{k:'build';type:BldType;max:number}|
 {k:'setFocus';mode:FocusMode}|{k:'callLevy';fraction:number}|{k:'holdTrial';family:MethodFamily}|
 {k:'assignApprentices';skill:SkillId;n:number}|{k:'alert';severity:Severity};
export type StandingOrder={id:number;scope:Scope;when:Condition;then:Action;cooldownSeconds:number;enabled:boolean;lastFiredAt?:number;fired:number};
export type Report={id:number;at:number;scope:Scope;severity:Severity;cause:string;text:string;
 jump:{x:number;z:number};orderId?:number;options?:{id:string;label:string}[];expiresAt?:number};
/** A steward's proposed command; goes through the same command path as a player click (P6). */
export type Intent={scope:Scope;command:string;args:unknown;cost:Partial<Record<ResKind,number>>;why:string};
export type VillageLedger={v:1;hallId:number;team:number;since:number;transferSeq:number;
 people:{bands:number[];roles:Record<string,number>};
 /** unit ids never folded into counts */named:number[];
 skills:Partial<Record<SkillId,[hands:number,meanMastery:number,masters:number]>>;
 /** method id -> count of holders */holders:Record<string,number>;
 stock:{res:Record<ResKind,number>;items:ItemStock;food:Partial<Record<FoodKind,number>>};
 rates:{recipe:Partial<Record<ProductionRecipe,number>>;gather:Record<ResKind,number>;eaten:number;efficiency:number};
 /** fog footprint stamped at demotion */sight:{x:number;z:number;radius:number}[];
};
export type Region={id:number;seatHallId:number;hallIds:number[];name:string};
export type RealmRoute={a:number;b:number;metres:number;rev:number};
export type RealmTransfer={seq:number;at:number;hallId:number;dir:'fold'|'unfold';people:number};
export type RealmState={version:1;
 regions:Region[];
 policies:StewardPolicy[];orders:StandingOrder[];reports:Report[];
 /** empty until the CPU stage (P8) */ledgers:VillageLedger[];
 routes:RealmRoute[];
 /** last 64 */transfers:RealmTransfer[];
 nextId:number;
 /** AUTO1: hall ids already given their default policy and orders (autopilot.ts) */provisioned?:number[]};
export const REALM_RULES={version:1,maxRegions:64,hallsPerRegion:7,maxPolicies:256,maxOrders:256,maxReports:256,maxLedgers:256,maxRoutes:1024,maxTransfers:64,maxText:400} as const;

export function emptyRealmState():RealmState{return{version:1,regions:[],policies:[],orders:[],reports:[],ledgers:[],routes:[],transfers:[],nextId:1};}
const obj=(x:unknown):x is Record<string,any>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const fin=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x);
const int=(x:unknown,min=0):x is number=>Number.isSafeInteger(x)&&(x as number)>=min;
const text=(x:unknown,max:number=REALM_RULES.maxText):x is string=>typeof x==='string'&&x.length<=max;
const list=(x:unknown):unknown[]=>Array.isArray(x)?x:[];

/** Repairs state.realm in place. A wholly malformed record is removed (feature off), never a load failure. */
export function sanitizeRealmState(s:GameState){
 const raw=(s as {realm?:unknown}).realm;if(raw===undefined)return;
 if(!obj(raw)||raw.version!==1){delete s.realm;return;}
 const halls=new Set<number>(Array.isArray(s.buildings)?s.buildings.filter(b=>b&&b.type==='townhall').map(b=>b.id):[]);
 const regions:Region[]=[],regionIds=new Set<number>();
 for(const r of list(raw.regions)){
  if(regions.length>=REALM_RULES.maxRegions)break;
  if(!obj(r)||!int(r.id,1)||regionIds.has(r.id)||!halls.has(r.seatHallId)||!text(r.name,80))continue;
  const hallIds=[...new Set([r.seatHallId,...list(r.hallIds).filter((h):h is number=>int(h,1)&&halls.has(h))])].slice(0,REALM_RULES.hallsPerRegion);
  regions.push({id:r.id,seatHallId:r.seatHallId,hallIds,name:r.name});regionIds.add(r.id);
 }
 const scope=(x:unknown):Scope|undefined=>!obj(x)?undefined:x.kind==='realm'?{kind:'realm'}:x.kind==='village'&&halls.has(x.hallId)?{kind:'village',hallId:x.hallId}:x.kind==='region'&&regionIds.has(x.regionId)?{kind:'region',regionId:x.regionId}:undefined;
 const policies:StewardPolicy[]=[];
 for(const p of list(raw.policies)){
  if(policies.length>=REALM_RULES.maxPolicies)break;
  const sc=scope(obj(p)?p.scope:undefined);
  if(!obj(p)||p.v!==1||!sc||typeof p.paused!=='boolean'||!(STEWARD_STANCES as readonly string[]).includes(p.stance)||!(THREAT_RESPONSES as readonly string[]).includes(p.threat)||!obj(p.weights)||!POLICY_WEIGHT_KEYS.every(k=>fin(p.weights[k])&&p.weights[k]>=0)||!obj(p.allow)||!['build','levy','foreignTrade','trials'].every(k=>typeof p.allow[k]==='boolean')||!fin(p.foodSeasons)||p.foodSeasons<0||!obj(p.reserves)||!obj(p.spendCap)||!Array.isArray(p.exports))continue;
  const pol:StewardPolicy={...(p as StewardPolicy),scope:sc};
  if(pol.stewardId!==undefined&&!int(pol.stewardId,1))delete pol.stewardId;
  if(pol.spent!==undefined&&(!obj(pol.spent)||!fin(pol.spent.season)||!obj(pol.spent.res)))delete pol.spent;
  if(pol.nextReviewAt!==undefined&&!fin(pol.nextReviewAt))delete pol.nextReviewAt;
  policies.push({...pol,exports:(p.exports as unknown[]).filter((e):e is StewardPolicy['exports'][number]=>obj(e)&&typeof e.good==='string'&&fin(e.above)&&(e.to==='seat'||e.to==='realm'||int(e.to,1))).slice(0,32)});
 }
 const orders:StandingOrder[]=[],orderIds=new Set<number>();
 for(const o of list(raw.orders)){
  if(orders.length>=REALM_RULES.maxOrders)break;
  const sc=scope(obj(o)?o.scope:undefined);
  if(!obj(o)||!int(o.id,1)||orderIds.has(o.id)||!sc||!obj(o.when)||!(CONDITION_KINDS as readonly string[]).includes(o.when.k)||!obj(o.then)||!(ACTION_KINDS as readonly string[]).includes(o.then.k)||!fin(o.cooldownSeconds)||o.cooldownSeconds<0||typeof o.enabled!=='boolean'||!int(o.fired)||o.lastFiredAt!==undefined&&!fin(o.lastFiredAt))continue;
  orders.push({...(o as StandingOrder),scope:sc});orderIds.add(o.id);
 }
 const reports:Report[]=[],reportIds=new Set<number>();
 for(const r of list(raw.reports).slice(-REALM_RULES.maxReports)){
  const sc=scope(obj(r)?r.scope:undefined);
  if(!obj(r)||!int(r.id,1)||reportIds.has(r.id)||!fin(r.at)||!sc||!(SEVERITIES as readonly string[]).includes(r.severity)||!text(r.cause,80)||!text(r.text)||!obj(r.jump)||!fin(r.jump.x)||!fin(r.jump.z))continue;
  const out:Report={id:r.id,at:r.at,scope:sc,severity:r.severity,cause:r.cause,text:r.text,jump:{x:r.jump.x,z:r.jump.z}};
  if(int(r.orderId,1)&&orderIds.has(r.orderId))out.orderId=r.orderId;
  if(Array.isArray(r.options))out.options=(r.options as unknown[]).filter((o):o is {id:string;label:string}=>obj(o)&&text(o.id,64)&&text(o.label,120)).slice(0,6).map(o=>({id:o.id,label:o.label}));
  if(fin(r.expiresAt))out.expiresAt=r.expiresAt;
  reports.push(out);reportIds.add(r.id);
 }
 const ledgers=list(raw.ledgers).filter((l):l is VillageLedger=>obj(l)&&l.v===1&&halls.has(l.hallId)&&int(l.team)).slice(0,REALM_RULES.maxLedgers);
 const routes=list(raw.routes).filter((r):r is RealmRoute=>obj(r)&&halls.has(r.a)&&halls.has(r.b)&&r.a!==r.b&&fin(r.metres)&&r.metres>=0&&int(r.rev)).slice(0,REALM_RULES.maxRoutes).map(r=>({a:r.a,b:r.b,metres:r.metres,rev:r.rev}));
 const transfers=list(raw.transfers).filter((t):t is RealmTransfer=>obj(t)&&int(t.seq)&&fin(t.at)&&int(t.hallId,1)&&(t.dir==='fold'||t.dir==='unfold')&&int(t.people)).slice(-REALM_RULES.maxTransfers).map(t=>({seq:t.seq,at:t.at,hallId:t.hallId,dir:t.dir,people:t.people}));
 const maxId=Math.max(0,...regions.map(r=>r.id),...orders.map(o=>o.id),...reports.map(r=>r.id));
 const nextId=int(raw.nextId,1)&&raw.nextId>maxId?raw.nextId:maxId+1;
 const provisioned=[...new Set(list(raw.provisioned).filter((h):h is number=>int(h,1)&&halls.has(h)))].slice(-256);
 s.realm={version:1,regions,policies,orders,reports,ledgers,routes,transfers,nextId,...(provisioned.length?{provisioned}:{})};
}
