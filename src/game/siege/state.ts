/**
 * SIEGE1 saved state. state.siege is optional: absent = the feature is off (new-game option siegeVersion 1), SAVE_VERSION stays 17.
 * The sanitizer repairs or drops records and never rejects a save.
 */
import type {GameState} from '../types';
import {SIEGE_RULES as R,isDeviceKind,sectionDef,deriveDevice,type DeviceKind} from './rules';

export type Mount={u:number;/** the rider's society (0 = the player) */team:number;saddle:boolean;since:number;/** moving seconds since the last fall roll */moving:number;falls:number};
/** A rival society's slow work taming a wild horse into a working companion, by the same road the player's herders take (SIEGE2). */
export type TameJob={team:number;unit:number;animal:number;progress:number};
export type TackJob={team:number;workplace:number;progress:number;duration:number;makerId?:number};
export type DevicePhase='building'|'ready'|'moving'|'engaged'|'broken';
export const DEVICE_PHASES:readonly DevicePhase[]=['building','ready','moving','engaged','broken'];
export type SiegeDevice={id:number;team:number;kind:DeviceKind;sections:string[];workplace:number;phase:DevicePhase;x:number;z:number;hp:number;maxHp:number;
 /** work seconds spent / needed (sum of section work seconds) */progress:number;total:number;
 paid:{wood:number;stone:number;iron?:number;copper?:number;items:Record<string,number>};/** made here by the host itself, not at a workshop */site?:{x:number;z:number};/** seconds it still burns */fire?:number;/** seconds the enemy has had it alone */lost?:number;makerId?:number;crew:number[];target?:number;approach?:{x:number;z:number};
 blocked:string;blockedFor:number;/** engagement seconds since the last effect */charge:number;failingFor:number;shots:number;impacts:number;createdAt:number};
export type Breach={id:number;building:number;type:string;team:number;by:DeviceKind;x:number;z:number;at:number;anchor?:number};
export type SiegeRecord={anchor:number;attacker:number;defender:number;since:number;lastAt:number;breaches:number;cult?:string;questId?:number;credited:boolean;peakDefenders:number};
export type SiegeStats={rides:number;falls:number;saddles:number;devicesBuilt:number;devicesBroken:number;impacts:number;shots:number;breaches:number;sallies:number;repairs:number;crewHurt:number;wallsTaken:number};
export type SiegeState={version:1;nextCheckAt:number;lastAt:number;mounts:Mount[];/** saddles in store: saddles is the player's, teams the other societies' */tack:{saddles:number;teams?:Record<string,number>};tackWork:TackJob[];tameWork?:TameJob[];devices:SiegeDevice[];breaches:Breach[];sieges:SiegeRecord[];
 stats:SiegeStats;nextReview:number;log:{at:number;text:string}[]};
export const emptySiegeStats=():SiegeStats=>({rides:0,falls:0,saddles:0,devicesBuilt:0,devicesBroken:0,impacts:0,shots:0,breaches:0,sallies:0,repairs:0,crewHurt:0,wallsTaken:0});
export const emptySiegeState=(time=0):SiegeState=>({version:1,nextCheckAt:0,lastAt:time,mounts:[],tack:{saddles:0},tackWork:[],devices:[],breaches:[],sieges:[],stats:emptySiegeStats(),nextReview:0,log:[]});
export const siegeEnabled=(s:Pick<GameState,'siege'>)=>s.siege!==undefined;
/** Saddles a society holds (team 0 keeps the historic field). */
export const saddlesOf=(s:Pick<SiegeState,'tack'>,team:number)=>team===0?s.tack.saddles:s.tack.teams?.[team]??0;
export function addSaddles(s:Pick<SiegeState,'tack'>,team:number,n:number,cap=1e9){
 if(team===0){s.tack.saddles=Math.max(0,Math.min(cap,s.tack.saddles+n));return;}
 const t=s.tack.teams??={};const v=Math.max(0,Math.min(cap,(t[team]||0)+n));if(v>0)t[team]=v;else delete t[team];if(!Object.keys(t).length)delete s.tack.teams;
}
export function ensureSiegeState(s:GameState){s.siege??=emptySiegeState(s.time||0);return s.siege;}

const fin=(n:unknown,lo=0,hi=1e9):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=lo&&n<=hi;
const int=(n:unknown):n is number=>typeof n==='number'&&Number.isInteger(n);
const rec=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);

