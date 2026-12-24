/**
 * Neighbour requests, woodland residents and ruin exploration (claude/MASTER-BACKLOG-RECONCILED.md SHP-16, WLD-17, WLD-16; package NB1).
 *
 * state.neighbours is optional: absent means the feature is off and every hook returns at once (new-game world option neighboursVersion 1),
 * so default games and old saves are bit-identical. The sanitizer repairs or drops records and never rejects a save. SAVE_VERSION is unchanged.
 * Everything here is deterministic: positions and picks come from hash32 of the world seed, never from Math.random or the wall clock.
 */
import type {GameState,ResKind} from '../types';

export const REQUEST_KINDS=['food','raiders','passage','tribute','marriage','trade'] as const;
export type RequestKind=typeof REQUEST_KINDS[number];
export const REQUEST_STATUSES=['open','accepted','done','refused','lapsed'] as const;
export type RequestStatus=typeof REQUEST_STATUSES[number];
export const RES_KINDS:readonly ResKind[]=['food','wood','stone','copper','iron'];
export type NbRequest={
 id:number;kind:RequestKind;team:number;status:RequestStatus;offeredAt:number;expiresAt:number;closedAt?:number;
 title:string;text:string;x:number;z:number;
 /** what they ask of us (food, or a resource), and how much */res:ResKind;amount:number;
 /** what they offer back, when the kind has a return */get?:{res:ResKind;amount:number};
 /** raiders: the camp to break; accepted until it falls */target?:number;
 /** the answer given */choice?:string;
};
export const WOODLAND_KINDS=['hermit','foragers','hunters','woodcutters'] as const;
export type WoodlandKind=typeof WOODLAND_KINDS[number];
export const WOODLAND_STATUSES=['wild','friend','driven','joined'] as const;
export type WoodlandStatus=typeof WOODLAND_STATUSES[number];
export type WoodlandGroup={
 id:number;kind:WoodlandKind;name:string;x:number;z:number;size:number;status:WoodlandStatus;
 /** 0..1 how far they trust us; wary folk start low, a few start hostile (hostile:true needs a gift before they will talk) */trust:number;hostile:boolean;
 greetedAt?:number;tradedAt?:number;learned?:boolean;joinedCount?:number;closedAt?:number;
};
/** One ruin the player has walked: how often, what has opened since, and the method hint it gave. */
export type RuinNote={site:number;visits:number;lastVisit:number;/** finds whose slot was open when last looked at */openSeen:number;surveyed:boolean;hint?:string;hintAt?:number};
export type NeighboursState={
 version:1;nextId:number;nextWoodId:number;requests:NbRequest[];closed:NbRequest[];
 lastOfferAt:number;lastCheckAt:number;/** last offer per rival team */lastTeamOffer:Record<string,number>;
 woodland:WoodlandGroup[];placed:boolean;ruins:RuinNote[];/** societies that fell: their ruins give fuller hints */fallen:number[];
 /** lore fragments read and method hints given, requests answered well */stats:{lore:number;hints:number;kept:number;broken:number};
};
export const NB_RULES={
 version:1,maxOpen:2,maxClosed:24,maxWoodland:12,maxRuinNotes:64,maxFallen:16,
 firstOfferSeconds:600,offerGapSeconds:240,checkSeconds:10,/** a team is asked about at most once per this many game years */teamGapYears:.75,
 /** a request lapses after this many game years */expireYears:.25,
 /** a hungry neighbour in winter: food stock below pop times this; other seasons need it below the second */hungryWinter:4,hungryOther:1.5,
 raiderReach:230,knownMeters:170,
 /** woodland: how many groups are placed, spacing, distance from camps and halls, reach of a player unit for any act */
 woodMin:3,woodMax:6,woodTries:240,woodSpacing:90,woodFromCamp:70,woodFromHall:60,woodEdge:80,reach:16,
 tradeGive:6,tradeCooldown:90,giftFood:6,greetCooldown:60,friendTrust:.5,joinTrust:.7,hostileOneIn:4,
 /** ruins: a player unit this close to the rim surveys it; a second look is counted after revisitSeconds */surveyReach:6,revisitSeconds:120,
 hintInsight:{survey:.06,lore:.3,fallenLore:.45},
} as const;
export const emptyNeighboursState=():NeighboursState=>({version:1,nextId:1,nextWoodId:1,requests:[],closed:[],lastOfferAt:-1e9,lastCheckAt:-1e9,lastTeamOffer:{},woodland:[],placed:false,ruins:[],fallen:[],stats:{lore:0,hints:0,kept:0,broken:0}});

const fin=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x);
const int=(x:unknown):x is number=>typeof x==='number'&&Number.isInteger(x);
const str=(x:unknown,max:number):x is string=>typeof x==='string'&&x.length>0&&x.length<=max;
const inList=<T extends string>(list:readonly T[],x:unknown):x is T=>typeof x==='string'&&(list as readonly string[]).includes(x);
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
const obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);