export function sanitizeSiege(s:GameState){
 const raw=(s as {siege?:unknown}).siege;if(raw===undefined)return;
 if(!rec(raw)||raw.version!==1){delete (s as {siege?:unknown}).siege;return;}
 const units=new Map((s.units||[]).map(u=>[u.id,u])),bld=new Set((s.buildings||[]).map(b=>b.id)),teams=(s.tribes||[]).length,team=(v:unknown):v is number=>int(v)&&v>=0&&v<teams;
 const arr=(v:unknown,max:number)=>Array.isArray(v)?v.slice(0,max*2):[];
 const mounts:Mount[]=[],seen=new Set<number>();
 for(const m of arr(raw.mounts,R.maxMounts)){if(!rec(m)||!int(m.u))continue;const u=units.get(m.u);
  if(!u||u.hp<=0||u.packAnimal?.species!=='horse'||seen.has(m.u))continue;seen.add(m.u);
  mounts.push({u:m.u,team:u.team,saddle:m.saddle===true,since:fin(m.since)?m.since:0,moving:fin(m.moving,0,1e6)?m.moving:0,falls:fin(m.falls,0,1e6)?Math.floor(m.falls):0});if(mounts.length>=R.maxMounts)break;}
 const tackWork:TackJob[]=[];
 for(const j of arr(raw.tackWork,R.maxTackJobs)){if(!rec(j)||!team(j.team)||!int(j.workplace)||!bld.has(j.workplace)||!fin(j.progress,0,1e6)||!fin(j.duration,1,1e6))continue;
  tackWork.push({team:j.team,workplace:j.workplace,progress:Math.min(j.progress,j.duration),duration:j.duration,...(int(j.makerId)&&units.has(j.makerId)?{makerId:j.makerId}:{})});if(tackWork.length>=R.maxTackJobs)break;}
 const tameWork:TameJob[]=[];
 for(const j of arr(raw.tameWork,R.maxTameJobs)){if(!rec(j)||!team(j.team)||j.team===0||!int(j.unit)||!int(j.animal)||!fin(j.progress,0,1e6))continue;const u=units.get(j.unit);if(!u||u.team!==j.team||u.hp<=0)continue;
  tameWork.push({team:j.team,unit:j.unit,animal:j.animal,progress:j.progress});if(tameWork.length>=R.maxTameJobs)break;}
 const devices:SiegeDevice[]=[],ids=new Set<number>();
 for(const d of arr(raw.devices,R.maxDevices)){
  if(!rec(d)||!int(d.id)||d.id<1||ids.has(d.id)||!team(d.team)||!isDeviceKind(d.kind)||!Array.isArray(d.sections)||!d.sections.every(x=>typeof x==='string'&&sectionDef(x)?.kind===d.kind)||!d.sections.length)continue;
  if(!(DEVICE_PHASES as readonly unknown[]).includes(d.phase)||!fin(d.x,-1e5,1e5)||!fin(d.z,-1e5,1e5)||!fin(d.maxHp,1,1e5)||!fin(d.hp,0,1e5)||!fin(d.total,0,1e6)||!fin(d.progress,0,1e6)||!int(d.workplace))continue;
  const phase=d.phase as SiegeDevice['phase'],der=deriveDevice(d.kind,d.sections as string[]);
  const paid=rec(d.paid)?d.paid:{},items:Record<string,number>={};if(rec(paid.items))for(const[k,v]of Object.entries(paid.items)){if(fin(v,0,1e6)&&k.length<32)items[k]=v;}
  const crew=Array.isArray(d.crew)?[...new Set(d.crew.filter(int))].filter(id=>units.has(id)).slice(0,R.maxCrew):[];
  const hp=Math.min(d.hp,d.maxHp),broken=hp<=0;
  ids.add(d.id);
  devices.push({id:d.id,team:d.team,kind:d.kind,sections:d.sections as string[],workplace:d.workplace,phase:broken?'broken':phase,x:d.x,z:d.z,hp,maxHp:d.maxHp,progress:Math.min(d.progress,der.workSeconds),total:der.workSeconds,
   paid:{wood:fin(paid.wood,0,1e6)?paid.wood:0,stone:fin(paid.stone,0,1e6)?paid.stone:0,...(fin(paid.iron,.001,1e6)?{iron:paid.iron}:{}),...(fin(paid.copper,.001,1e6)?{copper:paid.copper}:{}),items},
   ...(rec(d.site)&&fin(d.site.x,-1e5,1e5)&&fin(d.site.z,-1e5,1e5)?{site:{x:d.site.x,z:d.site.z}}:{}),...(fin(d.fire,.001,100)?{fire:d.fire}:{}),...(fin(d.lost,.001,100)?{lost:d.lost}:{}),
   ...(int(d.makerId)&&units.has(d.makerId)&&phase==='building'?{makerId:d.makerId}:{}),crew:phase==='moving'||phase==='engaged'?crew:[],
   ...(int(d.target)&&bld.has(d.target)&&(phase==='moving'||phase==='engaged')?{target:d.target}:{}),
   ...(rec(d.approach)&&fin(d.approach.x,-1e5,1e5)&&fin(d.approach.z,-1e5,1e5)?{approach:{x:d.approach.x,z:d.approach.z}}:{}),
   blocked:typeof d.blocked==='string'?d.blocked.slice(0,160):'',blockedFor:fin(d.blockedFor,0,1e6)?d.blockedFor:0,charge:fin(d.charge,0,1e4)?d.charge:0,failingFor:fin(d.failingFor,0,1e4)?d.failingFor:0,
   shots:fin(d.shots,0,1e9)?Math.floor(d.shots):0,impacts:fin(d.impacts,0,1e9)?Math.floor(d.impacts):0,createdAt:fin(d.createdAt)?d.createdAt:0});
  if(devices.length>=R.maxDevices)break;}
 // a moving or engaged device with no target or crew falls back to ready where it stands
 for(const d of devices)if((d.phase==='moving'||d.phase==='engaged')&&(d.target===undefined||d.crew.length<1)){d.phase='ready';d.crew=[];d.target=undefined;}
 const breaches:Breach[]=[];
 for(const b of arr(raw.breaches,R.maxBreaches)){if(!rec(b)||!int(b.id)||!team(b.team)||!isDeviceKind(b.by)||!fin(b.x,-1e5,1e5)||!fin(b.z,-1e5,1e5)||!fin(b.at)||typeof b.type!=='string')continue;
  breaches.push({id:b.id,building:int(b.building)?b.building:0,type:b.type.slice(0,24),team:b.team,by:b.by,x:b.x,z:b.z,at:b.at,...(int(b.anchor)?{anchor:b.anchor}:{})});if(breaches.length>=R.maxBreaches)break;}
 const sieges:SiegeRecord[]=[];
 for(const r of arr(raw.sieges,R.maxSieges)){if(!rec(r)||!int(r.anchor)||!team(r.attacker)||!int(r.defender)||r.defender<0||r.defender>teams||!fin(r.since)||!fin(r.lastAt))continue;
  sieges.push({anchor:r.anchor,attacker:r.attacker,defender:r.defender,since:r.since,lastAt:r.lastAt,breaches:fin(r.breaches,0,1e6)?Math.floor(r.breaches):0,
   ...(typeof r.cult==='string'?{cult:r.cult.slice(0,60)}:{}),...(int(r.questId)?{questId:r.questId}:{}),credited:r.credited===true,peakDefenders:fin(r.peakDefenders,0,1e4)?Math.floor(r.peakDefenders):0});if(sieges.length>=R.maxSieges)break;}
 const sp=rec(raw.tack)?raw.tack:{},tteams:Record<string,number>={};if(rec(sp.teams))for(const[k,v]of Object.entries(sp.teams)){const t=Number(k);if(Number.isInteger(t)&&t>0&&t<teams&&fin(v,1,R.maxSaddles))tteams[t]=Math.floor(v);}
 const st=rec(raw.stats)?raw.stats:{},stats=emptySiegeStats();
 for(const k of Object.keys(stats) as (keyof SiegeStats)[])if(fin(st[k],0,1e9))stats[k]=Math.floor(st[k] as number);
 const log:{at:number;text:string}[]=[];if(Array.isArray(raw.log))for(const e of raw.log){if(rec(e)&&fin(e.at)&&typeof e.text==='string')log.push({at:e.at,text:e.text.slice(0,200)});}
 (s as {siege?:SiegeState}).siege={version:1,nextCheckAt:fin(raw.nextCheckAt)?raw.nextCheckAt:0,lastAt:fin(raw.lastAt)?raw.lastAt:0,mounts,tack:{saddles:fin(sp.saddles,0,R.maxSaddles)?Math.floor(sp.saddles):0,...(Object.keys(tteams).length?{teams:tteams}:{})},tackWork,...(tameWork.length?{tameWork}:{}),devices,breaches,sieges,stats,
  nextReview:fin(raw.nextReview)?raw.nextReview:0,log:log.slice(-R.maxLog)};
}