export function sanitizeRequest(raw:unknown):NbRequest|null{
 if(!obj(raw))return null;const r=raw;
 if(!int(r.id)||r.id<1||!inList(REQUEST_KINDS,r.kind)||!inList(REQUEST_STATUSES,r.status)||!int(r.team)||r.team<1||r.team===3||!fin(r.offeredAt)||!fin(r.expiresAt)||!str(r.title,80)||!str(r.text,400)||!fin(r.x)||!fin(r.z)||!inList(RES_KINDS,r.res)||!fin(r.amount)||r.amount<0)return null;
 const q:NbRequest={id:r.id,kind:r.kind,team:r.team,status:r.status,offeredAt:Math.max(0,r.offeredAt),expiresAt:Math.max(0,r.expiresAt),title:r.title,text:r.text,x:r.x,z:r.z,res:r.res,amount:Math.min(500,Math.round(r.amount))};
 if(obj(r.get)&&inList(RES_KINDS,r.get.res)&&fin(r.get.amount)&&r.get.amount>=0)q.get={res:r.get.res,amount:Math.min(500,Math.round(r.get.amount))};
 if(fin(r.closedAt))q.closedAt=Math.max(0,r.closedAt);if(int(r.target))q.target=r.target;if(str(r.choice,24))q.choice=r.choice;
 return q;
}
export function sanitizeWoodland(raw:unknown):WoodlandGroup|null{
 if(!obj(raw))return null;const r=raw;
 if(!int(r.id)||r.id<1||!inList(WOODLAND_KINDS,r.kind)||!inList(WOODLAND_STATUSES,r.status)||!str(r.name,60)||!fin(r.x)||!fin(r.z)||!int(r.size)||r.size<0||r.size>12||!fin(r.trust)||typeof r.hostile!=='boolean')return null;
 const w:WoodlandGroup={id:r.id,kind:r.kind,name:r.name,x:r.x,z:r.z,size:r.size,status:r.status,trust:clamp(r.trust,0,1),hostile:r.hostile};
 if(fin(r.greetedAt))w.greetedAt=Math.max(0,r.greetedAt);if(fin(r.tradedAt))w.tradedAt=Math.max(0,r.tradedAt);if(r.learned===true)w.learned=true;
 if(int(r.joinedCount)&&r.joinedCount>0)w.joinedCount=Math.min(12,r.joinedCount);if(fin(r.closedAt))w.closedAt=Math.max(0,r.closedAt);
 return w;
}
export function sanitizeRuinNote(raw:unknown):RuinNote|null{
 if(!obj(raw))return null;const r=raw;
 if(!int(r.site)||r.site<1||!int(r.visits)||r.visits<0||!fin(r.lastVisit)||!int(r.openSeen)||r.openSeen<0||typeof r.surveyed!=='boolean')return null;
 const n:RuinNote={site:r.site,visits:Math.min(9999,r.visits),lastVisit:Math.max(0,r.lastVisit),openSeen:Math.min(8,r.openSeen),surveyed:r.surveyed};
 if(str(r.hint,60))n.hint=r.hint;if(fin(r.hintAt))n.hintAt=Math.max(0,r.hintAt);return n;
}
const uniq=<T>(xs:T[],key:(x:T)=>number)=>{const s=new Set<number>();return xs.filter(x=>!s.has(key(x))&&!!s.add(key(x)));};
/** Repairs state.neighbours in place; drops it when it is not a version 1 record. Never throws. */
export function sanitizeNeighboursState(s:GameState){
 const raw=(s as {neighbours?:unknown}).neighbours;if(raw===undefined)return;
 if(!obj(raw)||raw.version!==1){delete (s as {neighbours?:unknown}).neighbours;return;}
 const arr=(x:unknown)=>Array.isArray(x)?x:[];
 const open=uniq(arr(raw.requests).map(sanitizeRequest).filter((q):q is NbRequest=>!!q&&(q.status==='open'||q.status==='accepted')),q=>q.id).slice(-NB_RULES.maxOpen-2);
 const closed=uniq(arr(raw.closed).map(sanitizeRequest).filter((q):q is NbRequest=>!!q&&q.status!=='open'&&q.status!=='accepted'),q=>q.id).slice(-NB_RULES.maxClosed);
 const wood=uniq(arr(raw.woodland).map(sanitizeWoodland).filter((w):w is WoodlandGroup=>!!w),w=>w.id).slice(0,NB_RULES.maxWoodland);
 const ruins=uniq(arr(raw.ruins).map(sanitizeRuinNote).filter((n):n is RuinNote=>!!n),n=>n.site).slice(-NB_RULES.maxRuinNotes);
 const top=Math.max(0,...open.map(q=>q.id),...closed.map(q=>q.id)),wtop=Math.max(0,...wood.map(w=>w.id));
 const lt:Record<string,number>={};if(obj(raw.lastTeamOffer))for(const [k,v] of Object.entries(raw.lastTeamOffer)){if(/^\d{1,3}$/.test(k)&&fin(v))lt[k]=v;if(Object.keys(lt).length>=64)break;}
 const st=obj(raw.stats)?raw.stats:{},n=(k:string)=>fin(st[k])&&(st[k] as number)>=0?Math.min(1e6,Math.floor(st[k] as number)):0;
 s.neighbours={version:1,nextId:Math.max(int(raw.nextId)&&raw.nextId>0?raw.nextId:1,top+1),nextWoodId:Math.max(int(raw.nextWoodId)&&raw.nextWoodId>0?raw.nextWoodId:1,wtop+1),
  requests:open,closed,lastOfferAt:fin(raw.lastOfferAt)?raw.lastOfferAt:-1e9,lastCheckAt:fin(raw.lastCheckAt)?raw.lastCheckAt:-1e9,lastTeamOffer:lt,
  woodland:wood,placed:raw.placed===true,ruins,fallen:arr(raw.fallen).filter(int).slice(-NB_RULES.maxFallen),stats:{lore:n('lore'),hints:n('hints'),kept:n('kept'),broken:n('broken')}};
}
